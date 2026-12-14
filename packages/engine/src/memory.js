// memory.js —— 显存 / KV Cache 计算封装。
// 复用 frontend/kv-calculator 的纯计算引擎（Node 双挂载），不触碰浏览器 UI 层(app.js)。
'use strict';

const path = require('path');
require('./shim');

// 本文件位于 <repo>/.dsh-migration/packages/engine/src/ 下，上溯 4 级到仓库根。
const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const KV_ROOT = path.join(PROJECT_ROOT, 'frontend', 'kv-calculator');
const QUERY_KV = path.join(PROJECT_ROOT, 'frontend', 'query', 'kv_calculator.js');

// 与 test/kv-calculator/pa_memory_api.mjs 相同的加载顺序（保证 KVC 子模块依赖齐全）。
const ENGINE_FILES = [
  'js/engine/util.js',
  'js/engine/data.js',
  'js/engine/common.js',
  'js/engine/device.js',
  'js/engine/profile.js',
  'js/engine/layout.js',
  'js/engine/pool_solver.js',
  'js/engine/layout_v4.js',
  'js/engine/layout_v41.js',
  'js/engine/layout_glm.js',
  'js/engine/kv_index.js',
  'js/engine/analysis.js',
  'js/engine/pp.js',
  'js/engine/evaluate.js',
  'js/mem_model.js',
  'js/models.js',
  'js/visualizer_catalog.js',
  'js/repo_meta.js',
  'js/checkpoint.js',
  'js/format.js',
  'js/catalog.js',
  'js/views/kpi.js',
  'js/views/kv_memory.js',
  'js/views/structure.js',
  'js/views/host_memory.js',
];

let state = null;

function ensureEngine() {
  if (state) return state;
  for (const rel of ENGINE_FILES) require(path.join(KV_ROOT, rel));
  const { slim } = require(QUERY_KV);
  const KVC = globalThis.KVC;
  KVC.catalog.installOfficialVariants();
  KVC.catalog.patchGeneratedModels();
  state = { KVC, slim };
  return state;
}

// catalog() → 内置模型清单 [{ name, model_config, ... }]
function catalog() {
  const { KVC } = ensureEngine();
  return KVC.catalog.visibleFamilies()
    .flatMap((f) => f.models)
    .map((m) => ({ ...m }));
}

// modelConfig(name) → 指定模型的 model_config（engine 层输入需要）
function modelConfig(name) {
  const model = catalog().find((m) => m.name === name);
  return model ? model.model_config : null;
}

// variants(name) → 权重仓库级联第三级（owner/repo/量化/权重字节），供 GUI 下拉与估算指定仓库。
function variants(name) {
  const { KVC } = ensureEngine();
  const model = catalog().find((m) => m.name === name);
  if (!model) return [];
  const vs = KVC.catalog.variantOptions(model);
  const defV = KVC.catalog.pickDefaultVariant(model, vs) || vs.find((x) => x.repo) || null;
  const defKey = defV ? (defV.owner + '/' + defV.repo) : null;
  return vs.map((v) => ({
    owner: v.owner || '',
    repo: v.repo || '',
    kind: v.kind || null,
    quant: v.quant || null,
    weightBytes: v.weightBytes || null,
    label: (v.owner || '') + '/' + (v.repo || ''),
    isDefault: !!(defKey && defKey === (v.owner + '/' + v.repo)),
  }));
}

// deviceHbm() → 芯片 → 标称显存/每卡 die 表（对齐网页 DEVICE_HBM_GB + diesPerCard），供 GUI 切换芯片时联动。
function deviceHbm() {
  const { KVC } = ensureEngine();
  const table = (KVC.common && KVC.common.DEVICE_HBM_GB) || {};
  const order = ['A2', 'A3', '950PR', '950DT'];
  return Object.keys(table).map((device) => {
    let dies = 1;
    try { dies = KVC.device.diesPerCard(device) || 1; } catch (e) { dies = 1; }
    return { device, hbm: table[device], dies };
  }).sort((a, b) => (order.indexOf(a.device) - order.indexOf(b.device)));
}

// defaults(name) → 该模型在网页版表单里的默认值（芯片/并行/服务/负载/量化/运行时），供 GUI 预填。
// 与 buildInput 的回退链一致；DP/EP 缺失时按网页 fillFormFromModel 规则反推：
//   DP = 卡数 × 每卡 die ÷ TP（取整、≥1）；EP = TP × DP（≥1）。
// 芯片显存取设备表标称值；KV 精度 auto；spec 方式按模型能力归到 none/mtp；DSA CP 默认开；
// async 三态；aclgraph/cann 用网页固定默认 5/1；chat 默认 chat+thinking。
function defaults(name) {
  const { KVC } = ensureEngine();
  const model = catalog().find((m) => m.name === name);
  if (!model) return { error: '模型不在内置库: ' + name, phase: 'model' };
  const d = model.defaults || {};
  const s = d.serving || {};
  const deviceType = d.device_type || '950DT';
  const cards = Math.trunc(Number(d.num_npus) || 0);
  const tp = Math.trunc(Number(s.tp) || 1);
  let dies = 1;
  try { dies = KVC.device.diesPerCard(deviceType) || 1; } catch (e) { dies = 1; }
  const dp = (s.dp !== undefined && s.dp !== null)
    ? Math.trunc(Number(s.dp))
    : (cards > 0 ? Math.max(1, Math.trunc(cards * dies / tp)) : undefined);
  const ep = (s.ep !== undefined && s.ep !== null)
    ? Math.trunc(Number(s.ep))
    : (cards > 0 ? Math.max(1, (dp || 1) * tp) : undefined);
  const specTokens = Math.trunc(Number(s.num_speculative_tokens) || 0);
  const specType = (model.spec_method || specTokens > 0) ? 'mtp' : 'none';
  let hbm = null;
  try {
    const key = KVC.device.deviceHbmKey(deviceType);
    const table = (KVC.common && KVC.common.DEVICE_HBM_GB) || {};
    if (key && Object.prototype.hasOwnProperty.call(table, key)) hbm = table[key];
  } catch (e) { hbm = null; }
  // async scheduling 三态默认恒为「默认(0)」：模型自带的 serving.async_scheduling 由引擎保留作回退
  const asyncTri = 0;
  // max_model_len：网页 fillFormFromModel 固定取 config.json 的 max_position_embeddings（含嵌套），
  // 不取模型 defaults.serving.max_model_len（网页 L440：`modelMaxPositionEmbeddings(m.model_config)`）。
  let maxModelLen = s.max_model_len;
  try {
    const cfgRaw = model.model_config || {};
    let inner = KVC.profile.unwrapModelConfig ? KVC.profile.unwrapModelConfig(cfgRaw) : cfgRaw;
    if (inner && typeof inner === 'object') {
      for (const nest of ['text_config', 'llm_config', 'language_config']) {
        if (inner[nest] && typeof inner[nest] === 'object') { inner = inner[nest]; break; }
      }
    }
    const v = Number(inner && inner.max_position_embeddings);
    if (Number.isFinite(v) && v > 0) maxModelLen = Math.trunc(v);
  } catch (e) { /* 取不到则用模型 serving 默认 */ }
  // gpu_memory_utilization：网页固定 0.9（app.js L433 注释「不取模型参考部署值」）
  const gpuUtil = 0.9;
  return {
    model: name,
    device_type: deviceType,
    num_npus: d.num_npus,
    npu_hbm_gb: hbm,
    input_len: d.input_len,
    output_len: d.output_len,
    quantization_default: model.quantization_default || null,
    spec_method: model.spec_method || null,
    spec_type: specType,
    kv_cache_dtype: 'auto',
    enable_dsa_cp: d.enable_dsa_cp === false ? false : true,
    async_scheduling: asyncTri,
    aclgraph_count: 5,
    cann_gb: 1,
    chat_mode: 'chat',
    thinking_mode: 'on',
    serving: {
      tp,
      dp,
      ep,
      max_model_len: maxModelLen,
      max_num_seqs: s.max_num_seqs,
      max_num_batched_tokens: s.max_num_batched_tokens,
      num_speculative_tokens: s.num_speculative_tokens,
      block_size: s.block_size,
      gpu_memory_utilization: gpuUtil,
    },
  };
}

// estimate(input) → slim 结果。input 需含完整字段（model/model_config/serving/checkpoint_weight_gb_per_npu 等）。
function estimate(input) {
  const { KVC, slim } = ensureEngine();
  const deep = JSON.parse(JSON.stringify(input));
  const result = KVC.evaluate.evaluateFromConfig(deep, {});
  return slim(result, deep, null);
}

// buildInput(params) → 从「模型名 + 少量参数」离线补全为 engine 层完整 input。
// params: { model, tp?, dp?, ep?, pp?, num_npus?, input_len?, output_len?, quantization?,
//           device_type?, max_model_len?, max_num_seqs?, max_num_batched_tokens?,
//           num_speculative_tokens?, block_size?, gpu_memory_utilization?, chat_template?,
//           spec_type?, spec_method?, expert_dtype?, kv_cache_memory_gb?,
//           npu_hbm_gb?, kv_cache_dtype?, enable_dsa_cp?, async_scheduling?,
//           aclgraph_count?, cann_gb?, checkpoint_weight_gb_per_npu? }
// 返回完整 input，或 { error, phase }（模型不在内置库等）。
function buildInput(params) {
  const { KVC } = ensureEngine();
  params = params || {};
  const modelName = params.model;
  if (!modelName) return { error: '缺少 model 参数', phase: 'model' };

  const models = KVC.catalog.visibleFamilies().flatMap((f) => f.models);
  const model = models.find((m) => m.name === modelName);
  if (!model) return { error: '模型不在内置库: ' + modelName, phase: 'model' };

  const d = model.defaults || {};
  const serving = Object.assign({}, d.serving || {});
  const intOf = (v) => (v === '' || v == null) ? undefined : Math.trunc(Number(v));

  if (params.tp) serving.tp = Math.trunc(Number(params.tp));
  if (params.dp) serving.dp = Math.trunc(Number(params.dp));
  if (params.pp || params.pipeline_parallel_size) {
    serving.pipeline_parallel_size = Math.trunc(Number(params.pp || params.pipeline_parallel_size));
  }
  if (params.ep !== undefined && params.ep !== null && params.ep !== '') {
    const ep = Math.trunc(Number(params.ep));
    if (ep === 0) { serving.enable_expert_parallel = false; serving.ep = serving.tp || 1; }
    else { serving.enable_expert_parallel = true; serving.ep = ep; }
  }
  if (intOf(params.max_model_len) != null) serving.max_model_len = intOf(params.max_model_len);
  if (intOf(params.max_num_seqs) != null) serving.max_num_seqs = intOf(params.max_num_seqs);
  if (intOf(params.max_num_batched_tokens) != null) serving.max_num_batched_tokens = intOf(params.max_num_batched_tokens);
  if (intOf(params.block_size) != null) serving.block_size = intOf(params.block_size);
  if (params.gpu_memory_utilization !== undefined && params.gpu_memory_utilization !== null && params.gpu_memory_utilization !== '') {
    serving.gpu_memory_utilization = Number(params.gpu_memory_utilization);
  }
  // async_scheduling 三态：1=强制开，2=强制关；0/未传=保留模型自带的 serving.async_scheduling 回退
  if (params.async_scheduling === 1) serving.async_scheduling = true;
  else if (params.async_scheduling === 2) serving.async_scheduling = false;

  // spec 方式：none=不开（0 token + 无 spec_method）；mtp/dspark=按 token 数 + 模型能力
  const hasSpecType = params.spec_type !== undefined && params.spec_type !== null && params.spec_type !== '';
  if (hasSpecType) {
    if (params.spec_type === 'none') serving.num_speculative_tokens = 0;
    else if (intOf(params.num_speculative_tokens) != null) serving.num_speculative_tokens = intOf(params.num_speculative_tokens);
  } else if (intOf(params.num_speculative_tokens) != null) {
    serving.num_speculative_tokens = intOf(params.num_speculative_tokens);
  }
  let specMethod;
  if (!hasSpecType) specMethod = params.spec_method || model.spec_method || null;
  else if (params.spec_type === 'none') specMethod = null;
  else if (params.spec_type === 'dspark' || model.spec_method === 'dspark') specMethod = 'dspark';
  else specMethod = 'mtp';

  const vs = KVC.catalog.variantOptions(model);
  const defV = KVC.catalog.pickDefaultVariant(model, vs);
  const weightFullGb = (defV && defV.weightBytes) ? defV.weightBytes / 1073741824 : null;

  // 并行：num_npus 缺省按 DP×TP÷每卡 die 推导（网页口径），显式值优先
  const deviceType = params.device_type || d.device_type || '950DT';
  let dies = 1;
  try { dies = KVC.device.diesPerCard(deviceType) || 1; } catch (e) { dies = 1; }
  const tpNow = Math.trunc(Number(serving.tp) || 1);
  const dpNow = Math.trunc(Number(serving.dp) || 1);
  const derivedNumNpus = Math.max(1, Math.ceil(dpNow * tpNow / dies));
  const numNpus = intOf(params.num_npus) != null ? intOf(params.num_npus) : derivedNumNpus;

  const defaultsObj = {};
  if (intOf(params.aclgraph_count) != null) defaultsObj.npu_graph_count = intOf(params.aclgraph_count);
  if (params.cann_gb !== undefined && params.cann_gb !== null && params.cann_gb !== '') {
    defaultsObj.cann_gb = Number(params.cann_gb);
  }

  const input = {
    model: modelName,
    quantization: params.quantization || model.quantization_default || (defV && defV.quant) || 'bf16',
    device_type: deviceType,
    num_npus: numNpus,
    input_len: intOf(params.input_len) || d.input_len || 16384,
    output_len: (params.output_len !== undefined && params.output_len !== null && params.output_len !== '')
      ? intOf(params.output_len) : (d.output_len || 1024),
    chat_template: params.chat_template || 'none',
    kv_cache_memory_gb: (params.kv_cache_memory_gb !== undefined && params.kv_cache_memory_gb !== null && params.kv_cache_memory_gb !== '')
      ? Number(params.kv_cache_memory_gb) : null,
    serving: serving,
    model_config: KVC.catalog.activeModelConfig(model, null),
    spec_method: specMethod,
    weight_full_gb: weightFullGb,
    checkpoint_weight_gb_per_npu: (params.checkpoint_weight_gb_per_npu !== undefined && params.checkpoint_weight_gb_per_npu !== null && params.checkpoint_weight_gb_per_npu !== '')
      ? Number(params.checkpoint_weight_gb_per_npu) : null,
  };
  if (params.expert_dtype) input.expert_dtype = params.expert_dtype;
  if (params.enable_dsa_cp !== undefined) input.enable_dsa_cp = Boolean(params.enable_dsa_cp);
  // 芯片显存覆盖：显式值优先于设备表默认
  if (params.npu_hbm_gb !== undefined && params.npu_hbm_gb !== null && params.npu_hbm_gb !== '') {
    input.npu_hbm_override_gb = Number(params.npu_hbm_gb);
  }
  // KV 缓存精度：auto → null（走引擎缺省）
  if (params.kv_cache_dtype && params.kv_cache_dtype !== 'auto') {
    input.kv_cache_dtype = params.kv_cache_dtype;
  }
  // NPU graph 个数 / CANN+PTA+算子 → defaults（引擎按 npu_graph_count/cann_gb 推 npu_graph_gb）
  if (Object.keys(defaultsObj).length) input.defaults = defaultsObj;
  return input;
}

// fetchCheckpointWeight(params) → 联网从 ModelScope 读所选权重仓库的 safetensors header，
// 按 tp/ep/spec 分片汇总出「每卡权重 GiB」（等价网页版 checkpoint 实读）。
// params: { model, owner?, repo?, tp?, ep?, num_speculative_tokens? }
async function fetchCheckpointWeight(params) {
  const { KVC } = ensureEngine();
  params = params || {};
  const modelName = params.model;
  const models = KVC.catalog.visibleFamilies().flatMap((f) => f.models);
  const model = modelName ? models.find((m) => m.name === modelName) : null;
  if (!model) return { error: '模型不在内置库: ' + modelName, phase: 'model' };

  const vs = KVC.catalog.variantOptions(model);
  let v = null;
  if (params.owner && params.repo) {
    v = vs.find((x) => x.owner === params.owner && x.repo === params.repo)
      || { owner: params.owner, repo: params.repo, kind: 'quantized', quant: null };
  } else {
    v = KVC.catalog.pickDefaultVariant(model, vs) || vs.find((x) => x.repo) || null;
  }
  if (!v || !v.owner || !v.repo) return { error: '无法确定权重仓库', phase: 'variant' };

  const cfg = model.model_config || {};
  const serving = (model.defaults && model.defaults.serving) || {};
  const tp = Math.max(1, Math.trunc(params.tp || serving.tp || 1));
  const ep = (params.ep !== undefined && params.ep !== null && params.ep !== '')
    ? Math.trunc(Number(params.ep)) : Math.max(1, Math.trunc(serving.ep || tp));
  const specTokens = Math.max(0, Math.trunc(
    params.num_speculative_tokens != null ? params.num_speculative_tokens : (serving.num_speculative_tokens || 0),
  ));
  const opts = {
    tp,
    ep,
    isMoe: KVC.util.isMoeConfig(cfg),
    mainLayers: Math.trunc(Number(cfg.num_hidden_layers) || 0),
    enableMtp: specTokens > 0,
    modelType: String(cfg.model_type || ''),
    dsaCp: true,
    useSequenceParallelMoe: false,
  };
  try {
    const out = await KVC.checkpoint.moduleRowsFor(v.owner, v.repo, opts);
    const rows = out && out.rows;
    if (!rows || !rows.length) return { error: '权重清单为空', phase: 'weight' };
    const perBytes = rows.reduce((a, r) => a + (Number(r.per_bytes) || 0), 0);
    const gb = perBytes > 0 ? perBytes / 1073741824 : null;
    const modules = rows.map((r) => ({
      module: r.module || '',
      category: r.category || '',
      mod: r.mod || '',
      formula: r.formula || '',
      full_bytes: Number(r.full_bytes) || 0,
      shard: r.shard || (r.host ? 'host（CPU offload）' : ''),
      per_bytes: Number(r.per_bytes) || 0,
    }));
    return { ok: true, owner: v.owner, repo: v.repo, checkpoint_weight_gb_per_npu: gb, caps: out.caps || null, modules };
  } catch (e) {
    try {
      const fs = require('fs');
      const logDir = path.join(PROJECT_ROOT, 'tmp');
      fs.mkdirSync(logDir, { recursive: true });
      fs.appendFileSync(path.join(logDir, 'weight-fetch-error.log'),
        '[' + new Date().toISOString() + '] owner=' + v.owner + ' repo=' + v.repo
        + ' url=' + String((KVC.repo && KVC.repo.resolveUrl) ? KVC.repo.resolveUrl(v.owner, v.repo, 'model.safetensors.index.json') : '')
        + '\n  error=' + ((e && e.message) || e)
        + '\n  stack=' + ((e && e.stack) || '') + '\n');
    } catch (_) { /* 日志失败不阻断 */ }
    return { error: '联网读权重失败: ' + ((e && e.message) || e), phase: 'weight' };
  }
}

// estimateAuto(inputOrParams) → buildInput 补全后，若缺精确权重则联网读 ModelScope 补上再估算。
async function estimateAuto(inputOrParams) {
  const { KVC, slim } = ensureEngine();
  const p = inputOrParams || {};
  const input = (p.model && !p.serving && !p.model_config) ? buildInput(p) : JSON.parse(JSON.stringify(p));
  if (input && input.error) return input;

  // synthetic（visualizer 目录）模型：网页 activeModelConfig 优先用联网读的 repoConfig 真实 config
  // （内含 layer_group_size / layer_types 等结构字段，决定 num_kv_layers → per-token KV 字节）。
  // 这里对齐网页：优先读所选仓库的 config.json，失败/未联网则回退内置 model_config。
  try {
    const models = KVC.catalog.visibleFamilies().flatMap((f) => f.models);
    const mm = input.model ? models.find((x) => x.name === input.model) : null;
    if (mm && mm.synthetic && KVC.repo && typeof KVC.repo.fetchConfig === 'function') {
      const owner = p.owner || (mm.vendorOwner || '');
      const repo = p.repo || mm.name;
      if (owner && repo) {
        const repoCfg = await KVC.repo.fetchConfig(owner, repo);
        if (repoCfg && typeof repoCfg === 'object' && Object.keys(repoCfg).length) {
          input.model_config = repoCfg;
        }
      }
    }
  } catch (e) { /* 联网读 config 失败则用内置 model_config */ }

  let weightModules = null;
  let weightWarning = null;
  // 只要没显式给「每卡权重」，就联网实读 checkpoint：拿到逐模块分片表 + 精确每卡权重。
  // 目录预存 weight_full_gb 只作失败回退，不再因此跳过联网（对齐网页：权重分片表总是实读）。
  if (input.checkpoint_weight_gb_per_npu == null) {
    const serving = input.serving || {};
    const w = await fetchCheckpointWeight({
      model: input.model,
      owner: p.owner,
      repo: p.repo,
      tp: serving.tp,
      ep: serving.ep,
      num_speculative_tokens: serving.num_speculative_tokens,
    });
    if (w && w.ok && w.checkpoint_weight_gb_per_npu != null) {
      input.checkpoint_weight_gb_per_npu = w.checkpoint_weight_gb_per_npu;
      if (Array.isArray(w.modules) && w.modules.length) weightModules = w.modules;
    } else if (w && w.error) {
      weightWarning = w.error; // 联网失败：回退预存/结构权重并警告，不硬报错整条计算
    }
  }

  const deep = JSON.parse(JSON.stringify(input));
  const result = KVC.evaluate.evaluateFromConfig(deep, {});
  const out = slim(result, deep, null);
  if (weightModules) out.weight_modules = weightModules;
  if (weightWarning) out.weight_warning = weightWarning;

  // 附加网页版结果区需要的明细（数字全部来自引擎，client 不编造）：
  // 1) mem_components：HCCL/CANN/NPU graph/OS 分项（显存构成与 KPI 用）
  const combo0 = result && result.combinations && result.combinations[0];
  if (combo0 && combo0.mem_components) out.mem_components = combo0.mem_components;
  // 1.5) memory_detail：host_memory 明细看板（KV Cache 公式行 + peak/HCCL/NPU graph/CANN/OS）
  try {
    const detail = memoryDetail(input, input, combo0, combo0 && combo0.mem_components);
    if (detail) out.memory_detail = detail;
  } catch (e) { /* 明细失败不阻断主结果 */ }
  // 2) model_meta：Active Model 行（Hidden size/层数/专家/MoE/TopK/EP size/本地专家数）
  const cfg = KVC.util.innerConfig(input.model_config || {});
  if (cfg && typeof cfg === 'object' && Object.keys(cfg).length) {
    const experts = Math.trunc(Number(cfg.n_routed_experts || cfg.num_experts || cfg.num_local_experts || 0));
    const topk = Math.trunc(Number(cfg.num_experts_per_tok || cfg.moe_topk || 0));
    const isMoe = KVC.util.isMoeConfig(cfg);
    const epNo = (combo0 && combo0.ep == null);
    const ep = isMoe ? Math.max(1, Math.trunc((combo0 && combo0.ep) || (combo0 && combo0.tp) || 1)) : 0;
    const tp = Math.max(1, Math.trunc((combo0 && combo0.tp) || serving.tp || 1));
    out.model_meta = {
      hidden_size: Math.trunc(Number(cfg.hidden_size) || 0),
      num_hidden_layers: Math.trunc(Number(cfg.num_hidden_layers) || 0),
      experts,
      is_moe: isMoe,
      topk,
      ep_size: ep,
      local_experts: experts ? Math.round(experts / (epNo ? tp : ep)) : 0,
    };
  }
  return out;
}

// memoryDetail(result, input, combo, memComponents) → 网页 host_memory 明细看板的 6 张公式拆解卡数据。
// KV Cache 公式行来自 kvIndex.compute（sliding_window/压缩 KV/字节/Index 合计），
// 其余卡（peak activation/HCCL/NPU graph/CANN/Device OS）来自 mem_components 与引擎常数。
// 数字全部来自引擎，client 只做展示。返回 { steps: [{label, value, color, steps:[[k,expr,v],...]}], total }
function memoryDetail(result, input, combo, memC) {
  const { KVC } = ensureEngine();
  if (!combo || !result) return null;
  const GIB = 1073741824;
  const c = combo;
  const mc = memC || {};
  const cfg = input && input.model_config ? KVC.util.innerConfig(input.model_config) : null;
  const dp = Math.max(1, Math.trunc(c.dp || mc.dp || 1));
  const tp = Math.max(1, Math.trunc(c.tp || mc.tp || 1));
  const ep = Math.max(1, Math.trunc(c.ep || mc.ep || tp));
  const isMoe = Boolean(mc.isMoe != null ? mc.isMoe : (cfg && KVC.util.isMoeConfig(cfg)));
  const enableEp = Boolean(mc.enableEp != null ? mc.enableEp : isMoe);
  const hidden = Math.trunc(mc.hidden || (cfg && cfg.hidden_size) || 0);
  const topk = Math.trunc(mc.topk || (cfg && (cfg.num_experts_per_tok || cfg.moe_topk)) || 0);
  const nExp = Math.trunc(mc.nExp || (cfg && (cfg.n_routed_experts || cfg.num_experts || cfg.num_local_experts)) || 0);
  const mnbts = Math.trunc(mc.mnbts || 8192);
  const maxBS = Math.trunc(mc.maxBS || (c.runtime_meta && c.runtime_meta.mns_per_rank) || 64);
  const localExp = nExp ? nExp / ep : 0;

  const B = (x) => Math.round(Number(x) || 0).toLocaleString('en-US') + ' B';
  const gibv = (x) => Number(x || 0).toFixed(3) + ' GiB';

  const kvSupported = Boolean(KVC.kvIndex && KVC.kvIndex.supports(input && input.model));
  const modelName = String(input && input.model || '');
  const kvDtVal = String((c.runtime_meta && c.runtime_meta.kv_cache_dtype) || 'auto').toLowerCase();
  const devFam = KVC.device ? KVC.device.normalizeDeviceFamily(input && input.device_type || '') : '';
  const isV4Family = Boolean(c.v41_layout || (cfg && (String(cfg.model_type || '').indexOf('v4') >= 0 || cfg.compress_ratios)));
  const kvB = kvDtVal === 'fp8' ? 1 : (kvDtVal === 'bf16' ? 2 : ((isV4Family && devFam === 'A5') ? 1 : 2));
  const idxB = kvB;
  const kvIdx = (kvSupported && KVC.kvIndex)
    ? KVC.kvIndex.compute(cfg || {}, {
      tokens: 131072, sequences: 8, tp,
      kvBytesPerElem: kvB, indexBytesPerElem: idxB, modelName,
    })
    : null;

  const availableKv = Number(c.available_kv_gb) || 0;
  const activation = Number(c.peak_activation_gb) != null ? Number(c.peak_activation_gb) : (mc.activation || 0);
  const weight = Number(c.weight_per_npu_gb) || 0;
  const hccl = Number(mc.hccl) || 0;
  const graph = Number(mc.aclgraph) || Number(c.npu_graph_gb) || 0;
  const cann = Number(mc.cann) || 0;
  const osReserved = Number(c.os_reserved_gb) != null ? Number(c.os_reserved_gb) : (mc.os || 0);
  const graphCount = mc.graphCount != null ? mc.graphCount : 5;
  const cannGB = mc.cannGB != null ? mc.cannGB : cann;
  const aclBaseGiB = (KVC.memModel && KVC.memModel.ACLGRAPH_BASE_GIB) || (0.27 * 1e9 / GIB);
  const total = weight + availableKv + activation + hccl + graph + cann + osReserved;

  const steps = [];
  // ① KV Cache Memory
  {
    const st = [];
    if (kvIdx && Array.isArray(kvIdx.rows)) {
      for (const r of kvIdx.rows) {
        st.push([r.k, r.expr, (r.bytes != null) ? B(r.bytes) : String(r.text)]);
      }
      st.push(['名义索引缓存容量', '131072 tokens × 8 sequences（诊断口径，不计入实际占用）', gibv((kvIdx.total || 0) / GIB)]);
    }
    st.push(['实际占用', 'KV Cache Memory = 预算链可得块池上限', gibv(availableKv)]);
    steps.push({ label: 'KV Cache Memory', value: availableKv, color: '#2563eb', steps: st });
  }
  // ② peak activation
  {
    const actBase = mc.activationBaseBytes != null ? mc.activationBaseBytes : (2 * 2 * hidden * mnbts);
    const actMoe = mc.activationMoeBytes != null ? mc.activationMoeBytes
      : (topk > 0 ? (enableEp ? 4 * 2 * dp * mnbts * topk / ep * hidden : 4 * 2 * mnbts * topk / tp * hidden) : 0);
    const st = [['① 基础项',
      'hidden_residual_buffers(2) × activation_dtype_bytes(2 B) × hidden_size(' + hidden + ') × max_num_batched_tokens(' + mnbts + ')',
      B(actBase)]];
    if (isMoe) {
      st.push(['② MoE 路由项',
        enableEp
          ? 'moe_activation_buffers(4) × activation_dtype_bytes(2 B) × DP(' + dp + ') × max_num_batched_tokens(' + mnbts + ') × top_k(' + topk + ') ÷ EP(' + ep + ') × hidden_size(' + hidden + ')'
          : 'moe_activation_buffers(4) × activation_dtype_bytes(2 B) × max_num_batched_tokens(' + mnbts + ') × top_k(' + topk + ') ÷ TP(' + tp + ') × hidden_size(' + hidden + ') (EP=0)',
        B(actMoe)]);
    }
    steps.push({ label: 'peak activation', value: activation, color: '#10b981', steps: st });
  }
  // ③ HCCL buffer
  {
    const dpBuf = Math.round((Number(mc.hcclDP) || 0) * GIB);
    const tpBuf = Math.round((Number(mc.hcclTP) || 0) * GIB);
    const epBuf = Math.round((Number(mc.hcclEP) || 0) * GIB);
    const mc2 = Math.round((Number(mc.hcclMC2) || 0) * GIB);
    const st = [
      ['① DP buffer', dp > 1 ? 'max(⌈(DP(' + dp + ') + 1) × 4 B ÷ 1 MiB⌉, 50) × 1 MiB' : 'DP(' + dp + ') ≤ 1 → 无 DP 通信域', B(dpBuf)],
      ['② TP buffer', tp > 1 ? 'hccl_tp_buffer(200 MiB)' : 'TP(' + tp + ') ≤ 1 → 无 TP 通信域', B(tpBuf)],
      ['③ EP buffer', (isMoe && enableEp && ep > 1) ? 'hccl_ep_buffer(200 MiB)' : '未启用 EP(ep=' + ep + ') → 0', B(epBuf)],
    ];
    if (isMoe) {
      st.push(['④ MC2 buffer',
        (enableEp && ep > 1)
          ? 'mc2_buffer_count(2) × (local_experts(' + localExp + ') × max_num_seqs(' + maxBS + ') × EP(' + ep + ') × align512(align32(2 B × hidden(' + hidden + ')) + 64) + top_k(' + topk + ') × max_num_seqs(' + maxBS + ') × align512(2 B × hidden(' + hidden + ')))'
          : '未启用 EP(ep=' + ep + ') → 0',
        B(mc2)]);
      st.push(['⑤ 合计', '① + ② + ③ + ④', B(dpBuf + tpBuf + epBuf + mc2)]);
    } else {
      st.push(['④ 合计', '① + ② + ③', B(dpBuf + tpBuf + epBuf)]);
    }
    steps.push({ label: 'HCCL buffer', value: hccl, color: '#eab308', steps: st });
  }
  // ④ NPU graph memory
  steps.push({ label: 'NPU graph memory', value: graph, color: '#ec4899',
    steps: [['① 图捕获',
      'npu_graph_base_gib(' + aclBaseGiB.toFixed(3) + ') ÷ npu_graph_base_graphs(5 张) × npu_graph_count(' + graphCount + ')',
      gibv(graph)]] });
  // ⑤ CANN + PTA + 算子
  steps.push({ label: 'CANN + PTA + 算子', value: cann, color: '#3b82f6',
    steps: [['① 常量项', 'CANN context + PTA + 算子（预估 ' + Number(cannGB).toFixed(2) + ' GiB）', gibv(cann)]] });
  // ⑥ Device OS
  steps.push({ label: 'Device OS', value: osReserved, color: '#94a3b8',
    steps: [['① 常量项', 'Device OS 预留', gibv(osReserved)]] });

  return { steps, total };
}

// chart(result, pythonPath?) → 用 Pillow 把显存估算结果画成 PNG（Buffer），失败返回 null。
const { spawnSync } = require('child_process');
function chart(result, pythonPath) {
  const py = pythonPath || process.env.PAE_PYTHON || 'python';
  const script = path.join(__dirname, '..', 'tools', 'memory_chart.py');
  try {
    const r = spawnSync(py, [script], { input: JSON.stringify(result), maxBuffer: 20 * 1024 * 1024 });
    if (r.status !== 0 || !r.stdout || r.stdout.length < 8) return null;
    return r.stdout; // PNG Buffer
  } catch (e) {
    return null;
  }
}

module.exports = { ensureEngine, catalog, modelConfig, variants, deviceHbm, defaults, estimate, buildInput, fetchCheckpointWeight, estimateAuto, memoryDetail, chart };
