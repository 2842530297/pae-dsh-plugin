// scheduler.js —— vllm-ascend 请求调度仿真封装（复用 vllm-scheduler 的 parser + VPE 引擎）。
// 输入：aisbench 请求分布图（Plotly HTML，必填）、服务化日志（可选）、实测结果（可选）。
// 流程：parse 三源 → calibrate(性能模型) → 可选 calibrateSpeed(实测 TTFT/TPOT 锚) → simulate。
'use strict';

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
require('./shim');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const SCHED_ROOT = path.join(PROJECT_ROOT, 'frontend', 'vllm-scheduler');

let parser = null;
let VPE = null;
function ensureEngine() {
  if (parser && VPE) return { parser, VPE };
  parser = require(path.join(SCHED_ROOT, 'js', 'parser.js'));
  VPE = require(path.join(SCHED_ROOT, 'js', 'engine.js'));
  return { parser, VPE };
}

// 校准选项默认值（对齐 app.js readCalOpts）
function defaultCalOpts() {
  return { isl: 3500, osl: 0, islCv: 0.2, tpot: undefined, fixedRatio: 0.5 };
}

// 仿真参数默认值（对齐网页 loadDataset 流程：applySuggest + resetAdvancedParams + clientC/rate）。
// 未导入服务化日志时：mnbt/mml/kvTokens 取标定建议值（cal.suggest），mns = 观测峰值并发 C0，
// chunked prefill 与前缀缓存默认开启，srfTh = 当前 ISL；导入日志后由 applyFoundParams 逐项覆盖
// （网页 applyLogParams 同语义：日志只覆盖日志中出现的项，其余保留建议值）。
function defaultParams(cal) {
  const sg = (cal && cal.suggest) || {};
  return {
    mnbt: sg.mnbt != null ? sg.mnbt : 8192,
    mns: (cal && cal.C0) || 256,
    mml: sg.mml != null ? sg.mml : 8192,
    kvTokens: sg.kvTokens != null ? sg.kvTokens : 1e9,
    blockSize: 16,
    chunked: true,
    longTh: 0, maxPP: 1, policy: 'fcfs',
    srfTh: (cal && cal.isl) ? Math.round(cal.isl) : 2048,
    longMaxWaitMs: 0, prefixCache: true, prefixHit: 0.8,
    mode: 'closed', rate: (cal && cal.lam) || 1, clientC: (cal && cal.C0) || 256, reqNum: 0,
  };
}

// 实测结果锚定参数默认值（对齐网页 applyObsStats）：导入含 Request Rate / Max Concurrency /
// Total Requests 的 aisbench 结果后，rate/clientC/reqNum 回实测值（未导入时用标定观测值）。
function applyStatsParams(params, obs, cal) {
  if (!obs) return params;
  const c = obs.common || {};
  if (obs.requestRate != null && isFinite(obs.requestRate) && obs.requestRate >= 0) params.rate = obs.requestRate;
  else if (cal && cal.lam != null) params.rate = cal.lam;
  if (c.maxConc != null && c.maxConc > 0) params.clientC = Math.max(1, Math.round(c.maxConc));
  else if (cal && cal.C0 != null) params.clientC = cal.C0;
  const nObs = c.n != null ? c.n : obs.n;
  if (nObs != null && nObs > 0) params.reqNum = Math.max(0, Math.round(nObs));
  return params;
}

// 参数规整（逐字段对齐网页 app.js readParams）：网页在 readParams 里对每个字段
// clamp+round，仿真、返回参数、图表用同一份有效值。DSH 的 overrides / 日志 / 实测锚
// 也必须过同一口径，否则非整/越界值会被引擎内部 |0 截断（mns=1.8→1、reqNum=2.9→2），
// 或 KV 小于 1 块（kvTokens=16、blockSize=128 → 0 块、首步 free 为负）与网页不一致。
function normalizeParams(p) {
  p = p || {};
  const num = (v, d) => (v != null && isFinite(+v) ? +v : d);
  return {
    mnbt: Math.max(16, Math.round(num(p.mnbt, 8192))),
    mns: Math.max(1, Math.round(num(p.mns, 256))),
    mml: Math.max(64, Math.round(num(p.mml, 8192))),
    kvTokens: Math.max(1024, Math.round(num(p.kvTokens, 1e9))),
    blockSize: Math.max(1, Math.round(num(p.blockSize, 16))),
    chunked: !!p.chunked,
    longTh: Math.max(0, Math.round(num(p.longTh, 0))),
    maxPP: 1,                                   // 昇腾平台强制
    policy: p.policy === 'srf' ? 'srf' : 'fcfs',
    srfTh: Math.max(1, Math.round(num(p.srfTh, 2048))),
    longMaxWaitMs: Math.max(0, num(p.longMaxWaitMs, 0)),
    prefixCache: !!p.prefixCache,
    prefixHit: Math.min(1, Math.max(0, num(p.prefixHit, 0.8))),
    mode: (p.mode === 'open' || p.mode === 'rate') ? p.mode : 'closed',
    rate: Math.max(0.01, num(p.rate, 1)),       // 闭环 rr=0 实测锚 → 生效值 0.01（网页同）
    clientC: Math.max(1, Math.round(num(p.clientC, 256))),
    reqNum: Math.max(0, Math.round(num(p.reqNum, 0))),
  };
}

// 校准选项规整（对齐网页 app.js readCalOpts）：
//   isl:  Math.max(16, 值)
//   osl:  >0 原样，否则 0（0 = 按观测 Decode ÷ TPOT 推导）
//   islCv: Math.max(0, 值)
//   tpot: >0 有效（DSH 已按秒传入），否则 undefined（自动）
//   fixedRatio: 夹在 [0.05, 0.95]
function normalizeCalOpts(o) {
  o = o || {};
  const num = (v, d) => (v != null && isFinite(+v) ? +v : d);
  const osl = num(o.osl, 0);
  return {
    isl: Math.max(16, num(o.isl, 3500)),
    osl: isFinite(osl) && osl > 0 ? osl : 0,
    islCv: Math.max(0, num(o.islCv, 0.2)),
    tpot: (o.tpot != null && isFinite(+o.tpot) && +o.tpot > 0) ? +o.tpot : undefined,
    fixedRatio: Math.min(0.95, Math.max(0.05, num(o.fixedRatio, 0.5))),
  };
}

// 服务化日志 found → 参数基线
function applyFoundParams(params, found) {
  if (!found) return params;
  const map = {
    mnbt: 'mnbt', mns: 'mns', mml: 'mml', kvTokens: 'kvTokens', blockSize: 'blockSize',
    chunked: 'chunked', longTh: 'longTh', prefixCache: 'prefixCaching',
  };
  for (const [k, fk] of Object.entries(map)) {
    if (found[fk] != null) params[k] = found[fk];
  }
  return params;
}

function readText(p, what) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch (e) { return { err: '无法读取' + what + ': ' + p }; }
}

// 服务化日志有效性判定：解析器对任意文本也会补默认 pdHint='colocated'（并可能抓 startTime），
// 因此不能按 Object.keys(found).length 判有效；只认真实服务化配置 / 并行 / 调度字段，
// 或显式 PD 分离标记（pdHint='disagg' 仅来自 kv_transfer_config 识别）。
const LOG_VALID_KEYS = [
  'mnbt', 'mns', 'mml', 'dp', 'tp', 'pp', 'ep', 'enableEP', 'nnodes', 'worldSize', 'maxPP',
  'longTh', 'chunked', 'prefixCaching', 'kvTokens', 'blockSize', 'gpuMemUtil', 'maxConc',
  'model', 'specTokens', 'asyncSched', 'kvAvailGiB', 'weightsGb', 'npuHbmGiB', 'weightsTakeGiB',
  'nonTorchGiB', 'memLines', 'quantization', 'kvRole', 'pParallel', 'dParallel',
];
function logFoundValid(found) {
  if (!found || typeof found !== 'object') return false;
  if (found.pdHint === 'disagg') return true;
  return LOG_VALID_KEYS.some((k) => found[k] != null);
}

// validateSource(kind, filePath) → 工作台「添加数据源」落盘前的格式校验。
// 对齐网页 ingestLog/ingestPlot/ingestStats：只读不写，失败返回 { error }，调用方不得覆盖旧来源。
function validateSource(kind, filePath) {
  const { parser: P } = ensureEngine();
  const t = readText(filePath, '数据源');
  if (t && t.err) return { error: t.err, phase: 'io' };
  try {
    if (kind === 'plot') {
      const ds = P.parseAisbenchHtml(t);
      if (!ds || !ds.requests || !ds.requests.length) return { error: '未解析到请求（需要 aisbench 导出的 Plotly HTML，不是截图或图片）', phase: 'parse' };
      return { ok: true, nRequests: ds.requests.length };
    }
    if (kind === 'log') {
      const r = P.parseServiceLog(t);
      if (!logFoundValid(r && r.found)) return { error: '未识别到服务化参数（需要包含 max_num_batched_tokens 等行的启动日志）', phase: 'parse' };
      return { ok: true };
    }
    if (kind === 'stats') {
      const st = P.parseAisbenchText(t);
      if (!st) return { error: '未识别到 aisbench 实测统计（打屏表 / 汇总表 / markdown / 键值行）', phase: 'parse' };
      return { ok: true };
    }
    return { error: '未知来源: ' + kind, phase: 'arg' };
  } catch (e) {
    return { error: '解析失败: ' + ((e && e.message) || e), phase: 'parse' };
  }
}

// 并行默认/基准口径（对齐网页 app.js parFromFound）：无日志 → {dp:1,tp:1,pp:1,ep:1}；
// 分离日志的 p/d 独立分列；混部用同一份。EP 由 parser 按 enable_expert_parallel 补，这里不重算。
function parFromFound(found, side) {
  const def = { dp: 1, tp: 1, pp: 1, ep: 1 };
  if (!found) return def;
  if (side === 'D' && found.d && (found.d.dp != null || found.d.tp != null)) return Object.assign(def, found.d);
  if (side !== 'D' && found.p && (found.p.dp != null || found.p.tp != null)) return Object.assign(def, found.p);
  const nested = side === 'D' ? found.dParallel : found.pParallel;
  const out = Object.assign({}, def);
  ['dp', 'tp', 'pp', 'ep'].forEach((k) => {
    if (nested && nested[k] != null) out[k] = nested[k];
    else if (found[k] != null) out[k] = found[k];
  });
  return out;
}

// simulateFromFiles({ plotPath, logPath?, statsPath?, overrides? })
async function simulateFromFiles(args) {
  const { parser: P, VPE: V } = ensureEngine();
  args = args || {};
  const overrides = args.overrides || args.params || {};

  if (!args.plotPath) return { error: '缺少请求分布图 plotPath（aisbench 导出的 Plotly HTML）', phase: 'plot' };
  const plotText = readText(args.plotPath, '分布图');
  if (plotText && plotText.err) return { error: plotText.err, phase: 'io' };

  let ds;
  try { ds = P.parseAisbenchHtml(plotText); }
  catch (e) { return { error: '分布图解析失败: ' + ((e && e.message) || e), phase: 'plot' }; }

  let found = null;
  let logStats = null;
  let foundP = null;
  let foundD = null;
  if (args.logPath) {
    const t = readText(args.logPath, '服务化日志');
    if (t && !t.err) {
      try { const r = P.parseServiceLog(t); found = r.found; logStats = r.stats; }
      catch (e) { /* 日志可选，解析失败忽略 */ }
    }
  }
  // PD 分离双节点日志：P 节点（prefill）+ D 节点（decode）分别一份启动日志。
  if (args.logPathP) {
    const t = readText(args.logPathP, 'P 节点日志');
    if (t && !t.err) { try { foundP = P.parseServiceLog(t).found; } catch (e) { /* 可选 */ } }
  }
  if (args.logPathD) {
    const t = readText(args.logPathD, 'D 节点日志');
    if (t && !t.err) { try { foundD = P.parseServiceLog(t).found; } catch (e) { /* 可选 */ } }
  }
  const disagg = !!(foundP || foundD);
  // 参数基线：显式混部日志优先；PD 分离时 D 节点（decode 侧 mnbt/mns/mml）为主，P 节点补 tp/pp。
  const paramFound = found || foundD || foundP || null;
  const baseline = found || (disagg ? { p: foundP || null, d: foundD || null, disagg: true } : null);

  let obs = null;
  if (args.statsPath) {
    const t = readText(args.statsPath, '实测结果');
    if (t && !t.err) {
      try { obs = P.parseAisbenchText(t); } catch (e) { /* 实测可选 */ }
    }
  }

  // 校准选项：默认假设 + 显式覆盖；导入实测结果且未显式覆盖时，ISL/OSL/TPOT 负载假设按实测
  // 锚定值填入（网页 applyObsStats → recalibrate 同语义：p_isl=InputTokens、p_osl=OutputTokens、
  // w_tpot=TPOT 均值；用户显式覆盖 = what-if，不再被实测锚覆盖）。
  const calOpts = Object.assign(defaultCalOpts(), overrides.cal || {});
  if (overrides.isl != null) calOpts.isl = overrides.isl;
  if (overrides.osl != null) calOpts.osl = overrides.osl;
  if (overrides.islCv != null) calOpts.islCv = overrides.islCv;
  if (overrides.tpot != null) calOpts.tpot = overrides.tpot;
  if (overrides.fixedRatio != null) calOpts.fixedRatio = overrides.fixedRatio;
  const obsTtft = obs && obs.ttft && obs.ttft.mean != null ? obs.ttft.mean * (obs.ttft.unit === 's' ? 1 : 0.001) : null;
  const obsTpot = obs && obs.tpot && obs.tpot.mean != null ? obs.tpot.mean * (obs.tpot.unit === 's' ? 1 : 0.001) : null;
  if (obs) {
    if (obs.isl && obs.isl.mean != null && overrides.isl == null) calOpts.isl = Math.max(16, Math.round(obs.isl.mean));
    if (obs.osl && obs.osl.mean != null && overrides.osl == null) calOpts.osl = Math.max(1, Math.round(obs.osl.mean));
    // 网页 applyObsStats 把实测 TPOT 锚按整 ms 写入 w_tpot 再做 calibrate（89.79ms → 90ms）；
    // 仅未手动覆盖时按此口径舍入。calibrateSpeed 的实测目标仍用原始精度 obsTpot（见下）。
    if (obsTpot != null && overrides.tpot == null) calOpts.tpot = Math.round(obsTpot * 1000) / 1000;
  }

  let cal;
  try { cal = V.calibrate(ds, normalizeCalOpts(calOpts)); }
  catch (e) { return { error: '负载标定失败: ' + ((e && e.message) || e), phase: 'calibrate' }; }
  if (!cal) return { error: '负载标定失败（请求数据不足）', phase: 'calibrate' };

  // 速度模型校准（对齐网页 anchorOk）：导入实测 TTFT/TPOT 且当前负载假设仍 = 实测锚定值
  // （ISL/OSL/TPOT 未被 what-if 改动）时，用双目标迭代把 prefill/decode 每 token 成本拆分校准
  // 到「仿真复现实测」；否则只做线性近似，避免拿旧实测锚套新负载假设。
  let speedCalib = null;
  if (obsTtft != null && obsTpot != null) {
    const islOk = !(obs.isl && obs.isl.mean != null) || Math.abs(cal.isl - Math.max(16, Math.round(obs.isl.mean))) < 1;
    const oslOk = cal.oslFixed === 0 || !(obs.osl && obs.osl.mean != null) ||
      Math.abs(cal.oslFixed - Math.max(1, Math.round(obs.osl.mean))) < 1;
    const tpotOk = Math.round(cal.tpot * 1000) === Math.round(obsTpot * 1000);
    if (islOk && oslOk && tpotOk) {
      try {
        const p0 = applyFoundParams(defaultParams(cal), paramFound);
        V.calibrateSpeed(cal, p0, { ttftMean: obsTtft, tpotMean: obsTpot });
        speedCalib = cal.speedCalib || null;
      } catch (e) { /* 校准失败不阻断仿真 */ }
    }
  }

  // 构造仿真参数：默认（标定建议值）→ 日志基准 → 实测锚定 → 显式覆盖
  // （网页顺序：loadDataset 建议值 → applyLogParams 日志优先 → applyObsStats 实测锚 rate/clientC/reqNum）
  let params = defaultParams(cal);
  params = applyFoundParams(params, paramFound);
  params = applyStatsParams(params, obs, cal);
  for (const k of ['mnbt', 'mns', 'mml', 'kvTokens', 'blockSize', 'chunked', 'longTh', 'policy',
    'srfTh', 'longMaxWaitMs', 'maxPP', 'prefixCache', 'prefixHit', 'mode', 'rate', 'clientC', 'reqNum']) {
    if (overrides[k] !== undefined) params[k] = overrides[k];
  }
  // 与网页同源的参数规整：仿真、返回参数、图表都用同一份有效值
  params = normalizeParams(params);

  let sim;
  try { sim = V.simulate(cal, params); }
  catch (e) { return { error: '仿真失败: ' + ((e && e.message) || e), phase: 'simulate' }; }
  // 引擎结束时刻：未完成请求的开放阶段在此闭合（Gantt 起止一致，b ≥ a）
  const simEnd = (sim.metrics && sim.metrics.simDur != null) ? sim.metrics.simDur : 0;

  // 负载假设是否被 what-if 覆盖（决定实测锚/速度校准的适用口径）
  const calOverride = ['isl', 'osl', 'islCv', 'tpot', 'fixedRatio'].some((k) => overrides[k] != null);

  return {
    ok: true,
    source: {
      nRequests: ds.requests.length,
      nConcurrency: (ds.conc || []).length,
      log: logStats || null,
      baseline: baseline || null,
      baselineP: foundP || null,
      baselineD: foundD || null,
      pdHint: disagg ? 'disagg' : ((found && found.pdHint) || 'colocated'),
      // 并行默认/基准口径（网页 parFromFound）：P/D 分列，混部同源；无日志默认 1
      parallel: {
        disagg,
        p: parFromFound(foundP || found, 'P'),
        d: parFromFound(foundD || found, 'D'),
        pFromLog: !!(foundP || found),
        dFromLog: !!(foundD || found),
      },
      obs: obs ? {
        ttft: obs.ttft || null, tpot: obs.tpot || null, e2e: obs.e2e || null,
        decode: obs.decode || null, itl: obs.itl || null, isl: obs.isl || null,
        osl: obs.osl || null, reqTput: obs.reqTput || null,
        common: obs.common || null, throughput: obs.throughput != null ? obs.throughput : null,
        n: obs.n != null ? obs.n : null, requestRate: obs.requestRate != null ? obs.requestRate : null,
      } : null,
      speedCalib: speedCalib,
    },
    assumptions: {
      isl: cal.isl, oslFixed: cal.oslFixed, islCv: cal.islCv, tpotMs: cal.tpot * 1000,
      fixedRatio: cal.fixedRatio, mode: cal.isClosed ? 'closed' : 'open',
      lam: cal.lam, C0: cal.C0, isQueued: !!cal.isQueued, ddP50: cal.ddP50,
    },
    // 标定建议值（网页「应用建议参数」/基准徽标同源）：mnbt/mml/kvTokens
    suggest: cal.suggest || null,
    // 数据集实测参照（「aisbench 请求分布图数据」面板）：分位数与网页 renderObsPanel 同口径
    obs: {
      nReqs: cal.nReqs, C0: cal.C0, Cbar: cal.Cbar, lam: cal.lam,
      isClosed: !!cal.isClosed, isQueued: !!cal.isQueued, obsSpan: cal.obsSpan,
      ttft: cal.obsTtft, dd: cal.obsDd, e2e: cal.obsE2e, osl: cal.obsOsl,
      // 从观测推导的输出吞吐（只含输出 token；网页旧口径把 ISL 也算进去会虚高）
      outTput: cal.obsOutTput != null ? cal.obsOutTput : null,
    },
    params: Object.assign({}, params, {
      // 测试参数生效值（实测锚字段与「实际生效参数」一致：ISL 2058 / OSL 2048）
      isl: cal.isl,
      osl: cal.oslFixed > 0 ? cal.oslFixed : null,     // 0 = 自动 → null（客户端显示占位）
      islCv: cal.islCv,
      tpot: cal.tpot,                                   // 秒
      tpotMs: cal.tpot * 1000,                          // 显示用整 ms 锚
      fixedRatio: cal.fixedRatio,
      // 与引擎 simulate 的 totalBlocks = max(1, ⌊kvTokens/blockSize⌋) 同口径：
      // blockSize 大于 token 预算时至少 1 块（旧返回 0，与引擎实际 1 块不一致）
      kvTotalBlocks: Math.max(1, Math.floor(params.kvTokens / params.blockSize)),
    }),
    metrics: sim.metrics,
    // 全时轴（网页口径）：不截尾部，图表侧按需聚合；每步带 inflight（客户端在途）
    steps: (sim.steps || []).map((s) => ({
      t: s.t, run: s.run, wait: s.wait, inflight: s.inflight != null ? s.inflight : 0,
      preempt: s.preempt ? 1 : 0, nPre: s.nPre, nDec: s.nDec, free: s.free,
    })),
    reqs: (sim.reqs || []).map((r) => ({
      a: r.arrival != null ? r.arrival : 0,
      f: r.firstT != null ? r.firstT : null,
      e: r.endT != null ? r.endT : null,
      o: r.output != null ? r.output : 0,
      fin: !!r.finish,
      pre: r.preempts || 0,
      pt: (r.preemptTs || []).slice(0, 12),
      phases: (r.phases || []).map((p) => ({
        a: p[0],
        // 未闭合阶段在引擎结束时刻闭合（旧 fallback 用 firstT/arrival 可能 < a，
        // 如 scheduler-gantt-negative 的 a=161.46、b=0.896）；已完成请求阶段均已闭合
        b: p[1] != null ? p[1] : (r.endT != null ? r.endT : simEnd),
        k: p[2],
      })),
    })),
    // 与 metrics 总体同口径：只统计已完成请求（stalled/0 完成时不再混入未完成请求的 TTFT）
    ttfts: (sim.reqs || []).filter((r) => r.firstT != null && r.finish).map((r) => r.firstT - r.arrival),
    tpots: (sim.reqs || []).filter((r) => r.finish && r.output >= 2).map((r) => (r.endT - r.firstT) / (r.output - 1)),
    // 观测参照（showObs 叠加）：每请求 [到达, 首token, 完成] · 观测并发曲线 · 观测 TTFT
    obsTriple: ds.requests.map((r) => [r[0], r[0] + r[1], r[0] + r[1] + r[2]]),
    obsConc: (ds.conc || []).map((p) => [p[0], p[1]]),
    obsTtfts: ds.requests.map((r) => r[1]),
    // 适用口径：引擎为单一混部统一调度；PD 分离仅分列 P/D 基准，不推测分离压测数值
    scope: {
      engine: 'colocated-unified',
      pd: disagg ? 'dual-node-baseline' : 'colocated',
      anchored: speedCalib ? 'speed-calibrated' : (obs ? (calOverride ? 'what-if' : 'measured-anchored') : 'auto-default'),
      notes: [
        disagg
          ? 'PD 分离：P/D 并行与基准分列展示；TTFT/TPOT 仍为统一混部引擎视角，非分离压测数值（待双节点日志实测定标）'
          : 'PD 混部：单引擎统一调度（RUNNING 优先 decode → 剩余预算收 prefill）',
        speedCalib
          ? '速度模型已按实测 TTFT/TPOT 双目标校准'
          : (obs
            ? (calOverride ? '负载假设为 what-if 覆盖值（未套实测锚，速度模型不校准）' : '已按实测锚定 ISL/OSL/TPOT 与速率/并发/请求数')
            : '自动默认假设（ISL 3500 · CV 0.2 · TPOT 自动）'),
      ],
    },
  };
}

// chart(result, pythonPath?) → 调度指标对比图 PNG（Buffer），失败返回 null。
function chart(result, pythonPath) {
  const py = pythonPath || process.env.PAE_PYTHON || 'python';
  const script = path.join(__dirname, '..', 'tools', 'sched_chart.py');
  try {
    const r = spawnSync(py, [script], { input: JSON.stringify(result), maxBuffer: 20 * 1024 * 1024 });
    if (r.status !== 0 || !r.stdout || r.stdout.length < 8) return null;
    return r.stdout;
  } catch (e) { return null; }
}

module.exports = { ensureEngine, simulateFromFiles, defaultCalOpts, defaultParams, applyStatsParams, normalizeParams, normalizeCalOpts, validateSource, chart };
