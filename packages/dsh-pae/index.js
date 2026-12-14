// @local/dsh-pae —— Host 插件：向 DeepSeek Harness 注册负载分析工具（复用 @pae/engine）。
// 说明：本地 link 安装时，bundle 的 index.js 留在 workspace，无法经 npm node_modules
// 解析 DSH 内部包 / file: 依赖，因此这里：
//   1) 手写 ToolDefinition（parameters 用 JSON Schema，output.schema 用宽松空 schema），
//      不 import @deepseek-ai/dsh-tools 的 defineTool；
//   2) 用相对路径加载内核（内核自包含，只依赖原 frontend 源码的相对/绝对路径）。
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

// 开发期：清除 engine 内核的 require 缓存，改内核后 remove+install 重跑 apply 即加载最新代码。
// 路径归一化（\\ → /，小写）避免 Windows 缓存键与解析路径分隔符/大小写不一致导致刷不掉旧模块。
function bustEngineCache() {
  const here = dirname(fileURLToPath(import.meta.url));
  const engineDir = resolve(here, 'engine/src');
  // Host 分析复用 frontend/host-analysis/js/analyzer.js，改导出后同样要清缓存。
  const hostAnalyzer = resolve(here, 'frontend/host-analysis/js/analyzer.js');
  const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
  const target = norm(engineDir);
  const analyzerKey = norm(hostAnalyzer);
  for (const key of Object.keys(require.cache)) {
    const k = norm(key);
    if (k === target || k.startsWith(target + '/') || k === analyzerKey) delete require.cache[key];
  }
}

// 每次 apply 强制重载内核（工具闭包捕获该变量，重装后指向新内核）。
let engine = null;

export const inject = ['tools', 'webServer'];

const num = (description) => ({ type: 'number', description });
const str = (description) => ({ type: 'string', description });

function textRender() {
  return (_args, value) => [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }];
}

// 图表脚本用 Python（可选能力：GUI 看板用 React/SVG，不依赖 Python；仅对话侧图表文件卡片兜底）。
// 可移植解析：优先 PAE_PYTHON 环境变量 → 当前用户 DSH 运行时内的 python（存在时）→ PATH 上的 python。
function resolvePython() {
  if (process.env.PAE_PYTHON) return process.env.PAE_PYTHON;
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const candidates = [
    `${home}/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe`,
    `${home}/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3`,
  ];
  for (const candidate of candidates) {
    try { if (existsSync(candidate)) return candidate; } catch (e) { /* 忽略 */ }
  }
  return 'python';
}
const PY = resolvePython();

// 图表输出目录：DSH 生产适配器只支持文本输出，图片块不会在对话里渲染，
// 因此图表 PNG 落盘到工作区，由 agent 用 present 把文件卡片交给用户。
const HERE = dirname(fileURLToPath(import.meta.url));
const CHART_DIR = resolve(HERE, 'tmp', 'charts');

function attachChart(png, name) {
  if (!png) return null;
  try {
    mkdirSync(CHART_DIR, { recursive: true });
    const filePath = join(CHART_DIR, name);
    writeFileSync(filePath, png);
    return { filePath, name, bytes: png.length };
  } catch (e) { /* 图表失败不阻断数值 */ }
  return null;
}

function chartRender() {
  return (_args, value) => {
    const blocks = [];
    if (value && value.error) blocks.push({ type: 'text', text: JSON.stringify(value) });
    else if (value) {
      const head = Object.assign({}, value);
      delete head.chart;
      blocks.push({ type: 'text', text: JSON.stringify(head) });
      if (value.chart && value.chart.filePath) {
        blocks.push({ type: 'text', text: '\n[图表已保存] ' + value.chart.filePath });
      }
    }
    return blocks;
  };
}

// 把任意引擎返回值清洗为 DSH 可接受的「无损 JSON」：
// -0→0、NaN/Infinity→null、undefined/function/symbol→null、bigint→Number、循环引用→null。
// 放在 bundle 层做兜底，避免内核旧缓存返回非 JSON 值导致工具输出校验失败。
function sanitizeJson(value, seen) {
  if (value === null || value === undefined) return null;
  const t = typeof value;
  if (t === 'boolean' || t === 'string') return value;
  if (t === 'number') {
    if (!Number.isFinite(value)) return null;
    return Object.is(value, -0) ? 0 : value;
  }
  if (t === 'bigint') return Number(value);
  if (t === 'function' || t === 'symbol') return null;
  if (t !== 'object') return null;
  if (seen === undefined) seen = new Set();
  if (seen.has(value)) return null;
  seen.add(value);
  let out;
  if (Array.isArray(value)) {
    out = new Array(value.length);
    for (let i = 0; i < value.length; i++) out[i] = sanitizeJson(value[i], seen);
  } else {
    out = {};
    for (const k of Object.keys(value)) out[k] = sanitizeJson(value[k], seen);
  }
  seen.delete(value);
  return out;
}

function memoryEstimateTool(ctx) {
  return {
    name: 'pae_memory_estimate',
    description:
      '估算昇腾 NPU 每 rank 的 KV Cache / 权重 / 并发（GiB）。' +
      '给定模型名会联网从 ModelScope 读真实权重（safetensors header）后计算；' +
      '数字只来自本工具返回，勿自行编造 GiB。',
    parameters: {
      type: 'object',
      properties: {
        model: { type: 'string', description: '模型名，如 DeepSeek-V4.1-Flash-1017 / GLM-5.2 / Qwen3-32B' },
        tp: num('张量并行度 TP'),
        dp: num('数据并行度 DP'),
        ep: num('专家并行度 EP（0=不开专家并行）'),
        num_npus: num('NPU 卡数'),
        input_len: num('输入长度（tokens）'),
        output_len: num('输出长度（tokens）'),
        quantization: str('量化：fp8 / bf16 / w4a8 / w8a8 等'),
        device_type: str('芯片：950DT / 950PR / A2 / A3'),
        max_model_len: num('最大模型长度'),
        max_num_seqs: num('最大并发请求数（每个 DP engine）'),
        max_num_batched_tokens: num('每步批处理最大 token 数'),
        num_speculative_tokens: num('投机 token 数（MTP）'),
        block_size: num('KV block 大小（tokens/block）'),
        gpu_memory_utilization: num('显存利用率 0.1–0.99'),
        chat_template: str('chat 模板：chat-thinking / chat-no-thinking / none'),
        kv_cache_memory_gb: num('手动指定每卡 KV Cache Memory（GiB），缺省按预算链推导'),
        checkpoint_weight_gb_per_npu: num('每卡 checkpoint 权重（GiB），缺省用内置结构推导'),
      },
      required: ['model'],
    },
    output: {
      schema: {},
      render: (_args, value) => {
        const blocks = [];
        if (value && value.error) {
          blocks.push({ type: 'text', text: JSON.stringify(value) });
        } else if (value) {
          const head = Object.assign({}, value);
          delete head.chart;
          blocks.push({ type: 'text', text: JSON.stringify(head) });
          if (value.chart && value.chart.filePath) {
            blocks.push({ type: 'text', text: '\n[图表已保存] ' + value.chart.filePath });
          }
        }
        return blocks;
      },
    },
    async execute(args) {
      const out = await engine.memory.estimateAuto(args || {});
      if (out && out.error) return out;
      let png = null;
      try { png = engine.memory.chart(out, PY); } catch (e) { /* 图表失败不阻断数值 */ }
      const chartVal = attachChart(png, 'memory-chart.png');
      return sanitizeJson(Object.assign({}, out, { chart: chartVal }));
    },
  };
}

function memoryCatalogTool() {
  return {
    name: 'pae_memory_catalog',
    description: '列出内置可选的模型名（用于 pae_memory_estimate 的 model 参数）。',
    parameters: { type: 'object', properties: {} },
    output: {
      schema: {},
      render: textRender(),
    },
    async execute() {
      const models = engine.memory.catalog().map((m) => ({
        name: m.name,
        family: m.family || null,
        quantization_default: m.quantization_default || null,
        note: m.note || null,
      }));
      return { count: models.length, models };
    },
  };
}

function hostAnalyzeTool(ctx) {
  return {
    name: 'pae_host_analyze',
    description:
      '解析本机 Host CPU trace（ftrace / perf script / tracing JSON / gzip / zip），' +
      '返回线程 TopN（运行 / 被抢占 / 资源受限 / 被中断 / 上下文切换 / CPU 迁移）。数字只来自本工具返回。',
    parameters: {
      type: 'object',
      properties: {
        file_path: { type: 'string', description: '本机 trace 文件绝对路径（或相对当前工作目录的路径）' },
        top_n: { type: 'number', description: '返回前 N 个线程（默认 50，上限 50）' },
      },
      required: ['file_path'],
    },
    output: { schema: {}, render: chartRender() },
    async execute(args) {
      const g = engine.group.getActive();
      const fp = args.file_path || (g && g.sources && g.sources.hostFile);
      if (!fp) return { error: '缺少 file_path，且当前组未挂载 host_file', phase: 'arg' };
      const result = await engine.host.analyze(String(fp), args.top_n);
      if (result && result.error) return result;
      const c = engine.host.context(result);
      const chartVal = attachChart(engine.host.chart(c, PY), 'host-chart.png');
      return sanitizeJson(Object.assign({}, c, { chart: chartVal }));
    },
  };
}

function schedulerSimulateTool(ctx) {
  return {
    name: 'pae_scheduler_simulate',
    description:
      'vllm-ascend 请求调度仿真：给定 aisbench 请求分布图（Plotly HTML），调节 max-num-batched-tokens / ' +
      'max-num-seqs / KV 等参数，仿真 TTFT / TPOT / E2EL / 吞吐 / 并发变化。数字只来自本工具返回。',
    parameters: {
      type: 'object',
      properties: {
        plot_path: { type: 'string', description: 'aisbench 请求分布图（Plotly HTML）路径（必需）' },
        log_path: { type: 'string', description: 'vllm / vllm-ascend 服务化启动日志路径（可选，填参数基线）' },
        log_path_p: { type: 'string', description: 'PD 分离 P 节点（Prefill）启动日志路径（可选）' },
        log_path_d: { type: 'string', description: 'PD 分离 D 节点（Decode）启动日志路径（可选）' },
        stats_path: { type: 'string', description: 'aisbench 实测结果文本路径（可选，锚定 TTFT/TPOT）' },
        mnbt: num('max-num-batched-tokens 覆盖'),
        mns: num('max-num-seqs 覆盖'),
        mml: num('max-model-len 覆盖'),
        kv_tokens: num('KV cache tokens 覆盖'),
        block_size: num('block size 覆盖'),
        chunked: { type: 'boolean', description: 'chunked prefill 开关覆盖' },
        policy: str('调度策略：fcfs / srf'),
        prefix_cache: { type: 'boolean', description: '前缀缓存开关覆盖' },
        mode: str('到达模式：closed / open / rate'),
        rate: num('到达速率（open/rate 模式）'),
        client_c: num('客户端并发（closed 模式）'),
        req_num: num('仿真请求总数（0=数据集全部）'),
        isl: num('平均输入长度假设（默认 3500）'),
        osl: num('平均输出长度假设（0=按观测推导）'),
        isl_cv: num('ISL 变异系数（工作负载假设，默认 0.2）'),
        tpot: num('TPOT 锚（秒；缺省=自动推导）'),
        fixed_ratio: num('步时固定开销占比 0.05–0.95（默认 0.5）'),
        long_th: num('long-prefill-token-threshold（0=不限）'),
        srf_th: num('SRF 短请求 ISL 阈值（policy=srf 时生效）'),
        long_max_wait_ms: num('SRF 长请求最大等待（ms，0=不限）'),
        max_pp: num('max-num-partial-prefills（昇腾平台固定 1）'),
        prefix_hit: num('前缀缓存命中比例 0–1（默认 0.8）'),
      },
      required: ['plot_path'],
    },
    output: { schema: {}, render: chartRender() },
    async execute(args) {
      const overrides = {};
      const map = {
        mnbt: 'mnbt', mns: 'mns', mml: 'mml', kv_tokens: 'kvTokens', block_size: 'blockSize',
        chunked: 'chunked', policy: 'policy', prefix_cache: 'prefixCache', mode: 'mode',
        rate: 'rate', client_c: 'clientC', req_num: 'reqNum', isl: 'isl', osl: 'osl',
        isl_cv: 'islCv', tpot: 'tpot', fixed_ratio: 'fixedRatio', long_th: 'longTh',
        srf_th: 'srfTh', long_max_wait_ms: 'longMaxWaitMs', max_pp: 'maxPP', prefix_hit: 'prefixHit',
      };
      for (const [k, v] of Object.entries(map)) {
        if (args[k] !== undefined && args[k] !== null) overrides[v] = args[k];
      }
      const g = engine.group.getActive();
      const src = (g && g.sources) || {};
      const plotPath = args.plot_path || src.schedPlot;
      const statsPath = args.stats_path || src.schedStats;
      // 按活动组 pdMode 只取对应一侧的服务化日志：混部不传 P/D，分离不传 schedLog；
      // 显式传了 log_path_p / log_path_d（或 log_path）时自动判定模式，兼容旧调用。
      let logPath = args.log_path;
      let logPathP = args.log_path_p;
      let logPathD = args.log_path_d;
      const hasExplicitP = args.log_path_p != null && args.log_path_p !== '';
      const hasExplicitD = args.log_path_d != null && args.log_path_d !== '';
      const hasExplicitLog = args.log_path != null && args.log_path !== '';
      // 模式优先级：显式 P/D（旧调用）> 显式混部日志 > 活动组 pdMode > 默认混部
      let pdMode = null;
      if (hasExplicitP || hasExplicitD) pdMode = 'disagg';
      else if (hasExplicitLog) pdMode = 'colocated';
      else pdMode = src.pdMode === 'disagg' ? 'disagg' : 'colocated';
      if (pdMode === 'disagg') {
        if (logPathP == null) logPathP = src.schedLogP;
        if (logPathD == null) logPathD = src.schedLogD;
        logPath = undefined;
      } else {
        if (logPath == null) logPath = src.schedLog;
        logPathP = undefined;
        logPathD = undefined;
      }
      const out = await engine.scheduler.simulateFromFiles({ plotPath, logPath, logPathP, logPathD, statsPath, overrides });
      if (out && out.error) return out;
      const chartVal = attachChart(engine.scheduler.chart(out, PY), 'sched-chart.png');
      return sanitizeJson(Object.assign({}, out, { chart: chartVal }));
    },
  };
}

// Profiling 会话态按「active group id + sources.profilingDir」隔离：新建/切组即失效，
// 挂载成功只写请求时对应的组源；迟到请求按请求时的组收口，不污染新组。
const PROF_CACHE_CAP = 3;
const profCacheByKey = new Map();
let lastMountEntry = null;
function profKeyOf(g, dir) {
  return (g ? g.id : '') + ':' + (dir || '');
}
function setProfCache(key, state, apis) {
  profCacheByKey.delete(key);
  const entry = { key, state, apis };
  profCacheByKey.set(key, entry);
  lastMountEntry = entry;
  if (profCacheByKey.size > PROF_CACHE_CAP) {
    const oldest = profCacheByKey.keys().next().value;
    if (oldest !== key) profCacheByKey.delete(oldest);
  }
  return entry;
}
// 当前 active group 的 Profiling 态：命中缓存直接用；组有来源时按该组源挂载；
// 组无来源（空组）返回 null 走空态；无组的会话回退最近一次显式挂载（兼容组外使用）。
async function profStateForActiveGroup() {
  const g = engine.group.getActive();
  const dir = (g && g.sources && g.sources.profilingDir) || '';
  const key = profKeyOf(g, dir);
  const hit = profCacheByKey.get(key);
  if (hit) return hit;
  if (!dir) {
    if (!g && lastMountEntry) return lastMountEntry;
    return null;
  }
  const m = await engine.profiling.mount(dir);
  if (m && m.ok) return setProfCache(key, m.state, m.apis);
  return null;
}

function profilingMountTool() {
  return {
    name: 'pae_profiling_mount',
    description:
      '挂载本机昇腾 Profiling 目录（含 ASCEND_PROFILER_OUTPUT/kernel_details.csv），本地解析后返回模型/层数/卡列表总览，原始 CSV 不出本机。',
    parameters: {
      type: 'object',
      properties: {
        dir: { type: 'string', description: '本机 Profiling 目录路径（整模型目录或 PP 分卡 run 根目录）' },
      },
      required: ['dir'],
    },
    output: { schema: {}, render: textRender() },
    async execute(args) {
      const g0 = engine.group.getActive();
      const m = await engine.profiling.mount(String(args.dir || ''));
      if (m && m.error) return m;
      setProfCache(profKeyOf(g0, m.dir), m.state, m.apis);
      let groupInfo = null;
      try {
        if (g0) {
          engine.group.setSource(g0.id, 'profilingDir', m.dir);
          groupInfo = { id: g0.id, name: g0.name };
        }
      } catch (e) { /* 无组或持久化失败不阻断挂载 */ }
      const ov = engine.profiling.query(m.state, 'get_overview', {});
      return sanitizeJson({ ok: true, dir: m.dir, form: m.form, overview: ov, cards: m.ranks, apis: m.apis, group: groupInfo });
    },
  };
}

function profilingQueryTool(ctx) {
  return {
    name: 'pae_profiling_query',
    description:
      '对当前已挂载的 Profiling 数据集执行查询：get_overview / get_phase_timings / get_module_breakdown / ' +
      'get_hot_ops / search_ops / compare_chunks / list_cards / get_comm / compare_cards / ' +
      'compare_card_chunks / get_op_instances / align_op / get_host_apis / search_host_apis / compare_host_apis。' +
      'host_api 三查询基于挂载时留存的 api_statistic.csv，按卡看 Host 侧接口耗时。数字只来自本工具返回。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '查询名，如 get_hot_ops / get_module_breakdown / compare_card_chunks / get_host_apis' },
        card: { type: 'string', description: '指定卡（可选；host_api 查询也用它的 label/rank/key）' },
        top_n: { type: 'number', description: 'topN（可选）' },
        q: { type: 'string', description: '搜索子串（search_ops / search_host_apis 用）' },
        level: { type: 'string', description: 'Host 接口 level 过滤（get_host_apis / search_host_apis / compare_host_apis 用）' },
        a: { type: 'number', description: 'chunk 编号（compare_chunks 用）' },
        b: { type: 'number', description: 'chunk 编号（compare_chunks 用）' },
        scope: { type: 'string', description: 'scope：current / file（get_hot_ops 用）' },
      },
      required: ['query'],
    },
    output: { schema: {}, render: chartRender() },
    async execute(args) {
      const pc = await profStateForActiveGroup();
      if (!pc) {
        const g = engine.group.getActive();
        const dir = g && g.sources && g.sources.profilingDir;
        return dir
          ? { error: '挂载已失效，请重新调用 pae_profiling_mount', phase: 'empty' }
          : { error: '尚未挂载 Profiling 目录，请先调用 pae_profiling_mount', phase: 'empty' };
      }
      const a = {};
      if (args.card !== undefined && args.card !== null) a.card = args.card;
      if (args.top_n !== undefined && args.top_n !== null) a.topN = args.top_n;
      if (args.q) a.q = args.q;
      if (args.level) a.level = args.level;
      if (args.a !== undefined && args.a !== null) a.a = args.a;
      if (args.b !== undefined && args.b !== null) a.b = args.b;
      if (args.scope) a.scope = args.scope;
      const out = engine.profiling.HOST_API_NAMES.indexOf(args.query) >= 0
        ? engine.profiling.hostApiQuery(pc.state, args.query, a)
        : engine.profiling.query(pc.state, args.query, a);
      if (out && out.error) return out;
      let chartVal = null;
      if (args.query === 'get_hot_ops' || args.query === 'get_module_breakdown') {
        chartVal = attachChart(engine.profiling.chart(out, PY), 'profiling-chart.png');
      }
      return sanitizeJson(Object.assign({}, out, { chart: chartVal }));
    },
  };
}

function groupListTool() {
  return {
    name: 'pae_group_list',
    description: '列出所有数据组及其挂载的源（工作台数据组）。',
    parameters: { type: 'object', properties: {} },
    output: { schema: {}, render: textRender() },
    execute: async () => sanitizeJson(engine.group.list()),
  };
}

function groupCreateTool() {
  return {
    name: 'pae_group_create',
    description: '新建数据组并设为当前组。',
    parameters: { type: 'object', properties: { name: { type: 'string', description: '数据组名' } } },
    output: { schema: {}, render: textRender() },
    execute: async (args) => sanitizeJson(engine.group.create(args.name)),
  };
}

function groupMountTool() {
  return {
    name: 'pae_group_mount',
    description:
      '把源路径挂载到当前数据组。source：profiling_dir / sched_log / sched_plot / sched_stats / host_file / ' +
      'sched_log_p / sched_log_d / pd_mode（pd_mode 的 path 取 colocated / disagg）。',
    parameters: {
      type: 'object',
      properties: {
        source: { type: 'string', description: '源类型：profiling_dir / sched_log / sched_plot / sched_stats / host_file / sched_log_p / sched_log_d / pd_mode' },
        path: { type: 'string', description: '本机文件/目录路径（pd_mode 填 colocated 或 disagg；空=移除该来源）' },
      },
      required: ['source'],
    },
    output: { schema: {}, render: textRender() },
    execute: async (args) => {
      const g = engine.group.getActive();
      if (!g) return { error: '尚无数据组，请先调用 pae_group_create', phase: 'group' };
      const keyMap = {
        profiling_dir: 'profilingDir', sched_log: 'schedLog', sched_plot: 'schedPlot',
        sched_stats: 'schedStats', host_file: 'hostFile',
        sched_log_p: 'schedLogP', sched_log_d: 'schedLogD', pd_mode: 'pdMode',
      };
      const key = keyMap[args.source];
      if (!key) return { error: '未知源类型: ' + args.source, phase: 'group' };
      return sanitizeJson(engine.group.setSource(g.id, key, args.path || null));
    },
  };
}

function groupSwitchTool() {
  return {
    name: 'pae_group_switch',
    description: '切换到指定数据组（同一时间只有一组生效）。',
    parameters: { type: 'object', properties: { id: { type: 'string', description: '数据组 id' } }, required: ['id'] },
    output: { schema: {}, render: textRender() },
    execute: async (args) => sanitizeJson(engine.group.switchGroup(String(args.id || ''))),
  };
}

function groupRemoveTool() {
  return {
    name: 'pae_group_remove',
    description: '删除指定数据组。',
    parameters: { type: 'object', properties: { id: { type: 'string', description: '数据组 id' } }, required: ['id'] },
    output: { schema: {}, render: textRender() },
    execute: async (args) => sanitizeJson(engine.group.remove(String(args.id || ''))),
  };
}

// 社区日报：把 queryPrs 的 JSON body 渲染成对话可读的日报文本，且逐字段展开（编号/标题/中英/链接/
// 日期/分类 id+中文名/合并状态/命中特性 id+title/所属模型/家族/歧义候选/性能栏相关 PR），零丢失。
const CAT_NAME = { bugfix: '修复', feature: '功能', performance: '性能', other: '其他' };
function communityDailyRender() {
  return (_args, value) => {
    const blocks = [];
    if (!value) return [{ type: 'text', text: '（无结果）' }];
    if (value.error) return [{ type: 'text', text: '社区日报查询失败：' + value.error }];
    const lines = [];
    const w = value.window || {};
    const mt = value.matched || {};
    lines.push('社区日报 PR 查询结果');
    lines.push(`快照 ${value.generatedAt || '-'}｜窗口 ${w.days || '-'} 天（${w.start || '-'} ~ ${w.end || '-'}）`);
    const matchedParts = [];
    if (mt.model) {
      matchedParts.push('模型=' + mt.model.name
        + (mt.model.id && mt.model.id !== mt.model.name ? '（' + mt.model.id + '）' : '')
        + (mt.model.family ? '·家族=' + mt.model.family : ''));
    }
    if (mt.feature) {
      matchedParts.push('特性=' + mt.feature.title
        + (mt.feature.id && mt.feature.id !== mt.feature.title ? '（' + mt.feature.id + '）' : '')
        + (mt.feature.english && mt.feature.english !== mt.feature.title ? '·' + mt.feature.english : ''));
    }
    if (mt.category) matchedParts.push('分类=' + mt.category + '（' + (CAT_NAME[mt.category] || mt.category) + '）');
    if (matchedParts.length) lines.push('匹配：' + matchedParts.join('，'));
    if (value.note) lines.push('提示：' + value.note);
    if (value.ambiguous) {
      lines.push('⚠ 匹配有歧义，候选如下：');
      for (const c of (value.candidates || [])) {
        const family = c.family ? '（家族=' + c.family + '）' : '';
        const en = c.english ? '·' + c.english : '';
        lines.push('  - ' + (c.id || '') + ' ' + (c.name || c.title || '') + family + en);
      }
    }
    const items = value.items || [];
    lines.push('共 ' + items.length + ' 条：');
    for (const it of items) {
      const tags = [];
      if (it.category) tags.push(it.category + '·' + (it.categoryName || CAT_NAME[it.category] || ''));
      else if (it.categoryName) tags.push(it.categoryName);
      tags.push(it.merged ? '已合并' : '未合并');
      if (it.features && it.features.length) tags.push('特性:' + it.features.map((f) => (f.title && f.title !== f.id ? f.id + '=' + f.title : f.id)).join('/'));
      const label = it.titleZh || it.title;
      const en = (it.titleZh && it.title && it.title !== it.titleZh) ? it.title : '';
      lines.push(`- #${it.number} ${it.day || '-'} [${tags.join(' · ')}] ${label}`);
      if (en) lines.push('    ' + en);
      if (it.url) lines.push('    ' + it.url);
      const meta = [];
      if (it.models && it.models.length) meta.push('模型：' + it.models.join('、'));
      if (it.families && it.families.length) meta.push('家族：' + it.families.join('、'));
      if (meta.length) lines.push('    ' + meta.join('　'));
    }
    if (value.relatedFeatures && value.relatedFeatures.length) {
      lines.push(`同期命中特性目录的相关 PR（${value.relatedFeatures.length} 条，分类仍按页面词条）：`);
      for (const it of value.relatedFeatures) {
        const f = (it.features || []).map((x) => (x.title && x.title !== x.id ? x.id + '=' + x.title : x.id)).join('/');
        lines.push(`- #${it.number} ${it.titleZh || it.title}（${it.category}·${it.categoryName || ''}${f ? ' · 特性:' + f : ''}）`);
      }
    }
    blocks.push({ type: 'text', text: lines.join('\n') });
    return blocks;
  };
}

function communityDailyTool() {
  return {
    name: 'pae_community_daily',
    description:
      '查询 vLLM-Ascend 社区日报快照里最近的 PR 进展，按模型 / 特性 / 分类 / 天数 / 条数过滤。' +
      '特性目录与 PR 查询共用同一份 features.js 正则（graph/图模式、fa3、量化、投机解码等）；' +
      '功能/性能/修复/其他是模型页上的分类词条（走 category）。数字与条目只来自本工具返回，勿自行编造。',
    parameters: {
      type: 'object',
      properties: {
        model: str('模型名，如 DeepSeek-V4.1 / GLM-5.2 / Qwen3（按模型名模糊匹配，歧义时返回候选）'),
        feature: str('特性名：目录 id/中文/英文（如 graph / 图模式 / 投机解码），或分类词条 修复/功能/性能/其他'),
        category: str('PR 分类：修复(bugfix) / 功能(feature) / 性能(performance) / 其他(other)'),
        days: num('最近 N 天（1–30，默认 30，按快照 today/generatedAt 推时间窗）'),
        limit: num('最多返回条数（1–20，默认 10）'),
      },
    },
    output: { schema: {}, render: communityDailyRender() },
    async execute(args) {
      args = args || {};
      let state;
      try {
        state = await engine.community.fetchSnapshot();
      } catch (e) {
        return sanitizeJson({ error: '快照不可用：' + ((e && e.message) || e), phase: 'fetch' });
      }
      let result;
      try {
        result = engine.community.queryPrs(state, {
          model: args.model,
          feature: args.feature,
          category: args.category,
          days: args.days,
          limit: args.limit,
        });
      } catch (e) {
        return sanitizeJson({ error: '特性目录解析失败：' + ((e && e.message) || e), phase: 'catalog' });
      }
      return sanitizeJson(result.body);
    },
  };
}

// 模型结构分析：把 catalog/structure/card/search 的 JSON body 渲染成对话可读文本（数字/名称只来自数据文件）。
const STRUCT_KIND = { tensor: '张量', weight: '权重', op: '算子', fusion: '融合', cache: 'KV Cache' };
function structureRender() {
  const briefInner = (s) => (s.parallel ? '⟦并⟧' : (s.name || s.id));
  const renderSteps = (steps, indent) => {
    const out = [];
    for (const s of (steps || [])) {
      const pre = '  '.repeat(indent || 0);
      if (s.parallel) {
        out.push(pre + '⟦并行分支⟧');
        (s.parallel || []).forEach((b, bi) => {
          out.push(pre + '  · 分支' + (bi + 1) + ':');
          out.push(...renderSteps(b, (indent || 0) + 2));
        });
        continue;
      }
      let t = pre + '- ' + (s.name || s.id);
      if (s.profile && s.profile.length) t += '  [' + s.profile.join(' / ') + ']';
      if (s.inner && s.inner.length) t += '  〔内部 ' + s.inner.length + ' 算子：' + s.inner.map(briefInner).join('、') + '〕';
      out.push(t);
    }
    return out;
  };
  return (_args, value) => {
    const blocks = [];
    if (!value) return [{ type: 'text', text: '（无结果）' }];
    if (value.error) return [{ type: 'text', text: '模型结构查询失败：' + value.error }];
    const lines = [];
    if (Array.isArray(value)) {
      // catalog
      lines.push('模型结构目录（' + value.length + ' 个模型族）');
      for (const m of value) {
        lines.push('· ' + m.id + ' ｜ ' + m.label + ' ｜ 版本 ' + m.versions.map((v) => v.id).join(',') + ' ｜ ' + m.layerCount + ' 层 ｜ ' + m.sections.length + ' 段');
        lines.push('    层段：' + m.sections.map((s) => s.title + '（L' + (s.from + 1) + '–L' + (s.to + 1) + '）').join(' / '));
        lines.push('    模块：' + m.modules.map((x) => x.key + '(' + x.label + ')').join('、'));
      }
      blocks.push({ type: 'text', text: lines.join('\n') });
      return blocks;
    }
    if (value.matches) {
      // card / search
      lines.push('模型结构' + (value.q !== undefined ? '检索' : '卡片') + '：' + value.label + '（' + value.id + '）版本 ' + value.version + '，' + (value.q !== undefined ? 'q=' + value.q : 'node=' + value.node) + ' → 命中 ' + value.count + ' 处');
      (value.matches || []).forEach((m, i) => {
        lines.push('[' + (i + 1) + '] ' + (STRUCT_KIND[m.kind] || m.kind) + ' ' + m.name + (m.id && m.id !== m.name ? '（' + m.id + '）' : ''));
        lines.push('    模块：' + m.module + '（' + m.moduleTitle + '）' + (m.parentFusion ? ' · 位于融合 ' + m.parentFusion + ' 内部' : ''));
        if (m.shape) lines.push('    形状：' + m.shape);
        if (m.file || m.symbol) lines.push('    代码：' + m.file + ' :: ' + m.symbol);
        if (m.profile && m.profile.length) lines.push('    Profiling：' + m.profile.join(' / '));
        if (m.detail) lines.push('    说明：' + m.detail);
        if (m.shapeTerms && m.shapeTerms.length) lines.push('    符号：' + m.shapeTerms.map((t) => t.key + '=' + t.text).join('；'));
        if (m.moduleSummary) lines.push('    模块摘要：' + m.moduleSummary);
      });
      blocks.push({ type: 'text', text: lines.join('\n') });
      return blocks;
    }
    // structure
    lines.push('模型结构：' + value.label + '（' + value.id + '）版本 ' + value.version + ' 图 ' + value.graph);
    if (value.source) lines.push('来源：' + value.source);
    if (value.sections && value.sections.length) {
      lines.push('页面层段：');
      value.sections.forEach((s, i) => {
        lines.push('  ' + (i + 1) + '. ' + s.title + '（L' + (s.from + 1) + '–L' + (s.to + 1) + '）' + (s.note ? ' · ' + s.note : ''));
      });
    }
    const head = (value.bookends && value.bookends.head) || [];
    const tail = (value.bookends && value.bookends.tail) || [];
    if (head.length || tail.length) lines.push('首尾：' + head.map((b) => b.label).join(' → ') + ' → … → ' + tail.map((b) => b.label).join(' → '));
    if (value.recipes && value.recipes.length) {
      lines.push('层配方（共 ' + value.recipes.length + ' 种）：');
      for (const r of value.recipes) {
        lines.push('【' + r.ranges.join(', ') + '】' + r.attn + ' + ' + r.mlp + (r.engram ? ' · engram' : ''));
        lines.push(...renderSteps(r.steps, 1));
      }
    }
    // bookends 首尾算子（order 里 steps 含并行/融合内部）
    const order = value.order || [];
    const bookendItems = order.filter((x) => !x.from);
    for (const b of bookendItems) {
      lines.push('『' + b.name + '』算子：');
      lines.push(...renderSteps(b.steps, 1));
    }
    blocks.push({ type: 'text', text: lines.join('\n') });
    return blocks;
  };
}

function structureTool() {
  return {
    name: 'pae_model_structure',
    description:
      '查询 vLLM-Ascend 模型结构（vllm-model-visualize 的算子路径/卡片，只读）。' +
      'query=catalog 列出 8 个模型族；query=structure 返回某模型的算子路径（页面层段 + 去重层配方 + 首尾）；' +
      'query=card 按算子名/卡片 id 查详情（形状/代码/Profiling 名/说明/形状符号）；' +
      'query=search 按子串检索算子（含融合内部）。数字与算子名只来自手写数据文件，不读 Profiling 耗时。',
    parameters: {
      type: 'object',
      properties: {
        query: str('查询：catalog / structure / card / search'),
        model: str('模型 id，如 glm5 / deepseek_v41_flash / qwen3_8（见 catalog）'),
        version: str('vllm-ascend 版本 id（0.30 / 0.30.0rc2，缺省该模型唯一版本）'),
        node: str('卡片 id 或算子名（card 用），如 npu_mla_prolog_v3 / GatherV2 / fused_experts'),
        q: str('检索子串（search 用），匹配 name/symbol/file/profile/detail'),
      },
      required: ['query'],
    },
    output: { schema: {}, render: structureRender() },
    async execute(args) {
      args = args || {};
      const s = engine.structure;
      let out;
      switch (args.query) {
        case 'catalog': out = s.catalog(); break;
        case 'structure': out = s.structure(args.model, args.version); break;
        case 'card': out = s.card(args.model, args.node, args.version); break;
        case 'search': out = s.search(args.model, args.q, args.version); break;
        default: out = { error: '未知 query: ' + args.query + '（可选 catalog / structure / card / search）', phase: 'arg' };
      }
      return sanitizeJson(out);
    },
  };
}

// ---------------------------------------------------------------------------
// HTTP 路由（V3 GUI 看板）：client 通过 fetch 调内核，与 ssh-manage 同款鉴权。
// 所有 handler 先做 ctx.connection 鉴权校验，原始文件不出本机，返回 {ok,value}/{ok:false,error}。
// ---------------------------------------------------------------------------
const MAX_BODY_BYTES = 16 * 1024 * 1024;

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) { req.resume(); return undefined; }
    chunks.push(chunk);
  }
  if (size === 0) return undefined;
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return undefined; }
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(payload));
}

function rejectUnauthenticated(peer, res) {
  // DSH 0.2.2-rc.2 起：webServer 路由默认 auth:'required'，未准入请求不会到达 handler，
  // 准入后的 Peer 通过 handler 的第三参传入。这里只做兜底防御（理论不可达）。
  if (peer === undefined || peer === null) {
    sendJson(res, 403, { ok: false, error: { code: 'untrusted', message: 'No connection service' } });
    return true;
  }
  return false;
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

const CAT_NAME_MAP = { bugfix: '修复', feature: '功能', performance: '性能', other: '其他' };

// 社区快照缓存态（供 /state 只读展示，不主动联网）。
let communityMeta = null;

function memoryCatalogValue() {
  const models = engine.memory.catalog().map((m) => ({
    name: m.name,
    family: m.family || null,
    quantization_default: m.quantization_default || null,
    note: m.note || null,
  }));
  const fam = new Map();
  for (const m of models) {
    const key = m.family || '其他';
    if (!fam.has(key)) fam.set(key, []);
    fam.get(key).push(m);
  }
  return { families: Array.from(fam, ([name, ms]) => ({ name, models: ms })), count: models.length };
}

function profilingStatus() {
  let g = null;
  try { g = engine.group.getActive(); } catch (e) { /* 无组 */ }
  const dir = (g && g.sources && g.sources.profilingDir) || '';
  let hit = profCacheByKey.get(profKeyOf(g, dir));
  if (!hit && !g && lastMountEntry) hit = lastMountEntry; // 无组会话回退最近挂载
  if (!hit) return { mounted: false };
  try {
    const st = hit.state;
    const ov = engine.profiling.query(st, 'get_overview', {});
    return {
      mounted: true,
      group: g ? { id: g.id, name: g.name } : null,
      dir: st.label || null,
      form: st.rec && st.rec.form,
      model: ov && ov.model,
      layers: ov && ov.layers,
      cards: ov && ov.cards ? ov.cards.map((c) => ({ key: c.key, label: c.label, loaded: c.loaded })) : [],
    };
  } catch (e) {
    return { mounted: false };
  }
}

async function runAction(action, params) {
  params = params || {};
  switch (action) {
    case 'memory.catalog':
      return memoryCatalogValue();
    case 'memory.variants':
      return engine.memory.variants(params.model);
    case 'memory.defaults':
      return engine.memory.defaults(params.model);
    case 'memory.devices':
      return engine.memory.deviceHbm();
    case 'memory.estimate':
      return await engine.memory.estimateAuto({
        model: params.model,
        owner: params.owner,
        repo: params.repo,
        tp: params.tp, dp: params.dp, ep: params.ep, num_npus: params.num_npus,
        input_len: params.input_len, output_len: params.output_len,
        quantization: params.quantization, device_type: params.device_type,
        max_model_len: params.max_model_len, max_num_seqs: params.max_num_seqs,
        max_num_batched_tokens: params.max_num_batched_tokens,
        num_speculative_tokens: params.num_speculative_tokens,
        block_size: params.block_size, gpu_memory_utilization: params.gpu_memory_utilization,
        chat_template: params.chat_template, kv_cache_memory_gb: params.kv_cache_memory_gb,
        spec_type: params.spec_type, spec_method: params.spec_method,
        npu_hbm_gb: params.npu_hbm_gb, kv_cache_dtype: params.kv_cache_dtype,
        enable_dsa_cp: params.enable_dsa_cp, async_scheduling: params.async_scheduling,
        aclgraph_count: params.aclgraph_count, cann_gb: params.cann_gb,
        checkpoint_weight_gb_per_npu: params.checkpoint_weight_gb_per_npu,
      });

    case 'host.analyze': {
      const g = engine.group.getActive();
      const fp = params.filePath || (g && g.sources && g.sources.hostFile);
      if (!fp) return { error: '缺少 file_path，且当前组未挂载 host_file', phase: 'arg' };
      const result = await engine.host.analyze(String(fp), params.topN);
      if (result && result.error) return result;
      const c = engine.host.context(result, { full: true });
      c.conclusion = engine.host.conclusion(result);
      return c;
    }

    // 工作台「添加 Host CPU 文件」落盘前的轻量校验：只读解析，成功才允许写来源。
    case 'host.validate': {
      const fp = String(params.filePath || '');
      if (!fp) return { error: '缺少 file_path', phase: 'arg' };
      const r = await engine.host.analyze(fp, 5);
      if (r && r.error) return r;
      const s = (r && r.summary) || {};
      return {
        ok: true,
        format: (r && r.format) || null,
        durationUs: s.durationUs != null ? s.durationUs : null,
        threadCount: s.threadCount != null ? s.threadCount : null,
        eventCount: s.parsedEvents != null ? s.parsedEvents : (s.eventCount != null ? s.eventCount : null),
      };
    }

    case 'scheduler.simulate': {
      const g = engine.group.getActive();
      const src = (g && g.sources) || {};
      // 依据活动组 pdMode 或显式指定模式，只取对应一侧的服务化日志：
      // 混部不传 P/D、分离不传 schedLog；另一模式已挂的引用保留在组内不清除。
      // 旧调用显式传 logPathP / logPathD（或 logPath）时自动判定模式。
      const hasExplicitP = params.logPathP != null && params.logPathP !== '';
      const hasExplicitD = params.logPathD != null && params.logPathD !== '';
      const hasExplicitLog = params.logPath != null && params.logPath !== '';
      // 模式优先级：显式 pdMode（分组调度模块）> 显式 P/D（旧调用自动判定）> 显式混部日志 > 活动组 pdMode > 默认混部
      let pdMode = null;
      if (params.pdMode === 'disagg' || params.pdMode === 'colocated') pdMode = params.pdMode;
      if (!pdMode) {
        if (hasExplicitP || hasExplicitD) pdMode = 'disagg';
        else if (hasExplicitLog) pdMode = 'colocated';
        else pdMode = src.pdMode === 'disagg' ? 'disagg' : 'colocated';
      }
      const disagg = pdMode === 'disagg';
      const out = await engine.scheduler.simulateFromFiles({
        plotPath: params.plotPath || src.schedPlot,
        logPath: disagg ? undefined : (params.logPath != null ? params.logPath : src.schedLog),
        logPathP: disagg ? (params.logPathP != null ? params.logPathP : src.schedLogP) : undefined,
        logPathD: disagg ? (params.logPathD != null ? params.logPathD : src.schedLogD) : undefined,
        statsPath: params.statsPath || src.schedStats,
        overrides: params.overrides || {},
      });
      return out;
    }

    // 工作台「添加数据源」落盘前的格式校验（plot / log / stats，只读不写）。
    case 'scheduler.validate':
      return engine.scheduler.validateSource(String(params.kind || ''), String(params.filePath || ''));

    case 'profiling.mount': {
      // 显式 groupId 时固定写入目标组（工作台卡片上直接挂载不切当前组）；
      // 否则回退当前活动组（对话工具旧行为不变）。
      let g0 = null;
      if (params.groupId) {
        const all = engine.group.list();
        g0 = (all && all.groups || []).find((x) => x.id === String(params.groupId)) || null;
      } else {
        g0 = engine.group.getActive();
      }
      const m = await engine.profiling.mount(String(params.dir || ''));
      if (m && m.error) return m;
      setProfCache(profKeyOf(g0, m.dir), m.state, m.apis);
      let groupInfo = null;
      try {
        if (g0) { engine.group.setSource(g0.id, 'profilingDir', m.dir); groupInfo = { id: g0.id, name: g0.name }; }
      } catch (e) { /* 无组或持久化失败不阻断挂载 */ }
      const ov = engine.profiling.query(m.state, 'get_overview', {});
      return { ok: true, dir: m.dir, form: m.form, overview: ov, cards: m.ranks, apis: m.apis, group: groupInfo };
    }

    case 'profiling.status':
      return profilingStatus();

    case 'profiling.query': {
      const pc = await profStateForActiveGroup();
      if (!pc) {
        const g = engine.group.getActive();
        const dir = g && g.sources && g.sources.profilingDir;
        return dir
          ? { error: '挂载已失效，请重新挂载 Profiling 目录', phase: 'empty' }
          : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
      }
      const a = {};
      if (params.card) a.card = params.card;
      if (params.topN != null) a.topN = params.topN;
      if (params.q) a.q = params.q;
      if (params.level) a.level = params.level;
      if (params.a != null) a.a = params.a;
      if (params.b != null) a.b = params.b;
      if (params.scope) a.scope = params.scope;
      const isHost = engine.profiling.HOST_API_NAMES.indexOf(params.query) >= 0;
      // 树/条带选中联动：未显式选卡时按当前选中作用域查询（与原查询能力兼容）
      let st = pc.state;
      if (!params.card && (params.kind || params.rk)) st = engine.profiling.selState(pc.state, params);
      return isHost
        ? engine.profiling.hostApiQuery(st, params.query, a)
        : engine.profiling.query(st, params.query, a);
    }

    case 'profiling.arch': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.architecture(pc.state) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }

    case 'profiling.summary': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.summary(pc.state) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.profile': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.profile(pc.state) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.phaseblocks': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.phaseBlocks(pc.state) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.legend': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.legend(pc.state) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.tree': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.tree(pc.state, params) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.band': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.band(pc.state, params) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.stats': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.stats(pc.state, params) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }
    case 'profiling.opdetail': {
      const pc = await profStateForActiveGroup();
      return pc ? engine.profiling.opDetail(pc.state, params) : { error: '尚未挂载 Profiling 目录', phase: 'empty' };
    }

    case 'group.list':
      return engine.group.list();
    case 'group.create':
      return engine.group.create(params.name);
    case 'group.switch':
      return engine.group.switchGroup(String(params.id || ''));
    case 'group.remove':
      return engine.group.remove(String(params.id || ''));
    case 'group.rename':
      return engine.group.rename(String(params.id || ''), params.name);
    case 'group.mount': {
      // 默认按当前活动组写；Host 成功持久化传 groupId 固定到请求启动时的组（分析中切组不绑错）
      let g = null;
      if (params.groupId) {
        const all = engine.group.list();
        g = (all && all.groups || []).find((x) => x.id === String(params.groupId)) || null;
      } else {
        g = engine.group.getActive();
      }
      if (!g) return { error: '尚无数据组，请先新建', phase: 'group' };
      const keyMap = {
        profiling_dir: 'profilingDir', sched_log: 'schedLog', sched_plot: 'schedPlot',
        sched_stats: 'schedStats', host_file: 'hostFile',
        sched_log_p: 'schedLogP', sched_log_d: 'schedLogD', pd_mode: 'pdMode',
      };
      const key = keyMap[params.source];
      if (!key) return { error: '未知源类型: ' + params.source, phase: 'group' };
      const raw = params.path == null ? '' : String(params.path);
      const val = raw === '' ? null : raw;
      if (val !== null) {
        // 只做本地存在性校验：不读取内容、不上传、不复制、不删除文件。
        if (key === 'pdMode') {
          if (val !== 'colocated' && val !== 'disagg') return { error: 'pd_mode 只能取 colocated / disagg', phase: 'arg' };
        } else if (key === 'profilingDir') {
          let st = null;
          try { st = statSync(val); } catch (e) { return { error: '目录不存在: ' + val, phase: 'io' }; }
          if (!st.isDirectory()) return { error: '不是目录: ' + val, phase: 'io' };
        } else {
          let st = null;
          try { st = statSync(val); } catch (e) { return { error: '文件不存在: ' + val, phase: 'io' }; }
          if (!st.isFile()) return { error: '不是文件: ' + val, phase: 'io' };
        }
      }
      return engine.group.setSource(g.id, key, val);
    }

    // 工作台「添加数据源」专用：先按原引擎校验格式/可解析性，成功才写组；失败不覆盖旧来源。
    // 与 group.mount 的区别：group.mount 只做来源键/存在性校验，供旧工具与内部写回保持兼容；
    // 工作台一律走本 action，避免把「存在但不是目标格式」的文件写进组。
    // 调度各源（plot / log / stats / P、D 日志）分别用原 parser 校验，日志允许先于 plot。
    case 'workbench.mount': {
      let g = null;
      if (params.groupId) {
        const all = engine.group.list();
        g = (all && all.groups || []).find((x) => x.id === String(params.groupId)) || null;
      } else {
        g = engine.group.getActive();
      }
      if (!g) return { error: '尚无数据组，请先新建', phase: 'group' };
      const keyMap = {
        profiling_dir: 'profilingDir', sched_log: 'schedLog', sched_plot: 'schedPlot',
        sched_stats: 'schedStats', host_file: 'hostFile',
        sched_log_p: 'schedLogP', sched_log_d: 'schedLogD', pd_mode: 'pdMode',
      };
      const key = keyMap[params.source];
      if (!key) return { error: '未知源类型: ' + params.source, phase: 'group' };
      const raw = params.path == null ? '' : String(params.path);
      const val = raw === '' ? null : raw;
      // 移除来源不校验格式，直接清关联（绝不删除原文件）。
      if (val === null) return engine.group.setSource(g.id, key, null);
      if (key === 'pdMode') {
        if (val !== 'colocated' && val !== 'disagg') return { error: 'pd_mode 只能取 colocated / disagg', phase: 'arg' };
        return engine.group.setSource(g.id, key, val);
      }
      if (key === 'profilingDir') {
        let st = null;
        try { st = statSync(val); } catch (e) { return { error: '目录不存在: ' + val, phase: 'io' }; }
        if (!st.isDirectory()) return { error: '不是目录: ' + val, phase: 'io' };
      } else {
        let st = null;
        try { st = statSync(val); } catch (e) { return { error: '文件不存在: ' + val, phase: 'io' }; }
        if (!st.isFile()) return { error: '不是文件: ' + val, phase: 'io' };
      }
      let validated = null;
      if (key === 'profilingDir') {
        // Profiling 走已有挂载：解析 ASCEND_PROFILER_OUTPUT 成功才算有效。
        const m = await engine.profiling.mount(val);
        if (m && m.error) return m;
        setProfCache(profKeyOf(g, m.dir), m.state, m.apis);
        validated = { ok: true, dir: m.dir, form: m.form };
      } else if (key === 'hostFile') {
        // Host 走已有分析：完整解析成功才算有效（失败保留旧来源）。
        const r = await engine.host.analyze(val, 5);
        if (r && r.error) return r;
        validated = { ok: true, format: (r && r.format) || null };
      } else {
        const kind = key === 'schedPlot' ? 'plot' : (key === 'schedStats' ? 'stats' : 'log');
        const v = engine.scheduler.validateSource(kind, val);
        if (!v || v.error) return { error: (v && v.error) || '数据源格式校验失败', phase: 'parse' };
        validated = v;
      }
      const w = engine.group.setSource(g.id, key, val);
      return w && w.error ? w : Object.assign({}, w, { validated });
    }

    // 工作台「服务化日志」整组配置：按模式校验选中侧（P/D 各自校验日志），一次原子写组。
    // 保留另一模式已挂的引用（混部保留 schedLogP/D，分离保留 schedLog），只切换 pdMode 与选中侧。
    case 'workbench.mountLog': {
      let g = null;
      if (params.groupId) {
        const all = engine.group.list();
        g = (all && all.groups || []).find((x) => x.id === String(params.groupId)) || null;
      } else {
        g = engine.group.getActive();
      }
      if (!g) return { error: '尚无数据组，请先新建', phase: 'group' };
      const mode = params.pdMode === 'disagg' ? 'disagg' : 'colocated';
      const patch = {};
      const checkFile = (p, label) => {
        let st = null;
        try { st = statSync(p); } catch (e) { return { error: label + '「' + basename(p) + '」不存在', phase: 'io' }; }
        if (!st.isFile()) return { error: label + '「' + basename(p) + '」不是文件', phase: 'io' };
        const v = engine.scheduler.validateSource('log', p);
        if (!v || v.error) return { error: label + '「' + basename(p) + '」：' + ((v && v.error) || '格式校验失败'), phase: 'parse' };
        return null;
      };
      if (mode === 'disagg') {
        const p = params.logP ? String(params.logP) : '';
        const d = params.logD ? String(params.logD) : '';
        if (!p || !d) return { error: 'PD 分离需要同时选择 P 节点和 D 节点日志', phase: 'arg' };
        // 两节点全部校验通过才写，失败不半套
        const ep = checkFile(p, 'P 节点日志');
        if (ep) return ep;
        const ed = checkFile(d, 'D 节点日志');
        if (ed) return ed;
        patch.pdMode = 'disagg';
        patch.schedLogP = p;
        patch.schedLogD = d;
      } else {
        const log = params.log ? String(params.log) : '';
        if (!log) return { error: 'PD 混部需要选择一个服务化日志', phase: 'arg' };
        const el = checkFile(log, '服务化日志');
        if (el) return el;
        patch.pdMode = 'colocated';
        patch.schedLog = log;
      }
      const w = engine.group.setSources(g.id, patch);
      return w && w.error ? w : Object.assign({}, w, { mode });
    }

    case 'community.snapshot': {
      const snap = await engine.community.fetchSnapshot(true);
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return { generatedAt: snap && snap.generatedAt, today: snap && snap.today, groupCount: (snap && snap.history && snap.history.groups || []).length };
    }
    case 'community.features':
      return engine.community.loadFeatures().map((f) => ({ id: f.id, title: f.title, english: f.english }));
    case 'community.query': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      const out = engine.community.queryPrs(snap, {
        model: params.model, feature: params.feature, category: params.category,
        days: params.days, limit: params.limit,
      });
      return out.body;
    }
    case 'community.hist': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.dailyStats(snap, params.days || 14);
    }
    case 'community.overview': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.overview(snap);
    }
    case 'community.modelDetail': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.modelDetail(snap, String(params.id || ''));
    }
    case 'community.briefs': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.briefs(snap);
    }
    case 'community.principle': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.featurePrinciple(snap, String(params.id || ''));
    }

    case 'structure.catalog':
      return engine.structure.catalog();
    case 'structure.structure':
      return engine.structure.structure(params.model, params.version);
    case 'structure.export':
      return engine.structure.exportStructure(params.model, params.version);
    case 'structure.card':
      return engine.structure.card(params.model, params.node, params.version);
    case 'structure.search':
      return engine.structure.search(params.model, params.q, params.version);
    case 'structure.graph':
      return engine.structure.graphScene(params.model, params.version, {
        section: params.section, end: params.end, open: params.open, stack: params.stack,
      });

    case 'community.issues': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.issueBoard(snap, { query: params.query });
    }
    case 'community.featureCatalog': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.featureCatalog(snap);
    }
    case 'community.status': {
      const snap = await engine.community.fetchSnapshot();
      communityMeta = { generatedAt: snap && snap.generatedAt, cachedAt: new Date().toISOString() };
      return engine.community.status(snap);
    }

    default:
      return { error: '未知 action: ' + action, phase: 'arg' };
  }
}

async function buildState() {
  let structureCatalog = null;
  try { structureCatalog = engine.structure.catalog(); } catch (e) { structureCatalog = null; }
  let memoryCatalog = null;
  try { memoryCatalog = memoryCatalogValue(); } catch (e) { memoryCatalog = null; }
  let features = null;
  try { features = engine.community.loadFeatures().map((f) => ({ id: f.id, title: f.title, english: f.english })); } catch (e) { features = null; }
  return {
    group: engine.group.list(),
    memory: memoryCatalog,
    structure: structureCatalog,
    features,
    profiling: profilingStatus(),
    communitySnapshot: communityMeta,
  };
}

export function apply(ctx) {
  bustEngineCache();
  engine = require('./engine/src/index.js');
  ctx.tools.register(memoryEstimateTool(ctx));
  ctx.tools.register(memoryCatalogTool());
  ctx.tools.register(hostAnalyzeTool(ctx));
  ctx.tools.register(schedulerSimulateTool(ctx));
  ctx.tools.register(profilingMountTool());
  ctx.tools.register(profilingQueryTool(ctx));
  ctx.tools.register(groupListTool());
  ctx.tools.register(groupCreateTool());
  ctx.tools.register(groupMountTool());
  ctx.tools.register(groupSwitchTool());
  ctx.tools.register(groupRemoveTool());
  ctx.tools.register(communityDailyTool());
  ctx.tools.register(structureTool());

  if (typeof ctx.webServer?.register !== 'function') {
    throw new Error('@local/dsh-pae requires DeepSeek Harness >=0.2.1-rc.3: ctx.webServer.register is unavailable.');
  }

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: '/pae-dashboard/state',
        handler: async (req, res, peer) => {
          if (rejectUnauthenticated(peer, res)) return;
          if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('allow', 'GET'); res.end(); return; }
          try {
            sendJson(res, 200, { ok: true, value: await buildState() });
          } catch (error) {
            sendJson(res, 200, { ok: false, error: { code: 'operation-failed', message: errorMessage(error) } });
          }
        },
      }),
    'dsh-pae: state route',
  );

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: '/pae-dashboard/action',
        handler: async (req, res, peer) => {
          if (rejectUnauthenticated(peer, res)) return;
          if (req.method !== 'POST') { res.statusCode = 405; res.setHeader('allow', 'POST'); res.end(); return; }
          const body = await readJsonBody(req);
          if (!body || typeof body !== 'object' || typeof body.action !== 'string') {
            sendJson(res, 400, { ok: false, error: { code: 'invalid-body', message: 'Expected { action, ...params }' } });
            return;
          }
          try {
            sendJson(res, 200, { ok: true, value: sanitizeJson(await runAction(body.action, body)) });
          } catch (error) {
            sendJson(res, 200, { ok: false, error: { code: 'operation-failed', message: errorMessage(error) } });
          }
        },
      }),
    'dsh-pae: action route',
  );
}
