// structure.js —— 模型结构分析（vllm-model-visualize）只读查询封装。
// 复用 frontend/vllm-model-visualize/export-structure.js 的 loadAll/stepsOf（vm 加载 models/*.js），
// 提供 catalog / structure（算子路径）/ card（卡片详情）/ search（算子检索）。
// 数据为手写的算子/权重/张量卡片与连线，对照 vllm-ascend forward；数字与名称只来自数据文件，不读 Profiling 耗时。
'use strict';

const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const VIZ = path.join(PROJECT_ROOT, 'frontend', 'vllm-model-visualize');

const exp = require(path.join(VIZ, 'export-structure.js'));

// ---- 节点卡片（export-structure.js 的 card() 等价） ----
function stepCard(node) {
  const step = { id: node.id, name: node.name };
  if (node.kind) step.kind = node.kind;
  if (node.shape) step.shape = node.shape;
  if (node.file) step.file = node.file;
  if (node.symbol) step.symbol = node.symbol;
  if (Array.isArray(node.profile)) step.profile = node.profile.slice();
  if (node.inner && node.inner.nodes) {
    const inner = exp.stepsOf(node.inner.nodes, node.inner.edges || []);
    if (inner.length) step.inner = inner;
  }
  return step;
}

function opStep(mod, id) {
  const node = (mod.nodes || []).find((n) => n.id === id);
  if (!node) throw new Error('缺少算子 ' + id);
  return stepCard(node);
}

function withIndexer(g, layer) {
  const attn = g.modules[layer.attn];
  const li = g.modules.li;
  if (!attn || !li) return attn;
  let side = false;
  const index = g.layers.indexOf(layer);
  (g.sections || []).forEach((sec) => {
    if (sec.attn === layer.attn && sec.li === 'all' && index >= sec.from && index <= sec.to) side = true;
  });
  if (!side) return attn;
  const have = {};
  const nodes = attn.nodes.slice();
  nodes.forEach((n) => { have[n.id] = true; });
  li.nodes.forEach((n) => { if (!have[n.id]) nodes.push(n); });
  return { nodes, edges: attn.edges.concat(li.edges) };
}

function layerSteps(g, layer) {
  const mods = g.modules;
  const attnMod = withIndexer(g, layer);
  const attn = exp.stepsOf(attnMod.nodes, attnMod.edges);
  const mlpMod = mods[layer.mlp];
  const mlp = exp.stepsOf(mlpMod.nodes, mlpMod.edges);
  if (mods.hc_pre && mods.hc_post) {
    return [
      opStep(mods.hc_pre, 'pre'),
      opStep(mods.resid, 'nin')
    ].concat(attn, [
      opStep(mods.hc_post, 'op'),
      opStep(mods.hc_pre, 'pre'),
      opStep(mods.resid, 'npost')
    ], mlp, [
      opStep(mods.hc_post, 'op')
    ]);
  }
  return [opStep(mods.resid, 'nin')].concat(attn, [opStep(mods.resid, 'npost')], mlp);
}

function bookend(g, ref) {
  const mod = g.modules[ref.id];
  return { id: ref.id, name: ref.label, steps: exp.stepsOf(mod.nodes, mod.edges) };
}

// buildOrder —— 版本感知的 buildModel：bookends 头 + 同构层段 + bookends 尾。
function buildOrder(g) {
  const order = [];
  (g.bookends.head || []).forEach((ref) => order.push(bookend(g, ref)));
  let prev = null;
  let seg = null;
  (g.layers || []).forEach((layer, i) => {
    const steps = layerSteps(g, layer);
    const engram = !!layer.engram;
    const key = JSON.stringify({ attn: layer.attn, mlp: layer.mlp, engram, steps });
    const n = i + 1;
    if (seg && key === prev) {
      seg.to = n;
    } else {
      seg = { from: n, to: n, attn: layer.attn, mlp: layer.mlp };
      if (engram) seg.engram = true;
      seg.steps = steps;
      order.push(seg);
      prev = key;
    }
  });
  (g.bookends.tail || []).forEach((ref) => order.push(bookend(g, ref)));
  return order;
}

function findModel(modelId) {
  return exp.loadAll().find((m) => m.id === modelId) || null;
}

function resolveGraph(modelId, versionId) {
  const m = findModel(modelId);
  if (!m) return { error: '未知模型: ' + modelId, phase: 'model' };
  const v = (versionId ? m.versions.find((x) => x.id === versionId) : null) || m.versions[0];
  const g = m.graphs[v.graph];
  if (!g) return { error: '未知版本/图: ' + (versionId || v.graph), phase: 'graph' };
  return { m, v, g };
}

// ---- 形状符号表匹配（按形状里的词做边界匹配，避免数字单字过度命中） ----
function isWordChar(c) {
  return c !== undefined && /[0-9A-Za-z_]/.test(c);
}

function containsTerm(shape, key) {
  const idx = shape.indexOf(key);
  if (idx < 0) return false;
  return !isWordChar(shape[idx - 1]) && !isWordChar(shape[idx + key.length]);
}

function matchShapeTerms(shape, terms) {
  if (!shape || !Array.isArray(terms)) return [];
  const out = [];
  for (const t of terms) {
    if (t && t.key && containsTerm(shape, t.key)) out.push({ key: t.key, text: t.text });
  }
  return out;
}

// ---- 展平所有模块节点（含融合 inner，递归） ----
function flattenNodes(g) {
  const out = [];
  function walk(nodes, ctx) {
    for (const n of (nodes || [])) {
      const entry = Object.assign({ node: n }, ctx);
      out.push(entry);
      if (n.inner && n.inner.nodes) {
        walk(n.inner.nodes, Object.assign({}, ctx, { depth: ctx.depth + 1, parentFusion: n.name }));
      }
    }
  }
  for (const key of Object.keys(g.modules)) {
    const mod = g.modules[key];
    walk(mod.nodes, { module: key, label: mod.label, title: mod.title, summary: mod.summary || '', depth: 0 });
  }
  return out;
}

function publicCard(e, terms) {
  const n = e.node;
  return {
    id: n.id,
    kind: n.kind,
    name: n.name,
    shape: n.shape || '',
    file: n.file || '',
    symbol: n.symbol || '',
    detail: n.detail || '',
    profile: Array.isArray(n.profile) ? n.profile.slice() : [],
    module: e.module,
    moduleLabel: e.label,
    moduleTitle: e.title,
    moduleSummary: e.summary || '',
    depth: e.depth,
    parentFusion: e.parentFusion || null,
    shapeTerms: matchShapeTerms(n.shape, terms),
  };
}

// ---- 对外 API ----

// catalog() → 8 个模型族 + 版本 + 层数 + 层段 + 模块清单。
function catalog() {
  return exp.loadAll().map((m) => {
    const g = m.graphs[m.versions[0].graph];
    return {
      id: m.id,
      label: m.label,
      versions: m.versions.map((v) => ({ id: v.id, graph: v.graph })),
      source: g.source || '',
      layerCount: (g.layers || []).length,
      sections: (g.sections || []).map((s) => ({
        title: s.title, from: s.from, to: s.to, note: s.note || '', attn: s.attn, mlp: s.mlp, li: s.li || null,
      })),
      bookends: {
        head: (g.bookends.head || []).map((b) => b.label),
        tail: (g.bookends.tail || []).map((b) => b.label),
      },
      modules: Object.keys(g.modules).map((k) => ({
        key: k, label: g.modules[k].label, title: g.modules[k].title, nodes: (g.modules[k].nodes || []).length,
      })),
    };
  });
}

// recipesOf(order) → 把同配方（attn+mlp+engram+steps 一致）的层段合并，列出层号区间。
// GLM5 的 SFA+MoE 每隔 4 层出现一次，这里合并成单一配方 + 区间列表，避免逐段重复。
function recipesOf(order) {
  const recipes = [];
  for (const seg of order.filter((x) => x.from)) {
    const key = JSON.stringify({ attn: seg.attn, mlp: seg.mlp, engram: !!seg.engram, steps: seg.steps });
    const found = recipes.find((r) => r.key === key);
    if (found) {
      found.ranges.push(seg.from === seg.to ? String(seg.from) : `${seg.from}–${seg.to}`);
      found.to = seg.to;
    } else {
      recipes.push({
        key, attn: seg.attn, mlp: seg.mlp, engram: !!seg.engram,
        from: seg.from, to: seg.to,
        ranges: [seg.from === seg.to ? String(seg.from) : `${seg.from}–${seg.to}`],
        steps: seg.steps,
      });
    }
  }
  return recipes.map((r) => ({
    attn: r.attn, mlp: r.mlp, engram: r.engram,
    from: r.from, to: r.to,
    ranges: r.ranges,
    steps: r.steps,
  }));
}

// structure(modelId, versionId) → 算子路径（sections 页面层段 + recipes 去重配方 + order 逐段）。
function structure(modelId, versionId) {
  const r = resolveGraph(modelId, versionId);
  if (r.error) return r;
  const { m, v, g } = r;
  try {
    const order = buildOrder(g);
    return {
      id: m.id,
      label: m.label,
      version: v.id,
      graph: v.graph,
      source: g.source || '',
      sections: (g.sections || []).map((s) => ({ title: s.title, from: s.from, to: s.to, note: s.note || '', attn: s.attn, mlp: s.mlp, li: s.li || null })),
      bookends: {
        head: (g.bookends.head || []).map((b) => ({ id: b.id, label: b.label })),
        tail: (g.bookends.tail || []).map((b) => ({ id: b.id, label: b.label })),
      },
      recipes: recipesOf(order),
      order,
    };
  } catch (e) {
    return { error: '算子路径构建失败: ' + ((e && e.message) || e), phase: 'build' };
  }
}

// card(modelId, nodeRef, versionId) → 按节点 id 或算子名精确匹配的卡片详情（跨模块，含融合内部）。
function card(modelId, nodeRef, versionId) {
  const r = resolveGraph(modelId, versionId);
  if (r.error) return r;
  const { m, v, g } = r;
  const ref = String(nodeRef || '').trim();
  if (!ref) return { error: '缺少 node（卡片 id 或算子名）', phase: 'arg' };
  const rl = ref.toLowerCase();
  const terms = g.shapeTerms || [];
  const matches = flattenNodes(g)
    .filter((e) => e.node.id.toLowerCase() === rl || e.node.name.toLowerCase() === rl)
    .map((e) => publicCard(e, terms));
  return { id: m.id, label: m.label, version: v.id, node: ref, count: matches.length, matches };
}

// search(modelId, q, versionId) → 按 name/symbol/file/profile/detail 子串检索节点（跨模块，含融合内部）。
function search(modelId, q, versionId) {
  const r = resolveGraph(modelId, versionId);
  if (r.error) return r;
  const { m, v, g } = r;
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return { error: '缺少 q（检索子串）', phase: 'arg' };
  const terms = g.shapeTerms || [];
  const matches = flattenNodes(g).filter((e) => {
    const n = e.node;
    const hay = [
      n.id, n.name, n.symbol, n.file, n.detail,
      Array.isArray(n.profile) ? n.profile.join(' ') : '',
    ].join(' ').toLowerCase();
    return hay.indexOf(needle) >= 0;
  }).map((e) => publicCard(e, terms));
  return { id: m.id, label: m.label, version: v.id, q, count: matches.length, matches };
}

// ---- X6 全图场景（节点 + 边 + 框 + 残差，边按 残差实线 / 张量实线 / 权重虚线 分类） ----
// 移植 visualize.js 的 layoutBoard / columnScene / sceneFor，把 graph.layout(sec, board) 的产出
// 序列化成 client 可直接画 SVG 的场景。数字/名称/形状只来自手写数据文件，不读 Profiling 耗时。
// 边分类规则（对齐 visualize.js draw()）：源节点是 weight → 虚线（权重）；scene.residuals → 实线（残差）；
// 其余（tensor/op/fusion/cache 出发）→ 实线（张量）。

function nodeCard(rec, terms) {
  if (!rec) return null;
  return {
    id: rec.id,
    kind: rec.kind,
    name: rec.name,
    shape: rec.shape || '',
    file: rec.file || '',
    symbol: rec.symbol || '',
    detail: rec.detail || '',
    profile: Array.isArray(rec.profile) ? rec.profile.slice() : [],
    shapeTerms: matchShapeTerms(rec.shape, terms),
  };
}

function box(id, kind, rec, modId, x, y, w, h, title) {
  return {
    id, kind, rec, modId, x, y, w, h,
    title: title || (rec ? rec.name : ''),
    sub: rec ? rec.shape : '',
  };
}

function lineBudget(w) { return Math.max(8, Math.floor((w - 20) / 5.8)); }

function titleLines(text, w) {
  const s = text || '';
  const max = Math.max(8, Math.floor((w - 24) / 7.2));
  if (s.length <= max) return [s];
  let cut = s.lastIndexOf('_', max);
  if (cut < 4) cut = max; else cut += 1;
  let rest = s.slice(cut);
  if (rest.length > max) rest = rest.slice(0, max - 1) + '…';
  return [s.slice(0, cut), rest];
}

function shapeLines(text, w) {
  let rest = text || '';
  const max = lineBudget(w);
  const lines = [];
  while (rest.length > max) {
    let cut = rest.lastIndexOf(',', max);
    if (cut < 4) cut = rest.lastIndexOf(' ', max);
    if (cut < 4) cut = max;
    const take = rest.charAt(cut) === ',' ? cut + 1 : cut;
    lines.push(rest.slice(0, take).trim());
    rest = rest.slice(take).trim();
  }
  if (rest) lines.push(rest);
  return lines.length ? lines : [''];
}

function cardHeight(kind, title, shape, w, h) {
  const title2 = titleLines(title || '', w).length > 1;
  const shape2 = (kind === 'tensor' || kind === 'weight') && shapeLines(shape || '', w).length > 1;
  if (title2 && shape2) return Math.max(h, 94);
  if (shape2) return Math.max(h, 80);
  if (title2) return Math.max(h, 78);
  return h;
}

function layoutBoard() {
  const scene = { nodes: [], edges: [], frames: [], residuals: [], width: 1040, height: 0 };
  return {
    scene,
    add(id, kind, record, modId, x, yy, w, h, title) {
      const name = title || (record ? record.name : '');
      const shape = record ? record.shape : '';
      scene.nodes.push(box(id, kind, record, modId, x, yy, w, cardHeight(kind, name, shape, w, h), title));
    },
    link(a, b, route, land, sdx, sdy) {
      scene.edges.push({ a, b, route: route || 'down', land: land || '', sdx: sdx || 0, sdy: sdy || 0 });
    },
    frame(ids, title) { if (ids && ids.length) scene.frames.push({ ids, title }); },
    residual(fromId, toId, into) { scene.residuals.push({ from: fromId, to: toId, into: into || 'top' }); },
  };
}

function columnScene(pack, modId, prefix) {
  const H = 62;
  const pitchY = 112;
  let maxCol = 0;
  let maxRow = 0;
  (pack.nodes || []).forEach((n) => {
    maxCol = Math.max(maxCol, n.col || 0);
    maxRow = Math.max(maxRow, n.row || 0);
  });
  const cols = maxCol + 1;
  const pitchX = Math.min(260, Math.floor((1040 - 32) / cols));
  const W = pitchX - 14;
  const x0 = Math.max(16, Math.floor((1040 - cols * pitchX) / 2));
  const nodes = [];
  const byId = {};
  (pack.nodes || []).forEach((n) => {
    const hh = cardHeight(n.kind, n.name, n.shape, W, H);
    const b = box(prefix + n.id, n.kind, n, modId, x0 + (n.col || 0) * pitchX, 16 + (n.row || 0) * pitchY, W, hh);
    nodes.push(b);
    byId[n.id] = b;
  });
  const edges = [];
  (pack.edges || []).forEach((e) => {
    const a = byId[e[0]];
    const b = byId[e[1]];
    if (!a || !b) return;
    let route = e[2] || '';
    if (!route) route = (Math.abs(a.y - b.y) < 8) ? (a.x < b.x ? 'right' : 'left') : 'down';
    edges.push({ a: a.id, b: b.id, route, land: e[3] || '', sdx: e[5] || 0, tdx: e[4] || 0 });
  });
  return { nodes, edges, frames: [], residuals: [], height: 16 + (maxRow + 1) * pitchY + 28, width: 1040 };
}

function findNodeIn(nodes, id) {
  for (const n of (nodes || [])) if (n.id === id) return n;
  return null;
}

function openedFusion(g, open, stack) {
  if (!open || !g.modules[open.modId]) return null;
  let node = findNodeIn(g.modules[open.modId].nodes, open.id);
  for (const sid of (stack || [])) {
    if (!node || !node.inner) return null;
    node = findNodeIn(node.inner.nodes, sid);
  }
  return node;
}

function sceneNode(n, terms) {
  const rec = n.rec || {};
  const peers = Array.isArray(n.peers) && n.peers.length ? n.peers.map((p) => nodeCard(p, terms)) : null;
  return {
    id: n.id,
    recId: rec.id || n.id,
    kind: n.kind,
    name: n.title || rec.name || n.id,
    shape: rec.shape || '',
    shapeTerms: matchShapeTerms(rec.shape, terms),
    file: rec.file || '',
    symbol: rec.symbol || '',
    detail: rec.detail || '',
    x: n.x, y: n.y, w: n.w, h: n.h,
    modId: n.modId || null,
    profile: Array.isArray(rec.profile) ? rec.profile.slice() : [],
    inner: !!(rec.inner && rec.inner.nodes && rec.inner.nodes.length),
    peers,
    lines: Array.isArray(n.lines) ? n.lines.slice() : null,
  };
}

function serializeScene(m, v, g, scene, kind, sectionIndex, title, terms, note) {
  const nodes = (scene.nodes || []).map((n) => sceneNode(n, terms));
  const kindById = {};
  nodes.forEach((n) => { kindById[n.id] = n.kind; });
  const edges = (scene.edges || []).map((e) => ({
    a: e.a, b: e.b, route: e.route || 'down', land: e.land || '',
    sdx: e.sdx || 0, sdy: e.sdy || 0, tdx: e.tdx || 0,
    kind: kindById[e.a] === 'weight' ? 'weight' : 'tensor',
  }));
  const residuals = (scene.residuals || []).map((x) => ({ from: x.from, to: x.to, into: x.into || 'top', kind: 'residual' }));
  return {
    id: m.id, label: m.label, version: v.id, graph: v.graph,
    kind, section: sectionIndex, title, note: note || '',
    remark: g.remark || '',
    nodes, edges, residuals,
    frames: (scene.frames || []).map((f) => ({ ids: f.ids.slice(), title: f.title })),
    width: scene.width || 1040, height: scene.height || 40,
  };
}

// graphScene(modelId, versionId, {section, end, open, stack}) →
//   算子路径全图场景（含融合内部钻取与首尾模块），逐边分类供 client 画箭头。
function graphScene(modelId, versionId, opts) {
  const r = resolveGraph(modelId, versionId);
  if (r.error) return r;
  const { m, v, g } = r;
  opts = opts || {};
  const terms = g.shapeTerms || [];
  try {
    let scene;
    let kind = 'section';
    let sectionIndex = 0;
    let title = '';
    let note = '';
    if (opts.end && g.modules[opts.end]) {
      scene = columnScene(g.modules[opts.end], opts.end, 'e-');
      kind = 'bookend';
      title = g.modules[opts.end].title || opts.end;
      note = g.modules[opts.end].summary || '';
    } else if (opts.open) {
      const opened = openedFusion(g, opts.open, opts.stack || []);
      if (opened && opened.inner) {
        scene = columnScene(opened.inner, 'fusion-inner', 'i-');
        kind = 'fusion';
        title = opened.name || '';
      } else {
        return { error: '未找到融合内部: ' + (opts.open && opts.open.id), phase: 'fusion' };
      }
    } else {
      const sections = g.sections || [];
      sectionIndex = opts.section == null ? 0 : Math.max(0, Math.min(sections.length - 1, Number(opts.section)));
      const sec = sections[sectionIndex];
      if (!sec) return { error: '无层段 section', phase: 'section' };
      if (typeof g.layout === 'function') {
        const board = layoutBoard();
        g.layout(sec, board);
        scene = board.scene;
      } else {
        scene = { nodes: [], edges: [], frames: [], residuals: [], width: 1040, height: 40 };
      }
      title = sec.title || '';
      note = sec.note || '';
    }
    return serializeScene(m, v, g, scene, kind, sectionIndex, title, terms, note);
  } catch (e) {
    return { error: '图场景构建失败: ' + ((e && e.message) || e), phase: 'scene' };
  }
}

// ---- CLI 同口径导出（对齐 frontend/vllm-model-visualize/export-structure.js 的正规序列化） ----
// 普通 step 只保留 {id,name} + profile + inner + parallel；仅在源 step 显式有 kind 时输出 kind，
// 不引入推断 kind；shape/file/symbol/detail 等视图字段不写入（与网页 CLI 导出严格一致）。
function cliStepList(steps) {
  return (steps || []).map((s) => {
    if (!s) return s
    if (s.parallel) return { parallel: (s.parallel || []).map((br) => cliStepList(br || [])) }
    const out = { id: s.id, name: s.name }
    if (s.kind) out.kind = s.kind
    if (Array.isArray(s.profile)) out.profile = s.profile.slice()
    if (Array.isArray(s.after)) out.after = s.after.slice()
    if (s.inner && s.inner.length) out.inner = cliStepList(s.inner)
    return out
  })
}

// exportStructure(modelId, versionId) → 网页 CLI 同口径结构文档：9 个一级字段与 cli-export 深相等。
function exportStructure(modelId, versionId) {
  const r = structure(modelId, versionId)
  if (r.error) return r
  return {
    id: r.id,
    label: r.label,
    version: r.version,
    graph: r.graph,
    source: r.source || '',
    sections: r.sections || [],
    bookends: r.bookends || { head: [], tail: [] },
    recipes: (r.recipes || []).map((rec) => Object.assign({}, rec, { steps: cliStepList(rec.steps) })),
    order: (r.order || []).map((seg) => Object.assign({}, seg, { steps: cliStepList(seg.steps) })),
  }
}

module.exports = { catalog, structure, card, search, matchShapeTerms, graphScene, nodeCard, exportStructure, cliStepList };
