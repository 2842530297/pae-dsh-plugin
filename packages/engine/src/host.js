// host.js —— Host CPU 线程分析封装（复用 frontend/host-analysis/js/analyzer.js）。
// 输入本机 trace 文件（ftrace / perf script / tracing JSON / gzip / zip / csv / xlsx），输出线程指标。
'use strict';

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
require('./shim');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const HOST_ROOT = path.join(PROJECT_ROOT, 'frontend', 'host-analysis');

let analyzer = null;
function ensureEngine() {
  if (analyzer) return analyzer;
  analyzer = require(path.join(HOST_ROOT, 'js', 'analyzer.js'));
  return analyzer;
}

// 把本机文件包成 analyzer.analyzeFile 认识的 file 对象（只用到 name / arrayBuffer），
// trace / gz / zip / csv / xlsx 全部走 analyzer 同一个入口，不额外导出解析函数。
function fileShim(name, u8) {
  return { name, arrayBuffer: () => Promise.resolve(u8) };
}

// analyze(filePath, topN) → 解析本机 Host trace / 已解析表文件。
async function analyze(filePath, topN) {
  const az = ensureEngine();
  topN = topN == null ? 50 : Math.max(1, Math.min(Math.trunc(Number(topN) || 50), 50));
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (e) {
    return { error: '无法读取文件: ' + filePath, phase: 'io' };
  }
  if (!stat.isFile()) return { error: '不是文件: ' + filePath, phase: 'io' };

  const name = path.basename(filePath);
  let buf;
  try {
    buf = fs.readFileSync(filePath);
  } catch (e) {
    return { error: '无法读取文件: ' + filePath, phase: 'io' };
  }
  try {
    return await az.analyzeFile(fileShim(name, new Uint8Array(buf)), { topN });
  } catch (e) {
    return { error: '解析失败: ' + ((e && e.message) || e), phase: 'parse' };
  }
}

const METRIC_KEYS = ['runningUs', 'sleepingUs', 'runnableUs', 'preemptUs', 'preemptCount', 'preemptPct', 'resourceUs', 'resourceCount', 'resourcePct', 'irqUs', 'irqCount', 'irqPct', 'switches', 'migrations'];

function scoreZero() {
  const z = {};
  for (const k of METRIC_KEYS) z[k] = 0;
  return z;
}

// context(result, opts) → 从解析结果提炼 model / GUI 可见的摘要，控制体积。
// 默认（对话 tool 用）保持原有字段/来源限额：线程 20、每线程 pid 16、来源 5、无 byCpu，
// 线程级只有 runningUs/preemptUs/preemptCount/resourceUs/irqUs/switches/migrations（不改 tool 输出）。
// opts.full = true（仅 GUI 用）扩字段：全部线程 / 全部 pid / 全部 14 项指标 / rank / tid / byCpu /
// 每 CPU 汇总 byCpuTotals，不按固定上限截断线程或 pid；来源明细按导出上限 8 保留（与 table_io.py 一致）。
function context(result, opts) {
  if (!result || result.error) return result || { error: '无结果' };
  const full = !!(opts && opts.full);
  const srcCap = full ? 8 : 5;
  const all = result.threads || [];
  const threads = full ? all : all.slice(0, 20);
  const summary = result.summary || {};
  // 汇总每个 CPU 的 runningUs（线程 pids[].byCpu[]）
  const byCpuAcc = {};
  for (const t of all) {
    for (const p of (t.pids || [])) {
      for (const [cpu, m] of Object.entries(p.byCpu || {})) {
        byCpuAcc[String(cpu)] = (byCpuAcc[String(cpu)] || 0) + (m.runningUs || 0);
      }
    }
  }
  const cpuKeys = Object.keys(byCpuAcc).map(Number).sort((a, b) => a - b);
  const byCpu = {};
  for (const c of cpuKeys) byCpu[String(c)] = byCpuAcc[String(c)];
  const out = {
    _probe: 'host-json-clean-v3',
    file: result.file || null,
    format: result.format || null,
    summary,
    byCpu,
    threads: threads.map((t) => {
      const base = {
        comm: t.comm, pid: t.pid, cpu: t.cpu,
        runningUs: t.runningUs, preemptUs: t.preemptUs, preemptCount: t.preemptCount,
        resourceUs: t.resourceUs, irqUs: t.irqUs, switches: t.switches, migrations: t.migrations,
        pidCount: t.pidCount,
      };
      if (full) {
        base.rank = t.rank;
        base.sleepingUs = t.sleepingUs;
        base.runnableUs = t.runnableUs;
        base.preemptPct = t.preemptPct;
        base.resourceCount = t.resourceCount;
        base.resourcePct = t.resourcePct;
        base.irqCount = t.irqCount;
        base.irqPct = t.irqPct;
      }
      const pids = t.pids || [];
      base.pids = (full ? pids : pids.slice(0, 16)).map((p) => {
        const row = { pid: p.pid, comm: p.comm, cpus: (p.cpus || []).slice() };
        if (full) {
          row.tid = p.tid;
          row.byCpu = p.byCpu || {};
        }
        for (const k of METRIC_KEYS) row[k] = p[k];
        row.preemptBy = (p.preemptBy || []).slice(0, srcCap);
        row.irqBy = (p.irqBy || []).slice(0, srcCap);
        return row;
      });
      if (full) {
        // 每 CPU 汇总：把线程下所有 pid 的 byCpu 桶相加（业务统计放引擎，客户端只呈现）。
        const totals = {};
        for (const p of pids) {
          for (const [cpu, m] of Object.entries(p.byCpu || {})) {
            const acc = totals[cpu] || (totals[cpu] = scoreZero());
            for (const k of METRIC_KEYS) acc[k] += Number(m[k]) || 0;
          }
        }
        for (const acc of Object.values(totals)) {
          acc.preemptPct = acc.runningUs > 0 ? 100 * acc.preemptUs / acc.runningUs : 0;
          acc.resourcePct = acc.runningUs > 0 ? 100 * acc.resourceUs / acc.runningUs : 0;
          acc.irqPct = acc.runningUs > 0 ? 100 * acc.irqUs / acc.runningUs : 0;
        }
        base.byCpuTotals = totals;
      }
      return base;
    }),
    threadCount: all.length,
  };
  // 引擎结果可能含 NaN/undefined，清洗为无损 JSON（模拟 JSON 往返：NaN/undefined → null）
  return JSON.parse(JSON.stringify(out));
}

// ---------------------------------------------------------------------------
// 规则扫描结论（对齐原网页 scanBottlenecks 的业务口径，客户端只负责渲染）
// 运行满 10 ms 且被抢占 / 资源等待 / 被中断占比 >5% 视为问题，>10% 更严重；
// 不足 10 ms 不评为瓶颈；忽略 dev0_sq_task～dev7_sq_task 的资源等待。
// ---------------------------------------------------------------------------
const MIN_RUN_US = 10000;
const VLLM_SUB_RE = /vllm|zmqbg|hccl|hccn|npu|rt_recycle|monitor|plog|hccp/i;
const VLLM_NAME_RE = /watchdogmonitor|atracemonitor|plogflush|python3|acl_thread|release_thread|caffetaskthread|adx_data_dump|traceclientrecv|report_ras/i;

function isVllmComm(comm) {
  const s = String(comm || '');
  if (!s) return false;
  if (/^dev/i.test(s)) return true;
  return VLLM_SUB_RE.test(s) || VLLM_NAME_RE.test(s);
}
function isKeyComm(comm) {
  const s = String(comm || '');
  return /vllm/i.test(s) || /acl_thread/i.test(s) || /release_thread/i.test(s) || /rt_recycle/i.test(s);
}
function ignoreResourceWait(comm) {
  return /^dev[0-7]_sq_task/i.test(String(comm || ''));
}
function isEligibleRun(p) {
  return (Number(p && p.runningUs) || 0) >= MIN_RUN_US;
}
function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}
// 与 frontend/host-analysis/js/format.js fmtDur 同口径
function fmtDur(us) {
  let n = Number(us) || 0;
  const sign = n < 0 ? '-' : '';
  n = Math.abs(n);
  if (n < 1000) return sign + (Math.round(n * 10) / 10) + ' µs';
  if (n < 1e6) return sign + (n / 1000).toFixed(n < 10000 ? 2 : 1) + ' ms';
  if (n < 1e9) return sign + (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + ' s';
  return sign + (n / 6e7).toFixed(2) + ' min';
}
function kindLabel(k) {
  if (k === 'preempt') return '被抢占';
  if (k === 'resource') return '资源等待';
  return '被中断';
}
function issueWaitUs(p, kind) {
  if (kind === 'preempt') return Number(p.preemptUs) || 0;
  if (kind === 'resource') return Number(p.resourceUs) || 0;
  return Number(p.irqUs) || 0;
}
function pidIssues(p, comm) {
  const flags = [];
  if (!isEligibleRun(p)) return flags;
  const preempt = round1(p.preemptPct);
  const resource = round1(p.resourcePct);
  const irq = round1(p.irqPct);
  if (preempt > 5) flags.push({ kind: 'preempt', pct: preempt });
  if (resource > 5 && !ignoreResourceWait(comm)) flags.push({ kind: 'resource', pct: resource });
  if (irq > 5) flags.push({ kind: 'irq', pct: irq });
  return flags;
}
function topBy(list, n) {
  return (list || []).slice().sort((a, b) => (Number(b.us) || 0) - (Number(a.us) || 0)).slice(0, n || 3);
}
function formatSources(p, flags) {
  let wantP = false;
  let wantI = false;
  for (const f of (flags || [])) {
    if (f.kind === 'preempt' && f.pct > 10) wantP = true;
    if (f.kind === 'irq' && f.pct > 10) wantI = true;
  }
  const bits = [];
  if (wantP) {
    const pb = topBy(p.preemptBy, 3);
    if (pb.length) bits.push('主要抢占线程 ' + pb.map((x) => '`' + (x.comm || '?') + '` (pid ' + x.pid + '，' + fmtDur(x.us) + '，' + (x.count || 0) + ' 次)').join('、'));
  }
  if (wantI) {
    const ib = topBy(p.irqBy, 3);
    if (ib.length) bits.push('主要中断 ' + ib.map((x) => '`' + (x.name || 'irq') + '`（' + fmtDur(x.us) + '，' + (x.count || 0) + ' 次）').join('、'));
  }
  return bits;
}
function sumPidsRaw(pids) {
  const acc = scoreZero();
  for (const p of (pids || [])) {
    for (const k of METRIC_KEYS) acc[k] += Number(p && p[k]) || 0;
  }
  acc.preemptPct = acc.runningUs > 0 ? 100 * acc.preemptUs / acc.runningUs : 0;
  acc.resourcePct = acc.runningUs > 0 ? 100 * acc.resourceUs / acc.runningUs : 0;
  acc.irqPct = acc.runningUs > 0 ? 100 * acc.irqUs / acc.runningUs : 0;
  return acc;
}
function suggestionTips(kinds) {
  const tips = [];
  if (kinds.preempt) tips.push('被抢占：把 acl_thread / release_thread / RT_RECYCLE / vllm 等关键线程绑核，尽量放到独占或低争用 CPU，减少被其它线程切走（taskset / cpuset，必要时 isolcpus）。');
  if (kinds.resource) tips.push('资源等待：检查可用内存是否充足（避免回收/换页把 D 状态拉长），并排查锁竞争、设备队列或同步等待。dev0_sq_task～dev7_sq_task 的资源等待属预期，可忽略。');
  if (kinds.irq) tips.push('被中断：把硬中断/软中断绑到固定 CPU，并让关键线程避开这些核，避免中断与业务线程抢同一核（irqaffinity + 关键线程绑到其余核）。');
  return tips;
}

// conclusion(result) → 按规则扫描关键线程，返回 Markdown 结论（数字只来自解析结果）。
function conclusion(result) {
  const all = (result && result.threads) || [];
  if (!all.length) {
    return '按规则扫描：当前没有可分析的线程。';
  }
  const key = all.filter((t) => isKeyComm(t.comm));
  let rows = key.length ? key : all.filter((t) => isVllmComm(t.comm));
  if (!rows.length) rows = all;
  rows = rows.slice(0, 20);
  const lines = [];
  const kinds = { preempt: false, resource: false, irq: false };
  for (const t of rows) {
    const tot = sumPidsRaw(t.pids || []);
    let nP = 0;
    let nP10 = 0;
    let nR = 0;
    let nR10 = 0;
    let nI = 0;
    let nI10 = 0;
    const hot = [];
    for (const raw of (t.pids || [])) {
      const p = raw || {};
      const flags = pidIssues(p, t.comm);
      if (!flags.length) continue;
      for (const f of flags) {
        kinds[f.kind] = true;
        if (f.kind === 'preempt') { nP += 1; if (f.pct > 10) nP10 += 1; }
        if (f.kind === 'resource') { nR += 1; if (f.pct > 10) nR10 += 1; }
        if (f.kind === 'irq') { nI += 1; if (f.pct > 10) nI10 += 1; }
      }
      let line = '- pid `' + p.pid + '` **' + (p.comm || t.comm) + '**：' + flags.map((f) =>
        kindLabel(f.kind) + ' **' + f.pct + '%**（运行 ' + fmtDur(p.runningUs) + '，' + kindLabel(f.kind) + ' ' + fmtDur(issueWaitUs(p, f.kind)) + '）').join('，');
      const src = formatSources(p, flags);
      if (src.length) line += '。' + src.join('；');
      hot.push(line);
    }
    if (!hot.length) continue;
    const bits = [];
    if (nP) bits.push('被抢占>5% ' + nP + ' pid' + (nP10 ? '（>10% ' + nP10 + '）' : ''));
    if (nR) bits.push('资源等待>5% ' + nR + ' pid' + (nR10 ? '（>10% ' + nR10 + '）' : ''));
    if (nI) bits.push('被中断>5% ' + nI + ' pid' + (nI10 ? '（>10% ' + nI10 + '）' : ''));
    lines.push('### ' + t.comm + '\n合计 ' + (t.pidCount || (t.pids || []).length) + ' pid，运行 **' + fmtDur(tot.runningUs) + '**' + (bits.length ? '；' + bits.join('，') : '') + '\n' + hot.slice(0, 8).join('\n'));
  }
  const tips = suggestionTips(kinds);
  const extra = tips.length ? '\n\n## 优化建议\n' + tips.map((s) => '- ' + s).join('\n') : '';
  if (!lines.length) {
    return '按规则扫描：关键线程（`acl_thread` / `release_thread` / `RT_RECYCLE` / 含 vllm）中，**没有**运行满 10 ms 且被抢占 / 资源等待 / 被中断占比大于 5% 的 pid。' +
      '运行不足 10 ms 的 pid 不作为瓶颈（占比会因分母过小失真）。已忽略 `dev0_sq_task`～`dev7_sq_task` 的资源等待。';
  }
  return '## 按规则扫描关键线程\n\n运行满 **10 ms** 且占比 >5% 视为问题，>10% 更严重；不足 10 ms 不评为瓶颈。已忽略 `dev0_sq_task`～`dev7_sq_task` 资源等待。\n\n' +
    lines.slice(0, 12).join('\n\n') + extra;
}

// chart(result, pythonPath?) → 线程 TopN 柱状图 PNG（Buffer），失败返回 null。
function chart(result, pythonPath) {
  const py = pythonPath || process.env.PAE_PYTHON || 'python';
  const script = path.join(__dirname, '..', 'tools', 'host_chart.py');
  try {
    const r = spawnSync(py, [script], { input: JSON.stringify(result), maxBuffer: 20 * 1024 * 1024 });
    if (r.status !== 0 || !r.stdout || r.stdout.length < 8) return null;
    return r.stdout;
  } catch (e) { return null; }
}

module.exports = { ensureEngine, analyze, context, conclusion, chart };
