// profiling.js —— 昇腾 Profiling 负载分析封装（复用 workload-analysis + query/profiling.js）。
// 浏览器目录扫描（File System Access API）替换为 Node fs；解析/组装/查询层原样复用。
'use strict';

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
require('./shim');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const WORKLOAD = path.join(PROJECT_ROOT, 'frontend', 'workload-analysis');
const QUERY = path.join(PROJECT_ROOT, 'frontend', 'query');

let eng = null;
function ensureEngine() {
  if (eng) return eng;
  const scanner = require(path.join(WORKLOAD, 'js', 'scanner.js'));
  const parseWorker = require(path.join(WORKLOAD, 'js', 'parse.worker.js'));
  const dataset = require(path.join(WORKLOAD, 'js', 'dataset.js'));
  const models = require(path.join(WORKLOAD, 'js', 'models.js'));
  const q = require(path.join(QUERY, 'profiling.js'));
  const hostApi = require(path.join(QUERY, 'host_api.js'));
  // host_api 依赖浏览器全局 PA.csv（parseCsvText/num）与 PA.profiling（resolveCard/list_cards）。
  // csv.js 是双挂载（require 即写 globalThis.PA.csv）；profiling 查询模块补 PA.profiling。
  require(path.join(WORKLOAD, 'js', 'csv.js'));
  globalThis.PA = globalThis.PA || {};
  globalThis.PA.profiling = q;
  eng = { scanner, parseWorker, dataset, MODELS: models.MODELS, SEM: models.SEMANTICS, q, hostApi };
  return eng;
}

// Node 版目录扫描：产出 scanner.classify 需要的 entries [{name,isDir,ascend}]
function scanDirNode(rootPath) {
  let names;
  try { names = fs.readdirSync(rootPath); } catch (e) { return { error: '无法读取目录: ' + rootPath, phase: 'io' }; }
  const entries = [];
  for (const name of names) {
    const full = path.join(rootPath, name);
    let isDir = false;
    try { isDir = fs.statSync(full).isDirectory(); } catch (e) { continue; }
    const entry = { name, isDir, ascend: [] };
    if (isDir) {
      try {
        const subs = fs.readdirSync(full);
        if (subs.indexOf('ASCEND_PROFILER_OUTPUT') >= 0) entry.ascend = ['ASCEND_PROFILER_OUTPUT'];
      } catch (e) { /* 无权限读取子目录则视为无 ascend */ }
    }
    entries.push(entry);
  }
  return entries;
}

// 定位某 target 的 kernel CSV 并读文本（等价 pipeline.js resolveTargetFile 的 Node 版）
function resolveTargetText(rootPath, t, rootName, scanner) {
  const baseDir = (t.dir === rootName) ? rootPath : path.join(rootPath, t.dir);
  const ascDir = path.join(baseDir, 'ASCEND_PROFILER_OUTPUT');
  let names;
  try { names = fs.readdirSync(ascDir); } catch (e) { return { err: scanner.ERR_MSG.noKernelCsv }; }
  const matched = scanner.pickKernelName(names);
  if (!matched) return { err: scanner.ERR_MSG.noKernelCsv };
  let text;
  try { text = fs.readFileSync(path.join(ascDir, matched), 'utf8'); } catch (e) { return { err: '读取失败: ' + matched }; }
  let apiText = null;
  try { apiText = fs.readFileSync(path.join(ascDir, 'api_statistic.csv'), 'utf8'); } catch (e) { apiText = null; }
  return { text, apiText, file: matched };
}

function targetsFromClass(cls, rootName) {
  let targets;
  if (cls.form === 'run') {
    targets = (cls.ranks || []).map((rn, i) => ({ key: 'r' + i, dir: rn.name, rank: rn.rank }));
  } else if (cls.wholeTarget && cls.wholeTarget !== '.') {
    const one = (cls.ranks || []).find((x) => x.name === cls.wholeTarget);
    targets = [{ key: 'w0', dir: cls.wholeTarget, rank: one ? one.rank : null }];
  } else {
    targets = [{ key: 'w0', dir: rootName, rank: null }];
  }
  return targets;
}

// mount(dirPath) → 扫描目录 + 逐 rank 解析 + 组装，返回可查询的 state。
async function mount(dirPath) {
  const { scanner, parseWorker, dataset, MODELS, SEM, hostApi } = ensureEngine();
  if (!dirPath) return { error: '缺少 Profiling 目录路径', phase: 'arg' };

  const rootName = path.basename(dirPath);
  const entries = scanDirNode(dirPath);
  if (entries && entries.error) return entries;

  const cls = scanner.classify(entries);
  if (!cls.form) return { error: scanner.ERR_MSG.notParsed, phase: 'scan' };

  const targets = targetsFromClass(cls, rootName);
  const ranks = [];
  const apis = {};
  for (const t of targets) {
    const rt = resolveTargetText(dirPath, t, rootName, scanner);
    if (rt.err) { ranks.push({ key: t.key, dir: t.dir, rank: t.rank, err: rt.err }); continue; }
    let pr;
    try { pr = parseWorker.parseFull(rt.text, t.dir); }
    catch (e) { pr = { err: (t.dir || '') + ' 解析异常: ' + ((e && e.message) || e) }; }
    if (pr.err) { ranks.push({ key: t.key, dir: t.dir, rank: t.rank, err: pr.err }); continue; }
    ranks.push({ key: t.key, dir: t.dir, rank: t.rank, seg: pr });
    if (rt.apiText) {
      try { apis[t.key] = hostApi.parseText(rt.apiText); } catch (e) { /* api 解析失败忽略 */ }
    }
  }

  const anySeg = ranks.some((r) => r.seg);
  if (!anySeg) {
    return { error: '所有卡均未解析成功: ' + (ranks[0] && ranks[0].err), phase: 'parse' };
  }

  const rec = dataset.assemble({ form: cls.form, ranks, models: MODELS, sem: SEM, name: rootName });
  rec.id = 'mount';
  rec.name = rootName;

  const segs = {};
  ranks.forEach((r) => { if (r.seg) segs[r.key] = r.seg; });
  const firstKey = (ranks.find((r) => r.seg) || ranks[0]).key;
  const state = { rec, segs, sem: SEM, sel: { rk: firstKey, kind: 'file' }, label: rootName, apis };

  return {
    ok: true,
    dir: dirPath,
    rootName,
    form: cls.form,
    ranks: rec.ranks.map((r) => ({ key: r.key, dir: r.dir, err: r.err || null })),
    apis: Object.keys(apis),
    state,
  };
}

// query(state, name, args) → 调用 query/profiling.js 的查询函数（白名单）。
const QUERY_NAMES = [
  'get_overview', 'get_phase_timings', 'get_module_breakdown', 'get_hot_ops', 'search_ops',
  'compare_chunks', 'list_cards', 'get_comm', 'compare_cards', 'compare_card_chunks',
  'get_op_instances', 'align_op',
];
function query(state, name, args) {
  const { q } = ensureEngine();
  if (QUERY_NAMES.indexOf(name) < 0) return { error: '未知查询: ' + name, phase: 'query' };
  try {
    const out = q[name](args || {}, state);
    return out && out.error ? out : out;
  } catch (e) {
    return { error: ((e && e.message) || String(e)), phase: 'query' };
  }
}

// Host 接口查询（query/host_api.js：get_host_apis / search_host_apis / compare_host_apis）。
// 复用已解析并留存到 state.apis 的 api_statistic.csv（每卡 {rows}），按卡查 Host 侧接口耗时。
const HOST_API_NAMES = ['get_host_apis', 'search_host_apis', 'compare_host_apis'];
function hostApiQuery(state, name, args) {
  const { hostApi } = ensureEngine();
  if (!state || !state.rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  if (typeof hostApi[name] !== 'function') return { error: '未知 Host 查询: ' + name, phase: 'host' };
  try { return hostApi[name](args || {}, state); }
  catch (e) { return { error: ((e && e.message) || String(e)), phase: 'host' }; }
}

// ---------------------------------------------------------------------------
// Profiling 视图数据层（对齐网页 frontend/workload-analysis 的信息结构）
// 摘要 / 模块 chip 与比例 / Prefill·Decode 方块 / 架构 / 阶段树 / 图例 /
// 算子条带 / 算子详情 / 统计表与导出所需数据，全部在引擎计算，客户端只渲染。
// 数值口径与网页 ui.js 保持一致（buildProfile / wholeTree / runTree / renderBand / renderTable）。
// ---------------------------------------------------------------------------
const VIEW_PALETTE = {
  SWA: '#2563eb', C4A: '#059669', C128A: '#db2777', Dense: '#65a30d', DSA: '#0891b2',
  SFA: '#4f46e5', LA: '#c026d3', FA: '#ca8a04', SA: '#c2410c', MoE: '#d97706',
  comm: '#7c3aed', cast: '#ea580c', argmax: '#e11d48', marker: '#64748b', other: '#64748b',
  util: '#0d9488', file: '#8b949e',
};
const VIEW_TREE_CAP = 300;   // 左树一层 chunk 最多展开这么多层（网页 TREE_CAP）
const VIEW_BAND_CAP = 4000;  // 条带超过这么多算子按像素合并（网页 BAND_CAP）
const VIEW_MOD_DEFS = [
  { key: 'SWA', label: 'SWA 注意' }, { key: 'C4A', label: 'C4A 注意' },
  { key: 'C128A', label: 'C128A 注意' }, { key: 'Dense', label: 'Dense 层' },
  { key: 'DSA', label: 'DSA 注意' }, { key: 'SFA', label: 'SFA 注意' },
  { key: 'LA', label: 'LA 线性注意' }, { key: 'FA', label: 'FA 全注意' },
  { key: 'SA', label: 'SA 稀疏注意' }, { key: 'attn?', label: '注意(未知)' },
  { key: 'MoE', label: 'MoE 阶段' }, { key: 'FFN', label: 'FFN 阶段' },
  { key: 'gap', label: '窗间/未归属' }, { key: 'pre', label: '前处理' }, { key: 'post', label: '后处理' },
];
const VIEW_ATTN_PHASE_NAME = { LA: 'LinearAttention', FA: 'FullAttention', SWA: 'SlidingWindowAttention', SA: 'SparseAttention', SFA: 'SparseFlashAttention' };
const VIEW_COMM_KW = ['hccl', 'rccl', 'allreduce', 'allgather', 'reducescatter', 'hccs', 'receive', 'notify', 'remote', 'sendrecv', 'comm_', 'memcpyasync'];

let viewKws = null;
function viewKeywords() {
  if (viewKws) return viewKws;
  const o = { SWA: [], C4A: [], C128A: [], MoE: [] };
  try {
    const MODELS = ensureEngine().MODELS || [];
    MODELS.forEach(function (m) {
      const th = (m && m.typeHints) || {};
      ['SWA', 'C4A', 'C128A', 'MoE'].forEach(function (k) {
        (th[k] || []).forEach(function (kw) { if (kw && o[k].indexOf(kw) < 0) o[k].push(kw); });
      });
    });
  } catch (e) { /* 关键字缺失不阻断 */ }
  viewKws = o;
  return o;
}
// 视图层依赖（惰性补齐 stats/csv/util 模块，避免污染 ensureEngine 的初次加载）
function viewDeps() {
  const e = ensureEngine();
  if (!e.stats) {
    e.stats = require(path.join(WORKLOAD, 'js', 'stats.js'));
    e.csv = require(path.join(WORKLOAD, 'js', 'csv.js'));
    e.util = require(path.join(WORKLOAD, 'js', 'util.js'));
  }
  return e;
}
function segGet(segs, key) {
  if (!segs || key == null) return null;
  return typeof segs.get === 'function' ? segs.get(key) : segs[key];
}
function hasAnyKw(name, kws) {
  for (let i = 0; i < kws.length; i++) {
    const k = kws[i];
    if (k.length >= 3 && name.indexOf(k) >= 0) return true;
  }
  return false;
}
function catColor(cat) { return VIEW_PALETTE[cat] || VIEW_PALETTE.other; }
function tyColor(ty) { return VIEW_PALETTE[ty] || null; }
function modelLayerType(model, j) {
  if (model && model._expanded && model._expanded[j]) return model._expanded[j].type;
  return null;
}
function isDenseModel(model) { return !!(model && model.denseFFN); }
function moeLabel(model) { return isDenseModel(model) ? 'FFN 阶段' : 'MoE 阶段'; }
function isFfnHalf(w) { return !!(w && w.kind === 'moe' && w.ffn && !w.moe); }
function catOfName(name, model) {
  if (!name) return 'other';
  if (name.indexOf('HcPre') === 0 || name.indexOf('HcPost') === 0) return 'marker';
  if (name.indexOf('Cast') >= 0 && name.indexOf('ArgMax') < 0) return 'cast';
  if (name.indexOf('ArgMax') >= 0) return 'argmax';
  if (hasAnyKw(name, VIEW_COMM_KW)) return 'comm';
  const kw = viewKeywords();
  if (hasAnyKw(name, kw.MoE)) return 'MoE'; // MegaMoe… 含 Moe；先于注意层判定
  if (model) {
    const th = model.typeHints || {};
    if (th.Dense && hasAnyKw(name, th.Dense)) return 'Dense';
    if (th.DSA && hasAnyKw(name, th.DSA)) return 'DSA';
    if (th.SFA && hasAnyKw(name, th.SFA)) return 'SFA';
    if (th.LA && hasAnyKw(name, th.LA)) return 'LA';
    if (th.FA && hasAnyKw(name, th.FA)) return 'FA';
    if (th.SA && hasAnyKw(name, th.SA)) return 'SA';
    if (model.denseFFN && th.FFN && hasAnyKw(name, th.FFN)) return 'MoE';
  }
  if (hasAnyKw(name, kw.SWA)) return 'SWA';
  if (hasAnyKw(name, kw.C4A)) return 'C4A';
  if (hasAnyKw(name, kw.C128A)) return 'C128A';
  return 'other';
}
function winKindName(w, model) {
  if (!w) return null;
  if (w.kind === 'attn') return '注意';
  if (w.kind === 'moe') return (isFfnHalf(w) || isDenseModel(model)) ? 'FFN' : 'MoE';
  return null;
}
function nameOfPhase(model, j, w) {
  if (!w) return null;
  if (w.kind === 'moe') return isFfnHalf(w) ? 'FFN 阶段' : moeLabel(model);
  if (w.kind !== 'attn') return null;
  const ty = modelLayerType(model, j);
  return ty ? (VIEW_ATTN_PHASE_NAME[ty] || ty) : '注意力阶段';
}
function layerTagTxt(col, u, isPair, model) {
  const w0 = u && u.w0, w1 = u && u.w1;
  const moeHalf = !!(w1 && (w1.moe || (w1.kind === 'moe' && !isFfnHalf(w1))) && !isDenseModel(model));
  const half = moeHalf ? 'MoE' : 'FFN';
  const ty = col && col.ty;
  const isLa = ty === 'LA' || !!(w0 && w0.la && !w0.fa);
  const isFa = ty === 'FA' || !!(w0 && w0.fa && !w0.la);
  if (isPair && isLa) return 'GDN+' + half;
  if (isPair && isFa) return 'GQA+' + half;
  const w0t = winKindName(w0, model), w1t = w1 ? winKindName(w1, model) : null;
  return ty || (isPair ? ((w0t || '?') + '+' + (w1t || '?')) : (w0t || '?')) || null;
}
function halfColorOf(model, j, w, order) {
  if (w && w.kind === 'moe') return catColor('MoE');
  if (w && w.kind === 'attn') return tyColor(modelLayerType(model, j)) || catColor('other');
  if (!w || !model) return catColor('other');
  const tyC = tyColor(modelLayerType(model, j));
  return tyC ? (order === 1 ? catColor('MoE') : tyC) : catColor('other');
}
function unitColors(model, g, u) {
  const ty = modelLayerType(model, g);
  const c1 = halfColorOf(model, g, u.w0, 0);
  const c2 = u.w1 ? halfColorOf(model, g, u.w1, 1) : null;
  return { c1: c1, c2: c2, ty: ty };
}
function phaseRowsOfViz(model, u, base) {
  const out = [];
  if (!u.w1) return out;
  const g = base.layerJ;
  const named = [u.w0, u.w1].map(function (w) { return { w: w, nm: nameOfPhase(model, g, w) }; });
  let list;
  if (named[0].nm && named[1].nm) {
    list = u.w0.kind === 'attn' ? named : [named[1], named[0]];
  } else if (named[0].nm || named[1].nm) {
    const known = named[0].nm ? 0 : 1, other = 1 - known;
    list = [named[known], { w: named[other].w, nm: null }];
  } else {
    list = named;
  }
  list.forEach(function (it, i) {
    const w = it.w;
    const sel = { rk: base.rk, kind: 'layer', passIdx: base.passIdx, w0: w.k, w1: null, phase: true, layerJ: g };
    if (base.st != null) { sel.st = base.st; sel.chunkK = base.chunkK; }
    out.push({
      label: it.nm || (i === 0 ? '子窗 1（未识别）' : '子窗 2（未识别）'),
      sub: util().fmtUs(w.e - w.s),
      bw: halfColorOf(model, g, w, i),
      sel: sel
    });
  });
  return out;
}
function util() { return viewDeps().util; }
function modelPassIndexes(seg) {
  const out = [];
  for (let i = 0; i < seg.passes.length; i++) if (!seg.passes[i].sampling) out.push(i);
  return out;
}
function passWindowsOf(seg, pass) {
  const out = [];
  for (let i = pass.winLo; i <= pass.winHi; i++) {
    const w = seg.windows[i];
    if (w && !w.short && !w.tail && !w.spec) out.push(w);
  }
  return out;
}
function passIsMtp(p, seg) {
  if (p && p.mtp) return true;
  if (!p || !seg || p.winLo == null) return false;
  let n = 0, nSpec = 0;
  for (let i = p.winLo; i <= p.winHi; i++) {
    if (!seg.windows[i]) continue;
    n++;
    if (seg.windows[i].spec) nSpec++;
  }
  return n > 0 && nSpec === n;
}
function unitsOfViz(ws) {
  const D = viewDeps().dataset;
  const u = D.unitsOfWindows(ws);
  return u.units.map(function (x) {
    return x.kind === 'pair' ? { w0: x.w0, w1: x.w1 } : { w0: x.w0, w1: null };
  });
}
function unitDur(u) { return u.w1 ? (u.w1.e - u.w0.s) : (u.w0.e - u.w0.s); }
function pairSpan(u) { return { s: u.w0.s, e: u.w1 ? u.w1.e : u.w0.e }; }
function ppCovTxt(rec) {
  const pp = rec.ppPrefix;
  if (!pp) return '';
  return (pp.tail ? '后 ' : '前 ') + pp.layers + '/' + (pp.total || rec.layers) + ' 层';
}
function ppLayerOff(rec, nLocal) {
  const pp = rec.ppPrefix;
  return (pp && pp.tail) ? (pp.total - nLocal) : 0;
}
function phaseTagOf(phase, n) { return phase === 'decode' ? 'Decode ' + n : 'Prefill ' + n; }
function phaseSeqOf(list) {
  const c = { prefill: 0, decode: 0 }, out = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || p.sampling || p.mtp) { out.push(0); continue; }
    const ph = p.phase === 'decode' ? 'decode' : 'prefill';
    if (ph === 'decode') { c.decode++; out.push(c.decode); }
    else { c.prefill++; out.push(c.prefill); }
  }
  return out;
}
function mtpStepCount(seg, p) {
  const seen = {};
  let n = 0;
  if (!p || p.winLo == null) return 0;
  for (let i = p.winLo; i <= p.winHi; i++) {
    const w = seg.windows[i];
    const s = w && w.specStep;
    if (s != null && !seen[s]) { seen[s] = true; n++; }
  }
  return n;
}
function recIsHc(rec, state) {
  if (rec && rec.model && rec.model.chain === 'hc') return true;
  if (rec && rec.ranks && rec.ranks.length && state && state.segs) {
    const s0 = segGet(state.segs, rec.ranks[0].key);
    if (s0 && s0.scheme === 'hc') return true;
  }
  return false;
}
function mtpModTxt(seg, rec, state) {
  if ((seg && seg.scheme === 'hc') || recIsHc(rec, state)) return 'SWA+MoE';
  if (rec && rec.model && rec.model.id === 'GLM5.2') return 'Indexer+SFA+MoE';
  if (seg && seg.scheme === 'mm3') return 'GQA+FFN';
  if (rec && rec.model && rec.model.denseFFN) return 'GDN+FFN';
  return 'FA+MoE';
}
function moeFormLabel(f) {
  if (f === 'MegaMoE') return 'MegaMoE 全融合';
  if (f === 'Dispatch+Combine') return 'Dispatch+Combine（MC2 未启用）';
  return f;
}
function modLabelOf(key, label, model) { return key === 'MoE' ? moeLabel(model) : label; }
function mtpPassNodesViz(seg, p, pi, rk) {
  const U = util();
  const isHc = seg.scheme === 'hc';
  const steps = [], byStep = {};
  for (let w = p.winLo; w <= p.winHi; w++) {
    const ww = seg.windows[w];
    if (!ww || !ww.spec || !ww.specStep) continue;
    let st = byStep[ww.specStep];
    if (!st) { st = byStep[ww.specStep] = { step: ww.specStep, wins: [] }; steps.push(st); }
    st.wins.push(ww);
  }
  const out = [];
  steps.forEach(function (st) {
    let faW = null, moeW = null, postW = null, pre = null, postSpan = null;
    st.wins.forEach(function (ww) {
      if (ww.specPreS != null && ww.specPreE != null && ww.specPreE > ww.specPreS) {
        pre = { s: ww.specPreS, e: ww.specPreE };
      }
      if (ww.specPost) postW = ww;
      else if (ww.specPostS != null && ww.specPostE != null && ww.specPostE > ww.specPostS) {
        postSpan = { s: ww.specPostS, e: ww.specPostE };
      }
      if ((ww.role === 'attn' || ww.role === 'single') && (ww.fa || ww.la) && !ww.specPost) faW = ww;
      else if (ww.role === 'moe') moeW = ww;
      else if (!ww.role && ww.kind === 'attn' && !ww.specPost) faW = ww;
      else if (!ww.role && ww.kind === 'moe') moeW = ww;
    });
    const kids = [];
    if (pre) kids.push({
      label: '前处理', sub: U.fmtUs(pre.e - pre.s),
      sel: { rk: rk, kind: 'span', t0: pre.s, t1: pre.e, passIdx: pi, spec: 'pre', specStep: st.step },
      bw: catColor('cast')
    });
    if (faW) kids.push({
      label: isHc ? 'SWA 注意' : (faW.la && !faW.fa ? 'GDN 线性注意' : 'FA 全注意'), sub: U.fmtUs(faW.e - faW.s),
      sel: { rk: rk, kind: 'layer', passIdx: pi, w0: faW.k, w1: null, spec: 'fa', specStep: st.step },
      bw: catColor('FA')
    });
    if (moeW) kids.push({
      label: 'MoE', sub: U.fmtUs(moeW.e - moeW.s),
      sel: { rk: rk, kind: 'layer', passIdx: pi, w0: moeW.k, w1: null, spec: 'moe', specStep: st.step },
      bw: catColor('MoE')
    });
    if (postW) kids.push({
      label: '后处理', sub: U.fmtUs(postW.e - postW.s),
      sel: { rk: rk, kind: 'layer', passIdx: pi, w0: postW.k, w1: null, spec: 'post', specStep: st.step },
      bw: catColor('argmax')
    });
    else if (postSpan) kids.push({
      label: '后处理', sub: U.fmtUs(postSpan.e - postSpan.s),
      sel: { rk: rk, kind: 'span', t0: postSpan.s, t1: postSpan.e, passIdx: pi, spec: 'post', specStep: st.step },
      bw: catColor('argmax')
    });
    out.push({
      label: '投机步 ' + st.step,
      sub: (isHc ? 'SWA+MoE' : 'FA+MoE') + ' · ' + U.fmtUs(st.wins[st.wins.length - 1].e - st.wins[0].s),
      tag: 'MTP',
      closed: true,
      children: kids,
      sel: { rk: rk, kind: 'pass', passIdx: pi, spec: 'mtp', specStep: st.step },
      bw: catColor('argmax')
    });
  });
  return out;
}
function mtpGroupNodeViz(nodes) {
  if (!nodes.length) return null;
  const seen = {};
  let nStep = 0;
  nodes.forEach(function (nd) {
    const s = nd.sel && nd.sel.specStep;
    if (s != null && !seen[s]) { seen[s] = true; nStep++; }
  });
  return { label: '投机推理（MTP×' + (nStep || nodes.length) + '）', rowCls: 't1', children: nodes };
}
function attachMtpKidsViz(pNode, seg, p, pi, rk) {
  const kids = mtpPassNodesViz(seg, p, pi, rk);
  if (!kids.length) return 0;
  const wrap = mtpGroupNodeViz(kids);
  wrap.closed = true;
  wrap.rowCls = null;
  pNode.children.push(wrap);
  return kids.length;
}
function busyOnWindows(seg, wins) {
  const csv = viewDeps().csv;
  const per = [];
  for (let i = 0; i < wins.length; i++) per.push(0);
  if (!seg.rows || seg.rows.length < 2 || !wins.length) return per;
  const map = seg.map, minStart = seg.minStart || 0, n = wins.length;
  let idx = 0;
  for (let i = 1; i < seg.rows.length; i++) {
    const row = seg.rows[i];
    if (!row) continue;
    const v = csv.num(map.get(row, 'start'));
    if (v === null) continue;
    const s = v - minStart;
    const dur = csv.num(map.get(row, 'dur'));
    if (dur === null || dur <= 0) continue;
    while (idx > 0 && idx < n && s < wins[idx].s) idx--;
    while (idx < n && s >= wins[idx].e) idx++;
    if (idx < n && s >= wins[idx].s) per[idx] += dur;
  }
  return per;
}
function windowKeyOf(model, g, w, order) {
  if (w && w.kind === 'moe') return isFfnHalf(w) ? 'FFN' : 'MoE';
  const ty = modelLayerType(model, g);
  if (w && w.kind === 'attn') return ty || 'attn?';
  if (!w || !model) return 'attn?';
  return ty ? (order === 1 ? 'MoE' : ty) : 'attn?';
}
// 模块耗时画像（网页 ui.js buildProfile 的引擎版；whole 含前/后处理与 gap，run 跨 stage 代表卡 Σ）
function buildProfile(state) {
  const rec = state.rec;
  const model = rec.model;
  const modUs = {}, modN = {};
  const perLayer = new Array((rec.layers || 0) + 1);
  let total = 0, pre = 0, post = 0, gap = 0;
  for (let mi = 0; mi < perLayer.length; mi++) perLayer[mi] = 0;
  function addInto(mu, mn, key, us, cnt) {
    if (!(key in mu)) { mu[key] = 0; mn[key] = 0; }
    mu[key] += us; mn[key] += cnt;
  }
  function addMod(key, us, cnt) { addInto(modUs, modN, key, us, cnt); }
  function scan(seg, passIdx, gBase, loUsed, cMod, cN) {
    const pass = seg.passes[passIdx];
    const ws = passWindowsOf(seg, pass);
    if (!ws.length) return { firstE: 0, firstS: 0, busySum: 0 };
    const us = unitsOfViz(ws);
    const wl = [], gl = [], ol = [];
    us.forEach(function (u, j) {
      const g = loUsed ? (gBase + j) : (j + 1);
      wl.push(u.w0); gl.push(g); ol.push(0);
      if (u.w1) { wl.push(u.w1); gl.push(g); ol.push(1); }
    });
    const per = busyOnWindows(seg, wl);
    let busySum = 0;
    for (let i2 = 0; i2 < wl.length; i2++) {
      const busy = per[i2];
      if (!busy) continue;
      busySum += busy;
      const key = windowKeyOf(model, gl[i2], wl[i2], ol[i2]);
      addMod(key, busy, 1);
      if (cMod) addInto(cMod, cN, key, busy, 1);
      if (gl[i2] <= rec.layers) perLayer[gl[i2]] += busy;
    }
    return { firstE: ws[ws.length - 1].e, firstS: ws[0].s, busySum: busySum };
  }
  if (rec.form === 'whole') {
    const s0 = segGet(state.segs, rec.ranks[0].key);
    if (!s0 || s0.mode !== 'layered' || !s0.passes.length) return null;
    const pi = rec.primaryIdx != null ? rec.primaryIdx : 0;
    const p0 = s0.passes[pi];
    if (!p0) return null;
    const gBase = (rec.ppPrefix && rec.ppPrefix.tail) ? (rec.ppPrefix.total - rec.ppPrefix.layers + 1) : 1;
    let mpis = modelPassIndexes(s0);
    if (!mpis.length) mpis = [pi];
    const span = { firstE: 0, firstS: 0, busySum: 0 };
    const chunksW = [];
    for (let ci = 0; ci < mpis.length; ci++) {
      const cMod = {}, cN = {};
      const sp = scan(s0, mpis[ci], gBase, true, cMod, cN);
      if (mpis[ci] === pi) { span.firstE = sp.firstE; span.firstS = sp.firstS; span.busySum = sp.busySum; }
      const ph = (s0.passes[mpis[ci]] || {}).phase || null;
      if (Object.keys(cMod).length) {
        chunksW.push({
          k: ci + 1, phase: ph, modUs: cMod, modN: cN,
          sel: { rk: rec.ranks[0].key, kind: 'pass', passIdx: mpis[ci], chunkK: ci + 1 }
        });
      }
    }
    if (!span.firstE) return null;
    const mk = rec.summary || {};
    const mStart = mk.modelStartUs, mEnd = mk.modelEndUs;
    if (mStart == null || mEnd == null) return null;
    const map = s0.map, minStart = s0.minStart || 0;
    let mainT = 0;
    for (let ri = 1; ri < s0.rows.length; ri++) {
      const row = s0.rows[ri];
      if (!row) continue;
      const vv = viewDeps().csv.num(map.get(row, 'start'));
      if (vv === null) continue;
      const s2 = vv - minStart;
      const dd = viewDeps().csv.num(map.get(row, 'dur'));
      if (dd === null || dd <= 0) continue;
      if (s2 < mStart) pre += dd;
      else if (s2 < span.firstE) mainT += dd;
      else if (s2 < mEnd) post += dd;
    }
    gap = Math.max(0, mainT - span.busySum);
    const aux = chunksW.length <= 1;
    return {
      whole: true, layers: rec.layers,
      modUs: modUs, modN: modN, perLayer: perLayer,
      pre: aux ? pre : 0, post: aux ? post : 0, gap: aux ? gap : 0,
      specN: mk.specCount || 0,
      total: 0, chunks: chunksW.length > 1 ? chunksW : undefined
    };
  }
  if (rec.confidence === 'weak') return null;
  const stSets = [];
  for (let si = 0; si < rec.stages.length; si++) {
    const st = rec.stages[si];
    if (!st.repKey || !st.layerRange || st.layerRange[0] <= 0) continue;
    const sg = segGet(state.segs, st.repKey);
    if (!sg || sg.mode !== 'layered') continue;
    const mpis = modelPassIndexes(sg);
    if (!mpis.length) continue;
    stSets.push({ st: st, sg: sg, mpis: mpis });
  }
  let kMax = 0;
  stSets.forEach(function (sc) { if (sc.mpis.length > kMax) kMax = sc.mpis.length; });
  const chunks = [];
  for (let ck = 1; ck <= kMax; ck++) {
    const cMod = {}, cN = {};
    let sel1 = null, ph1 = null;
    stSets.forEach(function (sc) {
      if (ck > sc.mpis.length) return;
      scan(sc.sg, sc.mpis[ck - 1], sc.st.layerRange[0], true, cMod, cN);
      if (!ph1) ph1 = (sc.sg.passes[sc.mpis[ck - 1]] || {}).phase || null;
      if (!sel1) sel1 = { rk: sc.st.repKey, passIdx: sc.mpis[ck - 1], st: sc.st.pp, chunkK: ck };
    });
    if (sel1 && Object.keys(cMod).length) chunks.push({ k: ck, phase: ph1, modUs: cMod, modN: cN, sel: sel1 });
  }
  return {
    whole: false, layers: rec.layers,
    modUs: modUs, modN: modN, perLayer: perLayer,
    pre: 0, post: 0, gap: 0, specN: 0,
    total: 0, chunks: chunks
  };
}

// 选中描述（网页 ui.js resolveSel 的引擎版）
function resolveSelViz(state, sel) {
  const rec = state.rec;
  const seg = segGet(state.segs, sel && sel.rk);
  const out = { seg: seg, t0: null, t1: null, passIdx: -1, unit: null };
  if (!seg) return out;
  if (sel.kind === 'file') { out.t0 = -Infinity; out.t1 = Infinity; return out; }
  if (sel.kind === 'span' && sel.t0 != null && sel.t1 != null) {
    out.t0 = sel.t0; out.t1 = sel.t1;
    out.passIdx = sel.passIdx != null ? sel.passIdx : -1;
    return out;
  }
  const primaryIdx = rec.form === 'whole' ? (rec.primaryIdx || 0) : 0;
  if (rec.form === 'whole') {
    const prim = seg.passes[primaryIdx];
    const ws = prim ? passWindowsOf(seg, prim) : [];
    if (sel.kind === 'pre') {
      const first = prim && seg.windows[prim.winLo];
      out.t0 = 0; out.t1 = first ? first.s : 0;
      if (seg.scheme === 'qwen' && first) {
        const qIdxs = (seg.markers && seg.markers.hcPreStart) || [];
        let qIx = null;
        for (let qi = 0; qi < qIdxs.length; qi++) { if (qIdxs[qi].s <= first.s) qIx = qIdxs[qi]; else break; }
        const casts = (seg.markers && seg.markers.cast) || [];
        let cs = null;
        for (let ci = 0; ci < casts.length; ci++) { if (casts[ci].s <= first.s) cs = casts[ci]; else break; }
        const qPre = qIx || cs;
        out.t0 = qPre ? qPre.s : 0;
        out.t1 = first.s;
      } else if (seg.scheme === 'step' && first) {
        const sms = (seg.markers && seg.markers.slotMap) || [];
        let sm = null;
        for (let smi = 0; smi < sms.length; smi++) { if (sms[smi].s <= first.s) sm = sms[smi]; else break; }
        if (sm) { out.t0 = sm.s; out.t1 = first.s; }
      } else if ((seg.scheme === 'hc' || seg.scheme === 'glm') && first) {
        const idxs = (seg.markers && seg.markers.hcPreStart) || [];
        let ix = null;
        for (let xi = 0; xi < idxs.length; xi++) { if (idxs[xi].s <= first.s) ix = idxs[xi]; else break; }
        if (ix) { out.t0 = ix.s; out.t1 = first.s; }
      }
    } else if (sel.kind === 'post') {
      const lastW = ws.length ? ws[ws.length - 1] : null;
      out.t0 = lastW ? lastW.e : 0;
      out.t1 = rec.summary ? rec.summary.modelEndUs : (lastW ? lastW.e : 0);
      if (seg.scheme === 'qwen' && prim) {
        for (let ti = prim.winHi; ti >= prim.winLo; ti--) {
          const tw = seg.windows[ti];
          if (tw && tw.tail && !tw.spec) { out.t0 = tw.s; break; }
        }
      }
    }
  }
  if (sel.kind === 'pass' || sel.kind === 'layer') {
    let pi = sel.passIdx;
    if (pi == null) pi = primaryIdx;
    if (pi < 0 || pi >= seg.passes.length) return out;
    const p = seg.passes[pi];
    out.passIdx = pi;
    if (sel.kind === 'pass') { out.t0 = p.s; out.t1 = p.e; }
    else if (sel.kind === 'layer' && sel.w0 != null) {
      out.unit = { w0: seg.windows[sel.w0], w1: sel.w1 != null ? seg.windows[sel.w1] : null };
      const sp = pairSpan(out.unit);
      out.t0 = sp.s; out.t1 = sp.e;
    }
  }
  return out;
}
// 选中标签（网页 ui.js selLabel 的引擎版）
function selLabelViz(state, sel) {
  const rec = state.rec;
  if (!sel) return '—';
  const base = sel.rk && sel.rk !== rec.ranks[0].key && rec.form === 'run'
    ? '[' + cardNameOf(rankDirOf(rec, sel.rk)) + '] ' : '';
  if (sel.kind === 'file') return base + '整份文件';
  if (sel.kind === 'pre') return base + '前处理段';
  if (sel.kind === 'post') return base + '后处理段（至投机锚）';
  if (sel.kind === 'span') {
    const part = sel.spec === 'pre' ? '前处理' : sel.spec === 'post' ? '后处理' : '区间';
    return base + (sel.specStep ? ('投机步 ' + sel.specStep + ' · ') : '') + part;
  }
  const pi = sel.passIdx != null ? sel.passIdx : 0;
  let label;
  if (rec.form === 'whole') {
    const rps = rec.passes || [];
    const rp = rps[pi];
    const isSampling = rp && rp.sampling;
    if (rp && (rp.mtp || sel.spec === 'mtp' || sel.specStep)) {
      label = base + '投机步 ' + (sel.specStep || rp.specStep || '');
    } else {
      label = base + 'chunk ' + (pi + 1) + (isSampling ? ' · 采样' : '');
      if (rp && rp.phase) {
        const phW = phaseTagOf(rp.phase, phaseSeqOf(rps)[pi]);
        if (phW) label += ' · ' + phW;
      }
    }
  } else {
    const sg2 = sel.rk ? segGet(state.segs, sel.rk) : null;
    const p2 = sg2 && sg2.passes ? sg2.passes[pi] : null;
    let chLabel = 'chunk ' + (sel.chunkK || (pi + 1));
    if (p2 && p2.phase) {
      const mpis = modelPassIndexes(sg2);
      const kk = mpis.indexOf(pi);
      if (kk >= 0) {
        const phT = phaseTagOf(p2.phase, phaseSeqOf(mpis.map(function (m2) { return sg2.passes[m2]; }))[kk]);
        if (phT) chLabel = phT;
      }
    }
    label = base + ((rec.stages || []).length > 1 && sel.st != null ? 'pp' + sel.st + ' · ' : '') + chLabel;
  }
  if (sel.kind === 'pass') return label;
  if (sel.kind === 'layer') {
    if (sel.spec === 'fa') return label + ' · FA 全注意';
    if (sel.spec === 'moe') return label + ' · MoE';
    if (sel.spec === 'post') return label + ' · 后处理';
    const j = sel.layerJ != null ? sel.layerJ : ((sel.w0 != null && sel.w1 != null) ? '对' : sel.w0 + 1);
    let ltxt = label + ' · 层 ' + j;
    if (sel.phase) {
      const sgs = sel.rk ? segGet(state.segs, sel.rk) : null;
      const ww = sgs && sgs.windows ? sgs.windows[sel.w0] : null;
      ltxt += ' · ' + (ww ? (nameOfPhase(rec.model, sel.layerJ, ww) || '子窗') : '子窗');
    }
    return ltxt;
  }
  return label;
}
function cardNameOf(dir) {
  const mx = /^dp(\d+)_pp(\d+)_tp(\d+)_dcp(\d+)_ep(\d+)_rank(\d+)_/.exec(dir || '');
  return mx ? ('tp' + mx[3] + '·ep' + mx[5] + '·rank' + mx[6]) : (dir || '?');
}
function rankDirOf(rec, key) {
  const r = (rec.ranks || []).filter(function (x) { return x.key === key; })[0];
  return r ? r.dir : key;
}
function parallelAxesOf(ranks) {
  const vals = { dp: {}, tp: {}, ep: {} };
  ranks.forEach(function (r) {
    vals.dp[r.dp || 0] = true; vals.tp[r.tp || 0] = true; vals.ep[r.ep || 0] = true;
  });
  const out = [];
  ['dp', 'tp', 'ep'].forEach(function (a) { if (Object.keys(vals[a]).length > 1) out.push(a); });
  return out;
}
// 阶段/层树（网页 ui.js wholeTree / runTree 的引擎版，节点带 sel 供客户端点选）
function wholeTreeViz(rec, seg, sel) {
  const U = util();
  const rk = rec.ranks[0].key;
  const root = [];
  const model = rec.model;
  const fs = [];
  if (rec.summary && rec.summary.preUs > 0) {
    fs.push({ label: '前处理', sub: U.fmtUs(rec.summary.preUs), sel: { rk: rk, kind: 'pre' }, bw: catColor('cast') });
  }
  if (rec.summary && rec.summary.postUs > 0) {
    fs.push({ label: '后处理 / 投机锚', sub: U.fmtUs(rec.summary.postUs), sel: { rk: rk, kind: 'post' }, bw: catColor('argmax') });
  }
  if (fs.length) {
    root.push({ label: '整模型边界', children: fs.concat([
      { label: '整份文件', sub: rec.ppPrefix ? '单卡' + ppCovTxt(rec) : '', sel: { rk: rk, kind: 'file' }, bw: VIEW_PALETTE.file }
    ]) });
  } else {
    root.push({ label: '整份文件', sub: rec.ppPrefix ? '单卡' + ppCovTxt(rec) : '', sel: { rk: rk, kind: 'file' }, bw: VIEW_PALETTE.file });
  }
  if (seg.mode !== 'layered') {
    root.push({ label: '无 HcPre/HcPost 层标记', sub: '退化视图', rowCls: 't1', subWarn: true });
    return root;
  }
  const per = [];
  const phSeq = phaseSeqOf(seg.passes);
  let nPhased = 0, nPreTot = 0, nDecTot = 0;
  for (let qi = 0; qi < seg.passes.length; qi++) {
    const pq = seg.passes[qi];
    if (pq.sampling || passIsMtp(pq, seg)) continue;
    if (pq.phase) nPhased++;
    if (pq.phase === 'prefill') nPreTot++;
    if (pq.phase === 'decode') nDecTot++;
  }
  const bPre = [], bDec = [], bRest = [];
  let cPre = 0, cDec = 0;
  let lastModelNode = null;
  for (let pi = 0; pi < seg.passes.length; pi++) {
    const p = seg.passes[pi];
    const ws = passWindowsOf(seg, p);
    const units = unitsOfViz(ws);
    const rmeta = rec.passes && rec.passes[pi];
    const isPrimary = rmeta && rmeta.isPrimary;
    const grp = (!p.sampling && nPhased) ? p.phase : null;
    const phN = grp === 'prefill' ? ++cPre : (grp === 'decode' ? ++cDec : 0);
    const phTot = grp === 'prefill' ? nPreTot : (grp === 'decode' ? nDecTot : 0);
    const label = nPhased
      ? (phN ? ('Chunk ' + phN + '/' + phTot) : 'chunk ' + (pi + 1))
        + (p.sampling ? ' · 采样' : (isPrimary ? ' · 主模型' : ''))
      : 'chunk ' + (pi + 1) + (p.sampling ? ' · 采样' : (isPrimary ? ' · 主模型' : ''));
    const nMtp = mtpStepCount(seg, p);
    const sub = p.sampling ? (p.nWin + ' 采样窗 · ' + U.fmtUs(p.d)) : (units.length + ' 层 · ' + U.fmtUs(p.d));
    const pNode = {
      label: label, sub: (nMtp ? sub + ' · MTP×' + nMtp : sub),
      rowCls: nPhased ? null : 't1',
      tag: (!nPhased && !p.sampling && p.phase) ? phaseTagOf(p.phase, phSeq[pi]) : null,
      closed: !isPrimary && !(sel && sel.kind !== 'file' && sel.passIdx === pi),
      children: [],
      sel: { rk: rk, kind: 'pass', passIdx: pi }
    };
    if (passIsMtp(p, seg)) {
      if (lastModelNode) attachMtpKidsViz(lastModelNode, seg, p, pi, rk);
      else bRest.push(pNode);
      continue;
    }
    if (p.sampling) {
      for (let w = p.winLo; w <= p.winHi; w++) {
        const ww = seg.windows[w];
        const wNode = {
          label: '采样窗 ' + (w - p.winLo + 1),
          sub: U.fmtUs(ww.e - ww.s) + (ww.kind ? ' · ' + (winKindName(ww, model) || ww.kind) : ''),
          sel: { rk: rk, kind: 'layer', passIdx: pi, w0: ww.k, w1: null },
          bw: catColor('marker')
        };
        pNode.children.push(wNode);
      }
      if (!pNode.children.length) pNode.children.push({ label: '（空采样 chunk）' });
    } else {
      const lOff = ppLayerOff(rec, units.length);
      const nShow = units.length > VIEW_TREE_CAP ? VIEW_TREE_CAP : units.length;
      for (let j = 0; j < nShow; j++) {
        const u = units[j];
        const dur = unitDur(u);
        const isPair = !!u.w1;
        const g = j + 1 + lOff;
        const col = unitColors(model, g, u);
        const tagTxt = layerTagTxt(col, u, isPair, model);
        const n = {
          label: ((isPair || u.w0.role === 'single') ? '层 ' + g : '窗 ' + g),
          tag: tagTxt,
          sub: U.fmtUs(dur),
          bw: col.c1, bw2: col.c2,
          sel: { rk: rk, kind: 'layer', passIdx: pi, w0: u.w0.k, w1: u.w1 ? u.w1.k : null, layerJ: g }
        };
        if (isPair) {
          n.closed = !(sel && sel.kind === 'layer' && sel.passIdx === pi && sel.layerJ === g);
          n.children = phaseRowsOfViz(model, u, { rk: rk, passIdx: pi, layerJ: g });
        }
        pNode.children.push(n);
      }
      if (units.length > VIEW_TREE_CAP) {
        pNode.children.push({ label: '…（共 ' + units.length + ' 层，仅显示前 ' + VIEW_TREE_CAP + '）' });
      }
    }
    attachMtpKidsViz(pNode, seg, p, pi, rk);
    lastModelNode = pNode;
    if (grp === 'prefill') bPre.push(pNode);
    else if (grp === 'decode') bDec.push(pNode);
    else bRest.push(pNode);
    per.push(pNode);
  }
  if (nPhased) {
    const groups = [];
    const selPh = (sel && sel.kind !== 'file' && sel.passIdx != null && seg.passes[sel.passIdx])
      ? seg.passes[sel.passIdx].phase : null;
    if (bPre.length) groups.push({ label: 'Prefill（' + bPre.length + ' chunk · 分块预填充）', rowCls: 't1', closed: selPh === 'decode', children: bPre });
    if (bDec.length) groups.push({ label: 'Decode（' + bDec.length + ' chunk · 自回归解码）', rowCls: 't1', closed: selPh === 'prefill', children: bDec });
    if (bRest.length) groups.push({ label: '采样 / 未标注（' + bRest.length + ' chunk）', rowCls: 't1', closed: true, children: bRest });
    root.push({ label: 'chunk 序列（' + seg.passes.length + '）', rowCls: 't1', children: groups });
  } else {
    root.push({ label: 'chunk 序列（' + seg.passes.length + '）', rowCls: 't1', children: per });
  }
  return root;
}
function runTreeViz(rec, segs, sel) {
  const U = util();
  const root = [];
  root.push({
    label: '总览', children: [
      { label: '整份文件 · ' + (rec.ranks[0] ? rec.ranks[0].dir : ''), sub: rec.layers ? rec.layers + ' 层' : '', sel: { rk: rec.ranks[0].key, kind: 'file' }, bw: VIEW_PALETTE.file }
    ]
  });
  rec.stages.forEach(function (st, so) {
    const seg = segGet(segs, st.repKey);
    const rep = (rec.ranks || []).filter(function (r) { return r.key === st.repKey; })[0];
    const lo = (st.layerRange && st.layerRange[0] > 0 && rec.confidence !== 'weak') ? st.layerRange[0] : 0;
    const hi = lo ? st.layerRange[1] : 0;
    const okN = 1 + (st.altKeys || []).filter(function (a) { return a.mode !== 'error'; }).length;
    const repName = rep ? cardNameOf(rep.dir) : st.repKey;
    const noPp = (rec.stages || []).length === 1;
    const sNode = {
      label: noPp
        ? (st.nRank > 1 ? st.nRank + ' 卡并行' : repName)
        : ('pp' + st.pp + (st.nRank > 1 ? ' · ' + st.nRank + ' 卡并行' : ' · ' + repName)),
      sub: lo ? ('层 ' + lo + '-' + hi) : (st.modalLayers ? st.modalLayers + ' 层' : ''),
      title: rep ? rep.dir : null,
      closed: so > 0,
      rowCls: 't1', children: []
    };
    if (st.nRank > 1) sNode.sub = (sNode.sub ? sNode.sub + ' · ' : '') + '代表 ' + repName;
    if (okN < st.nRank) sNode.sub = (sNode.sub ? sNode.sub + ' · ' : '') + okN + '/' + st.nRank + ' 卡成功';
    if (st.commOnly) { sNode.label += '（通信卡）'; sNode.subWarn = true; }
    let cards = (rec.ranks || []).filter(function (r) { return r.pp === st.pp; });
    if (!cards.length && rep) cards = [rep];
    if (cards.length > 1) {
      const axes = parallelAxesOf(cards);
      const cg = { label: '卡（' + cards.length + '）', sub: axes.length ? axes.join('/') + ' 并行副本' : '同层副本', children: [] };
      cards.forEach(function (r) {
        const sg2 = segGet(segs, r.key);
        cg.children.push({
          label: cardNameOf(r.dir),
          tag: r.key === st.repKey ? '代表' : null,
          sub: r.err ? '解析失败' : (sg2 ? (sg2.mode === 'layered' ? '分层' : '无标记') : '—'),
          subWarn: !!r.err,
          title: r.dir,
          sel: sg2 ? { rk: r.key, kind: 'file', st: st.pp } : null
        });
      });
      sNode.children.push(cg);
    }
    if (seg && seg.mode === 'layered') {
      const mpis = modelPassIndexes(seg);
      const phSeq2 = phaseSeqOf(mpis.map(function (i2) { return seg.passes[i2]; }));
      let nPre2 = 0, nDec2 = 0;
      for (let kc = 0; kc < mpis.length; kc++) {
        const phc = seg.passes[mpis[kc]].phase;
        if (phc === 'prefill') nPre2++;
        else if (phc === 'decode') nDec2++;
      }
      const kPre = [], kDec = [], kRest = [];
      for (let k = 0; k < mpis.length; k++) {
        const pi = mpis[k];
        const p = seg.passes[pi];
        const ws = passWindowsOf(seg, p);
        const units = unitsOfViz(ws);
        const grp2 = p.phase || null;
        const kNode = {
          label: grp2 === 'prefill' ? ('Chunk ' + phSeq2[k] + '/' + nPre2)
            : grp2 === 'decode' ? ('Chunk ' + phSeq2[k] + '/' + nDec2)
            : 'chunk ' + (k + 1),
          sub: units.length + ' 层 · ' + U.fmtUs(p.d) +
            (mtpStepCount(seg, p) ? ' · MTP×' + mtpStepCount(seg, p) : '') +
            ' · Chunk ' + (k + 1) + '/' + mpis.length,
          closed: k > 0 && !(sel && sel.passIdx === pi),
          sel: { rk: st.repKey, kind: 'pass', passIdx: pi, st: st.pp, chunkK: k + 1 },
          children: []
        };
        const nShowR = units.length > VIEW_TREE_CAP ? VIEW_TREE_CAP : units.length;
        for (let j = 0; j < nShowR; j++) {
          const u = units[j];
          const g = lo ? (lo + j) : (j + 1);
          const col = unitColors(rec.model, g, u);
          const isPair = !!u.w1;
          const ln = {
            label: ((isPair || u.w0.role === 'single') ? '层 ' + g : '窗 ' + g),
            tag: layerTagTxt(col, u, isPair, rec.model),
            sub: U.fmtUs(unitDur(u)),
            bw: col.c1, bw2: col.c2,
            sel: { rk: st.repKey, kind: 'layer', passIdx: pi, w0: u.w0.k, w1: u.w1 ? u.w1.k : null, st: st.pp, chunkK: k + 1, layerJ: g }
          };
          if (isPair) {
            ln.closed = !(sel && sel.kind === 'layer' && sel.passIdx === pi && sel.layerJ === g);
            ln.children = phaseRowsOfViz(rec.model, u, { rk: st.repKey, passIdx: pi, st: st.pp, chunkK: k + 1, layerJ: g });
          }
          kNode.children.push(ln);
        }
        if (units.length > VIEW_TREE_CAP) {
          kNode.children.push({ label: '…（共 ' + units.length + ' 层，仅显示前 ' + VIEW_TREE_CAP + '）' });
        }
        attachMtpKidsViz(kNode, seg, p, pi, st.repKey);
        if (grp2 === 'prefill') kPre.push(kNode);
        else if (grp2 === 'decode') kDec.push(kNode);
        else kRest.push(kNode);
      }
      if (kPre.length || kDec.length) {
        const selPh2 = (sel && sel.kind !== 'file' && sel.passIdx != null && seg.passes[sel.passIdx])
          ? seg.passes[sel.passIdx].phase : null;
        if (kPre.length) sNode.children.push({ label: 'Prefill（' + kPre.length + ' · 分块预填充）', rowCls: 't1', closed: selPh2 === 'decode', children: kPre });
        if (kDec.length) sNode.children.push({ label: 'Decode（' + kDec.length + ' · 自回归解码）', rowCls: 't1', closed: selPh2 === 'prefill', children: kDec });
        if (kRest.length) sNode.children.push({ label: '其他 chunk（' + kRest.length + '）', rowCls: 't1', children: kRest });
      } else {
        kRest.forEach(function (kn) { sNode.children.push(kn); });
      }
    } else {
      sNode.children.push({ label: '（该卡解析无层标记）', subWarn: true });
    }
    root.push(sNode);
  });
  return root;
}
// 点选后展开祖先链（网页 ui.js openToPath）
function openToPathViz(list, target) {
  function walk(nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.sel && sameSelViz(n.sel, target)) return true;
      if (n.children && n.children.length && walk(n.children)) {
        n.closed = false;
        return true;
      }
    }
    return false;
  }
  if (target) walk(list);
}
function sameSelViz(a, b) {
  return a && b && a.kind === b.kind && a.rk === b.rk && a.passIdx === b.passIdx
    && a.w0 === b.w0 && a.w1 === b.w1 && a.t0 === b.t0 && a.t1 === b.t1
    && a.spec === b.spec && a.specStep === b.specStep && !a.phase === !b.phase && a.layerJ === b.layerJ;
}

// 默认选中：whole → 主模型 chunk；run → 首 stage 首 chunk；否则整份文件
function defaultSel(state) {
  const rec = state && state.rec;
  if (!rec) return { kind: 'file' };
  const rk0 = rec.ranks && rec.ranks[0] ? rec.ranks[0].key : null;
  if (rec.form === 'whole') {
    const seg = segGet(state.segs, rk0);
    if (seg && seg.mode === 'layered' && seg.passes && seg.passes.length) {
      const pi = rec.primaryIdx != null ? rec.primaryIdx : 0;
      return { rk: rk0, kind: 'pass', passIdx: pi, chunkK: 1 };
    }
    return { rk: rk0, kind: 'file' };
  }
  const st = rec.stages && rec.stages[0];
  if (st && st.repKey) {
    const sg = segGet(state.segs, st.repKey);
    const mpis = sg ? modelPassIndexes(sg) : [];
    if (mpis.length) return { rk: st.repKey, kind: 'pass', passIdx: mpis[0], st: st.pp, chunkK: 1 };
    return { rk: st.repKey, kind: 'file', st: st.pp };
  }
  return { rk: rk0, kind: 'file' };
}
// 客户端选中参数 → 带 sel 的 state 副本
function selState(state, params) {
  if (!state) return state;
  params = params || {};
  let sel;
  if (params.kind || params.rk) {
    sel = {};
    if (params.rk != null) sel.rk = params.rk;
    sel.kind = params.kind || 'file';
    if (params.passIdx != null) sel.passIdx = Number(params.passIdx);
    if (params.w0 != null) sel.w0 = Number(params.w0);
    if (params.w1 != null) sel.w1 = Number(params.w1);
    if (params.layerJ != null) sel.layerJ = Number(params.layerJ);
    if (params.st != null) sel.st = Number(params.st);
    if (params.chunkK != null) sel.chunkK = Number(params.chunkK);
    if (params.spec) sel.spec = params.spec;
    if (params.specStep != null) sel.specStep = Number(params.specStep);
    if (params.t0 != null) sel.t0 = Number(params.t0);
    if (params.t1 != null) sel.t1 = Number(params.t1);
    if (params.phase) sel.phase = true;
    if (sel.rk == null) {
      const rec = state.rec;
      sel.rk = rec && rec.ranks && rec.ranks[0] ? rec.ranks[0].key : null;
    }
  } else {
    sel = defaultSel(state);
  }
  return Object.assign({}, state, { sel: sel });
}

// 摘要条（网页 ui.js renderSummary 的数据）
function summary(state) {
  const U = util();
  const rec = state && state.rec;
  if (!rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  const kvs = [];
  const formTxt = rec.form === 'run'
    ? ((rec.stages || []).length > 1 ? 'PP 分卡 · ' + (rec.ranks || []).length + ' 卡'
      : (rec.ranks || []).length > 1 ? rec.ranks.length + ' 卡并行（无 PP 切分）' : '单卡')
    : '单卡整模型';
  kvs.push({ k: '形态', v: formTxt });
  kvs.push({ k: '识别', v: rec.confidence === 'exact'
    ? (rec.ppPrefix ? '已匹配（分片推断）' : '已匹配')
    : rec.confidence === 'unknown' ? '未匹配'
    : rec.confidence === 'weak' ? '弱匹配' : (rec.confidence || '') });
  if (rec.model) kvs.push({ k: '模型', v: rec.model.id });
  if (rec.layers) kvs.push({ k: '层数', v: String(rec.layers) });
  if (rec.ppPrefix) {
    kvs.push({ k: 'PP 分片', v: '单卡' + ppCovTxt(rec) + ' · 推断 PP≥' + rec.ppPrefix.stage + ' 级' + (rec.ppPrefix.tail ? ' · 末 stage' : '') });
  }
  if (rec.form === 'whole' && rec.layerRefs) {
    let nS = 0, nP = 0;
    rec.layerRefs.forEach(function (r) { if (r.kind === 'pair') nP++; else nS++; });
    if (nS && nP) kvs.push({ k: '层形态', v: nS + ' 单窗 + ' + nP + ' 对窗' });
  }
  if (rec.form === 'whole') {
    const s = rec.summary || {};
    if (s.modelStartUs != null) kvs.push({ k: '主模型', v: U.fmtUs(s.modelEndUs - s.modelStartUs) });
    if (s.preUs != null) kvs.push({ k: '前处理', v: U.fmtUs(s.preUs) });
    if (s.postUs != null) kvs.push({ k: '后处理', v: U.fmtUs(s.postUs) });
    if (s.moeForm) kvs.push({ k: 'MoE 形态', v: moeFormLabel(s.moeForm) });
    if (s.mtpN > 0) kvs.push({ k: '投机推理', v: 'MTP×' + s.mtpN + '（' + mtpModTxt(null, rec, state) + '）' });
    else if (s.specCount != null) kvs.push({ k: '投机推理', v: s.specCount + ' 次' });
    const ps = rec.passes || [];
    kvs.push({ k: '主 Chunk', v: String(ps.length ? (rec.primaryIdx + 1) : 0) + '/' + ps.length });
  } else {
    const s2 = rec.summary || {};
    kvs.push({ k: 'Stage', v: String(s2.nStage || 0) });
    kvs.push({ k: 'chunk 切分', v: (s2.chunkN || 0) + ' 段' });
    if (s2.moeForm) kvs.push({ k: 'MoE 形态', v: moeFormLabel(s2.moeForm) });
    if (rec.ranges && rec.ranges.length) {
      const rs = rec.ranges.filter(function (r) { return r[1] > 0; }).map(function (r) { return r[0] + '-' + r[1]; });
      if (rs.length) kvs.push({ k: '层区间', v: rs.join(' / ') });
    }
  }
  const warnings = (rec.warnings || []).slice(0, 8);
  let runSource = null;
  if (rec.form === 'run') {
    runSource = (rec.ranks || []).filter(function (r) { return !r.err; }).length
      + '/' + (rec.ranks || []).length + ' 卡解析成功 · 统计来源：选中卡';
  }
  return { ok: true, kvs: kvs, warnings: warnings, runSource: runSource };
}

// 模块分层耗时汇总（网页 ui.js renderModBar 的数据：chip + 比例条 + 投机注记）
function profile(state) {
  const U = util();
  const rec = state && state.rec;
  if (!rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  if (rec.layers <= 0 || rec.mode === 'degraded') return { dead: true };
  if (rec.confidence === 'weak') return { dead: true };
  const p = buildProfile(state);
  if (!p) return { dead: true };
  const list = [];
  Object.keys(p.modUs).forEach(function (key) {
    let def = null;
    for (let di = 0; di < VIEW_MOD_DEFS.length; di++) if (VIEW_MOD_DEFS[di].key === key) { def = VIEW_MOD_DEFS[di]; break; }
    if (!def) return;
    list.push({ key: key, label: modLabelOf(key, def.label, rec.model), us: p.modUs[key], n: p.modN[key] });
  });
  if (p.whole) {
    if (p.pre > 0) list.push({ key: 'pre', label: '前处理', us: p.pre, n: 0 });
    if (p.gap > 0) list.push({ key: 'gap', label: '窗间/未归属', us: p.gap, n: 0 });
    if (p.post > 0) list.push({ key: 'post', label: '后处理', us: p.post, n: 0 });
  }
  list.sort(function (a, b) { return b.us - a.us; });
  let total = 0;
  list.forEach(function (m) { total += m.us; });
  list.forEach(function (m) { m.pct = total > 0 ? +(m.us / total * 100).toFixed(1) : 0; });
  let specNote = null;
  if (p.specN) {
    const mtpN = rec.summary && rec.summary.mtpN;
    specNote = mtpN
      ? '投机推理 MTP×' + mtpN + '（' + mtpModTxt(null, rec, state) + '，未计入占比）'
      : '主 chunk 结束锚后投机推理 ×' + p.specN + '（未计入占比）';
  }
  return {
    ok: true, whole: !!p.whole, items: list, totalUs: total, total: U.fmtUs(total),
    specN: p.specN, specNote: specNote, perLayer: p.perLayer || null,
    chunks: (p.chunks || []).map(function (c) { return { k: c.k, phase: c.phase, sel: c.sel }; })
  };
}

// Prefill/Decode 方块导航（网页 ui.js phaseNavItems）
function phaseBlocks(state) {
  const rec = state && state.rec;
  if (!rec || !state.segs) return { ok: true, items: [] };
  let rk, seg, st = null;
  if (rec.form === 'whole') {
    if (!rec.ranks || !rec.ranks[0]) return { ok: true, items: [] };
    rk = rec.ranks[0].key;
    seg = segGet(state.segs, rk);
  } else {
    const stage = rec.stages && rec.stages[0];
    if (!stage || !stage.repKey) return { ok: true, items: [] };
    rk = stage.repKey;
    st = stage.pp;
    seg = segGet(state.segs, rk);
  }
  if (!seg || seg.mode !== 'layered' || !seg.passes) return { ok: true, items: [] };
  const mpis = modelPassIndexes(seg);
  if (!mpis.length) return { ok: true, items: [] };
  const seq = phaseSeqOf(mpis.map(function (i) { return seg.passes[i]; }));
  const items = [];
  for (let k = 0; k < mpis.length; k++) {
    const p = seg.passes[mpis[k]];
    const ph = p.phase === 'decode' ? 'decode' : 'prefill';
    const n = seq[k];
    const label = ph === 'decode' ? 'Decode ' + n : 'Prefill ' + n;
    const s = { rk: rk, kind: 'pass', passIdx: mpis[k] };
    if (st != null) { s.st = st; s.chunkK = k + 1; }
    items.push({ phase: ph, n: n, label: label, sel: s, d: p.d });
  }
  let nPre = 0, nDec = 0;
  items.forEach(function (it) { if (it.phase === 'decode') nDec++; else nPre++; });
  return { ok: true, nPre: nPre, nDec: nDec, items: items };
}

// 色图例（网页 ui.js renderLegend 的数据，key 供客户端取色）
function legend(state) {
  const rec = state && state.rec;
  if (!rec) return { ok: true, items: [] };
  const items = [];
  const model = rec.model;
  if (model && model._expanded) {
    const has = Object.create(null);
    for (let j = 1; j <= model._expanded.layers; j++) {
      const ty = model._expanded[j] && model._expanded[j].type;
      if (ty) has[ty] = true;
    }
    const TYPES = ['SWA', 'C4A', 'C128A', 'Dense', 'DSA', 'SFA', 'LA', 'FA', 'SA'];
    const LABELS = {
      SWA: 'SWA 注意层', C4A: 'C4A 注意层', C128A: 'C128A 注意层', Dense: 'Dense 稠密层',
      DSA: 'DSA 注意层', SFA: 'SFA 注意层', LA: 'LA 线性注意层', FA: 'FA 全注意层', SA: 'SA 稀疏注意层'
    };
    TYPES.forEach(function (ty) { if (has[ty]) items.push({ key: ty, label: LABELS[ty] }); });
  }
  items.push({ key: 'moe', label: moeLabel(model) });
  items.push({ key: 'comm', label: '通信' });
  items.push({ key: 'cast', label: 'Cast 前处理' });
  items.push({ key: 'argmax', label: 'ArgMax 投机' });
  if (rec.summary && rec.summary.mtpN) {
    items.push({ key: 'argmax', label: 'MTP 投机（' + mtpModTxt(null, rec, state) + '）' });
  }
  if (rec.ranks && state.segs) {
    for (let ri = 0; ri < rec.ranks.length; ri++) {
      const s0 = segGet(state.segs, rec.ranks[ri].key);
      if (s0 && s0.scheme === 'hc') { items.push({ key: 'marker', label: 'Hc 标记' }); break; }
    }
  }
  items.push({ key: 'other', label: '其他' });
  return { ok: true, items: items };
}

// 阶段/层树（网页 renderTree + wholeTree/runTree + openToPath）
function tree(state, params) {
  const rec = state && state.rec;
  if (!rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  const st = selState(state, params);
  const sel = st.sel;
  let nodes;
  if (rec.form === 'whole') {
    nodes = wholeTreeViz(rec, segGet(state.segs, rec.ranks[0].key), sel);
  } else {
    nodes = runTreeViz(rec, state.segs, sel);
  }
  const modelTxt = rec.model
    ? (rec.model.id + ' · ' + rec.layers + ' 层' + (rec.ppPrefix
        ? '（单卡' + (rec.ppPrefix.tail ? '末段' : '') + '分片 ' + ppCovTxt(rec) + '）' : ''))
    : '未知模型（实测 ' + rec.layers + ' 层）';
  const head = [{ label: modelTxt, sub: rec.form === 'run' ? 'run' : 'whole', rowCls: 't1' }].concat(nodes);
  if (sel) openToPathViz(head, sel);
  return { ok: true, hint: rec.form === 'run' ? '卡 → chunk → 层' : '层 / 前/后处理 / chunk', nodes: head, sel: sel };
}

// 算子条带（网页 ui.js renderBand 的数据；客户端 SVG 绘制）
function band(state, params) {
  const e = viewDeps();
  const csv = e.csv, U = e.util, SEM = e.SEM;
  const st = selState(state, params);
  const rec = st.rec;
  if (!rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  const sel = st.sel;
  const seg = segGet(st.segs, sel.rk);
  if (!seg || !seg.rows) return { error: '该卡算子明细未就绪', label: selLabelViz(st, sel) };
  const res = resolveSelViz(st, sel);
  const kerns = rowsInRangeViz(seg, res.t0, res.t1, csv);
  const label = selLabelViz(st, sel);
  let totalDur = 0;
  kerns.forEach(function (k) { totalDur += (k.dur || 0); });
  let t0 = res.t0 === -Infinity ? 0 : res.t0;
  const ks = kerns.filter(function (k) { return k.s !== null; }).sort(function (a, b) { return a.s - b.s; });
  if (!isFinite(res.t1) && ks.length) t0 = ks[0].s;
  let t1 = res.t1;
  if (ks.length) {
    if (!isFinite(t1) || res.t1 === Infinity) {
      t1 = ks[0].s;
      ks.forEach(function (k) { t1 = Math.max(t1, k.s + (k.dur || 0)); });
    }
  } else if (res.t1 === Infinity || res.t1 === -Infinity) { t1 = t0 + 1; }
  if (!(t1 > t0)) t1 = t0 + 1;
  const span = t1 - t0;
  const aggregated = ks.length > VIEW_BAND_CAP;
  const laneEnd = [];
  if (!aggregated) {
    kerns.forEach(function (k) {
      if (k.s === null) { k.lane = -1; return; }
      const end = k.s + (k.dur || 0);
      let l = 0;
      for (; l < laneEnd.length; l++) if (k.s >= laneEnd[l]) break;
      laneEnd[l] = Math.max(end, laneEnd[l] || 0);
      k.lane = l;
    });
  }
  const lanes = aggregated ? 1 : laneEnd.length;
  const model = rec.model;
  const utilKeys = [];
  (SEM.utilCols.tableCols || []).forEach(function (c) { if (c.kind && seg.map.has(c.key)) utilKeys.push(c.key); });
  const ratioKeys = utilKeys.filter(function (k) { return SEM.utilCols.kindOf(k) === 'ratio'; });
  const hasUtil = ratioKeys.length > 0;
  const rows = [];
  if (!aggregated) {
    kerns.forEach(function (k) {
      const cat = catOfName(k.nm, model);
      let ur = null;
      if (hasUtil && k.s !== null && k.i != null) {
        let best = null;
        for (let ui = 0; ui < ratioKeys.length; ui++) {
          const vv = csv.num(seg.map.get(seg.rows[k.i], ratioKeys[ui]));
          if (vv !== null && (best === null || vv > best.v)) best = { v: vv, key: ratioKeys[ui] };
        }
        if (best) ur = best;
      }
      rows.push({ i: k.i, nm: k.nm, s: k.s, dur: k.dur, dnull: k.dnull, lane: k.lane, cat: cat, ur: ur });
    });
  }
  const buckets = [];
  if (aggregated) {
    const bins = Math.max(1, Math.floor(800));
    const bks = new Array(bins);
    for (let bi = 0; bi < ks.length; bi++) {
      const bk = ks[bi];
      let bx = Math.floor(((bk.s - t0) / span) * bins);
      if (bx < 0) bx = 0;
      if (bx >= bins) bx = bins - 1;
      let slot = bks[bx];
      if (!slot) {
        slot = bks[bx] = { n: 0, dur: 0, s0: bk.s, s1: bk.s + (bk.dur || 0), cats: {} };
      }
      slot.n++;
      slot.dur += bk.dur || 0;
      if (bk.s < slot.s0) slot.s0 = bk.s;
      const be = bk.s + (bk.dur || 0);
      if (be > slot.s1) slot.s1 = be;
      const bcat = catOfName(bk.nm, model);
      slot.cats[bcat] = (slot.cats[bcat] || 0) + 1;
    }
    for (let px = 0; px < bins; px++) {
      const slot = bks[px];
      if (!slot) continue;
      let topCat = 'other', topN = 0;
      Object.keys(slot.cats).forEach(function (ck) { if (slot.cats[ck] > topN) { topN = slot.cats[ck]; topCat = ck; } });
      buckets.push({ n: slot.n, dur: slot.dur, s0: slot.s0, s1: slot.s1, cat: topCat });
    }
  }
  const mtpSegs = [];
  if (seg.windows && sel.kind !== 'span') {
    for (let wi = 0; wi < seg.windows.length; wi++) {
      const sw = seg.windows[wi];
      if (!sw.spec || !sw.specStep) continue;
      if (wi > 0) {
        const pv = seg.windows[wi - 1];
        if (pv.spec && pv.specStep === sw.specStep) continue;
      }
      let ms = sw.specPreS != null ? sw.specPreS : sw.s;
      let me = sw.e;
      for (let wj = wi; wj < seg.windows.length; wj++) {
        const sw2 = seg.windows[wj];
        if (!sw2.spec || sw2.specStep !== sw.specStep) break;
        me = Math.max(me, sw2.e);
        if (sw2.specPostE != null) me = Math.max(me, sw2.specPostE);
      }
      if (me <= t0 || ms >= t1) continue;
      mtpSegs.push({ s0: Math.max(ms, t0), s1: Math.min(me, t1), step: sw.specStep });
    }
  }
  const byCat = {};
  kerns.forEach(function (k) {
    const c = catOfName(k.nm, model);
    byCat[c] = (byCat[c] || 0) + 1;
  });
  return {
    ok: true, label: label, rk: sel.rk, aggregated: aggregated,
    t0: t0, t1: t1, span: span, rows: rows, buckets: buckets,
    totalDur: totalDur, nKernels: kerns.length, lanes: lanes,
    byCat: byCat, mtpSegs: mtpSegs, hasUtil: hasUtil, rowsReady: true
  };
}
function rowsInRangeViz(seg, t0, t1, csv) {
  const out = [];
  if (!seg || !seg.rows) return out;
  const map = seg.map, minStart = seg.minStart || 0;
  const nameK = map.has('name'), startK = map.has('start'), durK = map.has('dur');
  for (let i = 1; i < seg.rows.length; i++) {
    const row = seg.rows[i];
    if (!row) continue;
    let s = null;
    if (startK) {
      const v = csv.num(map.get(row, 'start'));
      if (v !== null) s = v - minStart;
    }
    if (t1 === Infinity || t1 === -Infinity) { /* 全收 */ }
    else if (s === null || s < t0 || s > t1) continue;
    const dur = durK ? csv.num(map.get(row, 'dur')) : null;
    const nm = nameK ? map.getTrim(row, 'name') : null;
    if (nm === null || nm === undefined) continue;
    out.push({ i: i, nm: nm, s: s, dur: dur, dnull: dur === null });
  }
  return out;
}

// 算子统计表（网页 ui.js renderTable 的数据：全量聚合 → 按选中字段对全量组排序 → 截 400；客户端只渲染/导出）
// 统计组取值（网页 ui.js tblCell 的引擎版；key：name/shapes/count/durTotal/durAvg/util 列）
function statsCellOf(grp, key) {
  switch (key) {
    case 'name': return { v: grp.name, s: true };
    case 'shapes': return { v: grp.shapes || '', s: true };
    case 'count': return { v: grp.count, s: false };
    case 'durTotal': return { v: grp.durTotal, s: false };
    case 'durAvg': return { v: grp.avg ? grp.avg.v : null, s: false };
  }
  const cell = grp.util && grp.util[key];
  return { v: cell ? cell.v : null, s: false };
}
// 全量组排序（网页 ui.js sortGroups 的引擎版：空值/缺失恒排后；数值按数值、其余按字符串；dir=1 升 / -1 降）
function statsSortGroups(gs, sort) {
  if (!sort || !sort.key) return gs;
  const k = sort.key, dir = sort.dir == null ? 1 : sort.dir;
  return gs.slice().sort(function (a, b) {
    const av = statsCellOf(a, k).v, bv = statsCellOf(b, k).v;
    const aN = av == null, bN = bv == null;
    if (aN && bN) return 0;
    if (aN) return 1;
    if (bN) return -1;
    let r;
    if (typeof av === 'number' && typeof bv === 'number') r = av - bv;
    else { const as = String(av), bs = String(bv); r = as < bs ? -1 : as > bs ? 1 : 0; }
    return r * dir;
  });
}

function stats(state, params) {
  const e = viewDeps();
  const ST = e.stats, csv = e.csv, SEM = e.SEM;
  const st = selState(state, params);
  const rec = st.rec;
  if (!rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  const sel = st.sel;
  const seg = segGet(st.segs, sel.rk);
  if (!seg || !seg.rows) return { error: '该卡算子明细未就绪' };
  const res = resolveSelViz(st, sel);
  const A = { t0: res.t0, t1: res.t1, label: selLabelViz(st, sel) };
  let B;
  if (rec.form === 'whole') {
    const segB = segGet(st.segs, rec.ranks[0].key);
    const pi = sel.passIdx != null ? sel.passIdx : (rec.primaryIdx || 0);
    const p = segB && segB.passes[pi];
    if (sel.kind === 'file') B = { t0: -Infinity, t1: Infinity, label: '整份文件' };
    else if (p) B = { t0: p.s, t1: p.e, label: (sel.kind === 'pre' || sel.kind === 'post') ? '主模型 chunk 全段' : ('chunk ' + (pi + 1) + ' 全段') };
    else B = { t0: -Infinity, t1: Infinity, label: '整份文件' };
  } else {
    if (seg.passes && seg.passes.length) {
      let lo = Infinity, hi = -Infinity;
      seg.passes.forEach(function (x) { if (x.s < lo) lo = x.s; if (x.e > hi) hi = x.e; });
      B = { t0: lo, t1: hi, label: '该卡全部 chunk' };
    } else B = { t0: -Infinity, t1: Infinity, label: '整份文件' };
  }
  const C = { t0: -Infinity, t1: Infinity, label: '整份文件' };
  const sameAB = A.t0 === B.t0 && A.t1 === B.t1;
  const scope = params.scope === 'B' ? B : (params.scope === 'C' ? C : A);
  const filter = params.filter ? String(params.filter).trim().toLowerCase() : '';
  const rows = seg.rows, map = seg.map;
  let sub = null;
  const isWhole = scope.t0 === -Infinity && scope.t1 === Infinity;
  if (!(isWhole && !filter)) {
    const canF = filter && map.has('name');
    sub = [rows[0]];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (canF) {
        let ok = String(map.get(row, 'name') || '').toLowerCase().indexOf(filter) >= 0;
        if (!ok && map.has('shapes')) ok = String(map.get(row, 'shapes') || '').toLowerCase().indexOf(filter) >= 0;
        if (!ok) continue;
      }
      let s0 = null;
      if (map.has('start')) {
        const v = csv.num(map.get(row, 'start'));
        if (v !== null) s0 = v - (seg.minStart || 0);
      }
      if (s0 !== null && s0 >= scope.t0 && s0 <= scope.t1) sub.push(row);
    }
  }
  let ag;
  try {
    ag = ST.aggregate({
      rows: sub || rows, map: map, minStart: sub ? 0 : (seg.minStart || 0),
      scope: ST.scopeAll(), sem: SEM
    });
  } catch (err) {
    return { error: '统计失败：' + ((err && err.message) || err) };
  }
  const cols = [];
  (ag.cols || []).forEach(function (c) { if (c.kind && (ag.present || []).indexOf(c.key) >= 0) cols.push(c); });
  // 与网页 renderTable 同口径：先对全量组按选中字段排序（空值恒排后），再截 400；聚合总计保持全量
  const groups = statsSortGroups(ag.groups || [], params.sort).slice(0, 400);
  return {
    ok: true,
    scopes: { A: A, B: B, C: C, sameAB: sameAB },
    scope: scope === A ? 'A' : (scope === B ? 'B' : 'C'),
    label: scope.label,
    nRows: ag.nRows,
    present: ag.present || [],
    cols: cols,
    groups: groups,
    totals: ag.totals || {},
    noUtil: !!(SEM.utilCols && (ag.present || []).length === 0)
  };
}

// 算子详情（网页 ui.js showDrawer 的数据）
function opDetail(state, params) {
  const e = viewDeps();
  const csv = e.csv, SEM = e.SEM;
  const rec = state && state.rec;
  if (!rec) return { error: '尚未挂载 Profiling 数据集' };
  const rk = params.rk != null ? params.rk : (state.sel && state.sel.rk);
  const seg = segGet(state.segs, rk);
  const i = params.i;
  if (!seg || !seg.rows || i == null || i < 0 || i >= seg.rows.length) return { error: '无明细' };
  const map = seg.map, row = seg.rows[i], headers = seg.rows[0];
  const minStart = seg.minStart || 0;
  const name = map.has('name') ? map.getTrim(row, 'name') : null;
  let start = null, dur = null;
  if (map.has('start')) { const v = csv.num(map.get(row, 'start')); if (v !== null) start = v - minStart; }
  if (map.has('dur')) { const v = csv.num(map.get(row, 'dur')); if (v !== null) dur = v; }
  const cat = name ? catOfName(name, rec.model) : 'other';
  const utilRows = [];
  (SEM.utilCols.tableCols || []).forEach(function (c) {
    if (!c.kind || !map.has(c.key)) return;
    const v = csv.num(map.get(row, c.key));
    if (v !== null) utilRows.push({ key: c.key, v: v, kind: c.kind });
  });
  const raw = [];
  for (let ci = 0; ci < headers.length; ci++) {
    if (!headers[ci]) continue;
    const val = row[ci] == null ? '' : String(row[ci]).replace(/\s+$/, '');
    if (val !== '') raw.push({ k: String(headers[ci]).trim(), v: val });
  }
  return { ok: true, name: name, start: start, dur: dur, cat: cat, rank: rk, util: utilRows, raw: raw };
}

// architecture(state) → 逐层注意力类型色块数据（架构示意图）：从已匹配模型的展开层表取每层 type。
function architecture(state) {
  if (!state || !state.rec) return { error: '尚未挂载 Profiling 数据集', phase: 'empty' };
  const U = util();
  const rec = state.rec;
  const model = rec.model;
  if (!model || !model._expanded) return { error: '未匹配到模型结构', phase: 'model' };
  const types = [];
  const layers = model._expanded.layers || 0;
  for (let L = 1; L <= layers; L++) types.push(model._expanded[L] ? model._expanded[L].type : null);
  // 每层点击目标（网页 ui.js layerTargetSel）
  const targets = [];
  for (let g = 1; g <= layers; g++) targets.push(layerTargetSelViz(state, g));
  // 每层算子繁忙（模块画像 perLayer，供 hover 提示）
  let perLayer = null;
  try {
    const p = buildProfile(state);
    if (p && p.perLayer) perLayer = p.perLayer.slice();
  } catch (e2) { /* 画像不可用则无繁忙提示 */ }
  // 结构计数 + 注记（网页 ui.js renderArch）
  const countBy = {};
  for (let g2 = 1; g2 <= layers; g2++) {
    const ty = modelLayerType(model, g2);
    countBy[ty || '?'] = (countBy[ty || '?'] || 0) + 1;
  }
  const meta = model.id + ' · ' + rec.layers + ' 层' + (rec.ppPrefix
    ? ' · 单卡 PP ' + (rec.ppPrefix.tail ? '末段' : '') + '分片（' + ppCovTxt(rec) + '）' : '');
  const parts = [];
  ['SWA', 'C4A', 'C128A', 'Dense', 'DSA', 'SFA', 'LA', 'FA', 'SA'].forEach(function (k) {
    if (countBy[k]) parts.push(k + '×' + countBy[k]);
  });
  if (!parts.length) parts.push('注意结构未知');
  let note = parts.join(' · ');
  if (countBy['Dense']) note += ' · Dense 层为整层单窗，其余每层含注意+MoE 两阶段';
  else if (model.id === 'A5-Step') note += ' · 11×(DSA×3+SFA)+DSA×3 · DSA=注意+FFN，SFA=注意+MoE';
  else if ((countBy['SFA'] || countBy['DSA']) && model.id === 'GLM5.2') note += ' · 前 3 层 DSA+FFN，其后 SFA/DSA+MoE（Indexer+SFA 周期）';
  else if (countBy['LA'] || countBy['FA']) note += isDenseModel(model) ? ' · 每层含注意+FFN 两阶段' : ' · 每层含注意+MoE 两阶段';
  else note += ' · 每层含注意力+MoE 两阶段';
  if (rec.ppPrefix) note += ' · 淡格 = 本卡未覆盖层（单卡 PP 分片，共 ' + (rec.layers - rec.ppPrefix.layers) + ' 层）';
  if (rec.summary && rec.summary.moeForm) note += ' · MoE 形态 ' + moeFormLabel(rec.summary.moeForm);
  return {
    model: model.id,
    chain: model.chain || null,
    layers,
    types,
    targets,
    perLayer: perLayer || null,
    meta,
    note,
    blockBoundaries: (model.blockBoundaries || []).slice(),
    singleTypes: (model.singleTypes || []).slice(),
    unitKinds: Array.isArray(model._unitKinds) ? model._unitKinds.slice() : null,
  };
}
function layerTargetSelViz(state, g) {
  const rec = state.rec;
  if (rec.form === 'whole') {
    const s0 = segGet(state.segs, rec.ranks[0].key);
    if (!s0 || s0.mode !== 'layered' || !s0.passes.length) return null;
    const pi = rec.primaryIdx != null ? rec.primaryIdx : 0;
    const ws = passWindowsOf(s0, s0.passes[pi]);
    const us = unitsOfViz(ws);
    const lOff = ppLayerOff(rec, us.length);
    if (g < 1 + lOff || g > us.length + lOff) return null;
    const u0 = us[g - 1 - lOff];
    return { rk: rec.ranks[0].key, kind: 'layer', passIdx: pi, w0: u0.w0.k, w1: u0.w1 ? u0.w1.k : null, layerJ: g };
  }
  for (let si = 0; si < rec.stages.length; si++) {
    const st = rec.stages[si];
    if (!st.repKey || !st.layerRange || st.layerRange[0] <= 0) continue;
    const lo = st.layerRange[0], hi = st.layerRange[1];
    if (g < lo || g > hi) continue;
    const sg = segGet(state.segs, st.repKey);
    if (!sg || sg.mode !== 'layered') return null;
    const mpi = modelPassIndexes(sg);
    if (!mpi.length) return null;
    const ws2 = passWindowsOf(sg, sg.passes[mpi[0]]);
    const us2 = unitsOfViz(ws2);
    const j = g - lo;
    if (j < 0 || j >= us2.length) return null;
    const u1 = us2[j];
    return { rk: st.repKey, kind: 'layer', passIdx: mpi[0], w0: u1.w0.k, w1: u1.w1 ? u1.w1.k : null, st: st.pp, chunkK: 1, layerJ: g };
  }
  return null;
}

// chart(result, pythonPath?) → 热算子/模块占比横向柱状图 PNG（Buffer），失败返回 null。
function chart(result, pythonPath) {
  const py = pythonPath || process.env.PAE_PYTHON || 'python';
  const script = path.join(__dirname, '..', 'tools', 'profiling_chart.py');
  try {
    const r = spawnSync(py, [script], { input: JSON.stringify(result), maxBuffer: 20 * 1024 * 1024 });
    if (r.status !== 0 || !r.stdout || r.stdout.length < 8) return null;
    return r.stdout;
  } catch (e) { return null; }
}

module.exports = {
  ensureEngine, mount, query, hostApiQuery, architecture, scanDirNode, QUERY_NAMES, HOST_API_NAMES, chart,
  summary, profile, phaseBlocks, legend, tree, band, stats, opDetail,
  defaultSel, selState, sameSelViz, VIEW_PALETTE,
};
