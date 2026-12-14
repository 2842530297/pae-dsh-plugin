// community.js —— 社区日报（vLLM-Ascend）查询内核。
// 镜像 frontend/community_prs.py 的 PR 查询逻辑 + frontend/app.py 的多镜像快照拉取，
// 特性目录复用 frontend/community-daily/features.js（与特性介绍页同一份目录）。
// 快照数据源：hucheng-star/vllm-ascend-monitor 的 data/state.json（主源 raw.githubusercontent.com
// + fastly/gcore jsDelivr 镜像回退），与网页版 _SNAPSHOT_URLS 完全一致。
'use strict';

const path = require('path');
const fs = require('fs');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const FRONT = path.join(PROJECT_ROOT, 'frontend');
const FEATURES_JS = path.join(FRONT, 'community-daily', 'features.js');
const PRINCIPLES_JS = path.join(FRONT, 'community-daily', 'principles.js');

// 与 community_prs.py 的 _FEATURE_CALL 一致：解析 features.js 里的 feature() 调用。
// 捕获组：id / title / english / pattern(body) / flags。
const FEATURE_CALL = /feature\(\s*"([^"]+)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"(?:\\.|[^"\\])*"\s*,\s*.+?\s*,\s*\/((?:\\.|[^\/])*)\/([a-z]*)/g;
const FEATURE_CALL_HEAD = /feature\(\s*"/g;

// 与 app.py 的 _SNAPSHOT_URLS 一致（含环境变量覆盖 + 去重保序）。
const SNAPSHOT_URLS = (() => {
  const seen = new Set();
  const urls = [];
  for (const url of [
    (process.env.PAE_COMMUNITY_SNAPSHOT_URL || '').trim(),
    'https://raw.githubusercontent.com/hucheng-star/vllm-ascend-monitor/main/data/state.json',
    'https://fastly.jsdelivr.net/gh/hucheng-star/vllm-ascend-monitor@main/data/state.json',
    'https://gcore.jsdelivr.net/gh/hucheng-star/vllm-ascend-monitor@main/data/state.json',
  ]) {
    if (url && !seen.has(url)) { seen.add(url); urls.push(url); }
  }
  return urls;
})();

const SNAPSHOT_TTL_MS = 600 * 1000;
const SNAPSHOT_MIN_REFRESH_MS = 30 * 1000;
const FETCH_TIMEOUT_MS = 20000;
const FETCH_CONNECT_TIMEOUT_MS = 5000;

// 把任意值清洗为「无损 JSON」兼容的 plain 值（-0→0、NaN/Infinity→null、undefined/函数/symbol→null、
// bigint→Number、循环引用→null）。快照来自 JSON.parse 已基本干净，此处兜底 -0 等边界。
function sanitize(value, seen) {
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
    for (let i = 0; i < value.length; i++) out[i] = sanitize(value[i], seen);
  } else {
    out = {};
    for (const k of Object.keys(value)) out[k] = sanitize(value[k], seen);
  }
  seen.delete(value);
  return out;
}

// ---- 特性目录（features.js） ----

function parseFeatures(src) {
  const calls = (src.match(FEATURE_CALL_HEAD) || []).length;
  const found = Array.from(src.matchAll(FEATURE_CALL)).map((m) => m.slice(1));
  if (calls === 0 || found.length !== calls) {
    throw new Error(`parsed ${found.length} of ${calls} feature() calls`);
  }
  const out = [];
  const seen = new Set();
  for (const [featureId, title, english, pattern, flags] of found) {
    if (seen.has(featureId)) throw new Error(`duplicate feature id ${featureId}`);
    seen.add(featureId);
    const body = pattern.replace(/\\\//g, '/');
    let compiled;
    try {
      compiled = new RegExp(body, flags.indexOf('i') >= 0 ? 'i' : '');
    } catch (e) {
      throw new Error(`${featureId}: ${(e && e.message) || e}`);
    }
    out.push({
      id: featureId,
      title,
      english,
      pattern: compiled,
      flags,
      public: () => ({ id: featureId, title, english }),
    });
  }
  return out;
}

// loadFeatures() → 解析本地 features.js 的特性目录（含已编译正则，内部使用）。
function loadFeatures() {
  const src = fs.readFileSync(FEATURES_JS, 'utf8');
  return parseFeatures(src);
}

// ---- 快照拉取 ----

let _snapshotCache = { at: 0, body: null };

async function _fetchUrl(url) {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'pae-community-daily', Accept: 'application/json' },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const text = await resp.text();
    if (!text.trimStart().startsWith('{')) throw new Error('response is not a JSON object');
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('invalid JSON: ' + ((e && e.message) || e));
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('snapshot is not an object');
    }
    return sanitize(data);
  } catch (e) {
    if (timedOut) throw new Error('timeout');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function _fetchSnapshotRaw() {
  const errors = [];
  for (const url of SNAPSHOT_URLS) {
    try {
      return await _fetchUrl(url);
    } catch (e) {
      errors.push(`${url}: ${(e && e.message) || e}`);
    }
  }
  const err = new Error(errors.join('; ') || 'no snapshot url');
  err.phase = 'fetch';
  err.errors = errors;
  throw err;
}

// fetchSnapshot(refresh) → 拉取并 sanitize 社区快照，带 TTL 缓存与多镜像回退（镜像 app.py 行为）。
async function fetchSnapshot(refresh = false) {
  const now = Date.now();
  const age = now - _snapshotCache.at;
  if (_snapshotCache.body && age < (refresh ? SNAPSHOT_MIN_REFRESH_MS : SNAPSHOT_TTL_MS)) {
    return _snapshotCache.body;
  }
  try {
    const body = await _fetchSnapshotRaw();
    _snapshotCache = { at: Date.now(), body };
    return body;
  } catch (e) {
    if (_snapshotCache.body) return _snapshotCache.body; // 上游失败回退到旧缓存
    throw e;
  }
}

// ---- PR 查询（镜像 community_prs.py） ----

const CATEGORY_NAME = { bugfix: '修复', feature: '功能', performance: '性能', other: '其他' };
const CATEGORY_ALIAS = {
  bugfix: 'bugfix', bug: 'bugfix', '修复': 'bugfix',
  feature: 'feature', '功能': 'feature',
  performance: 'performance', perf: 'performance', '性能': 'performance',
  other: 'other', '其他': 'other',
};

const CAT_DOC = /【文档】|\[doc\]|documentation/i;
const CAT_BUG = /【缺陷】|\[bug|bugfix|\bbug\b/i;
const CAT_QUESTION = /提问|咨询|\bquestion\b/i;
const CAT_PERF = /性能|perf|optim|吞吐/i;
const CAT_FEATURE = /功能|feat|feature|enhancement|\brfc\b/i;

function prCategory(title, titleZh, labels) {
  const text = `${title || ''} ${titleZh || ''} ${(labels || []).join(' ')}`;
  if (CAT_DOC.test(text)) return 'other';
  if (CAT_BUG.test(text)) return 'bugfix';
  if (CAT_QUESTION.test(text)) return 'other';
  if (CAT_PERF.test(text)) return 'performance';
  if (CAT_FEATURE.test(text)) return 'feature';
  return 'other';
}

function dayShift(day, delta) {
  const [y, m, d] = day.split('-').map((s) => parseInt(s, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function todayOf(state) {
  const t = (state && typeof state.today === 'object' && state.today && !Array.isArray(state.today))
    ? state.today : {};
  const day = (typeof t === 'object' && t !== null) ? t.day : '';
  if (typeof day === 'string' && day.length >= 10) return day.slice(0, 10);
  const stamp = state && state.generatedAt;
  if (typeof stamp === 'string' && stamp.length >= 10) return stamp.slice(0, 10);
  return '';
}

function isMerged(item) {
  return !!(item.mergedAt || item.progressAction === 'merged');
}

function labelsOf(item) {
  const raw = item.labels;
  if (!Array.isArray(raw)) return [];
  return raw.filter((l) => typeof l === 'string' && l.trim()).map((l) => String(l));
}

function collect(state) {
  const history = (state && typeof state.history === 'object' && state.history && !Array.isArray(state.history))
    ? state.history : {};
  const groups = Array.isArray(history.groups) ? history.groups : [];
  const rows = new Map();
  for (const group of groups) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    const gid = String(group.id || '');
    const gname = String(group.name || '');
    const family = String(group.family || '');
    const days = Array.isArray(group.days) ? group.days : [];
    for (const bucket of days) {
      if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) continue;
      const day = String(bucket.day || '');
      const items = Array.isArray(bucket.items) ? bucket.items : [];
      for (const item of items) {
        if (!item || typeof item !== 'object' || Array.isArray(item) || item.kind !== 'pr') continue;
        const rawNumber = item.number;
        let number;
        if (typeof rawNumber === 'number') number = rawNumber;
        else if (typeof rawNumber === 'string' && /^-?\d+$/.test(rawNumber.trim())) number = parseInt(rawNumber.trim(), 10);
        else continue;
        if (!Number.isFinite(number) || !Number.isInteger(number)) continue;
        number = Math.trunc(number);

        let row = rows.get(number);
        if (row === undefined) {
          row = {
            number,
            title: String(item.title || ''),
            titleZh: String(item.titleZh || ''),
            url: String(item.url || ''),
            day,
            merged: isMerged(item),
            labels: labelsOf(item),
            models: [],
            families: [],
            _groups: new Set(),
          };
          rows.set(number, row);
        } else if (day && (!row.day || day > row.day)) {
          row.day = day;
          row.merged = row.merged || isMerged(item);
        } else {
          row.merged = row.merged || isMerged(item);
        }
        row._groups.add(gid);
        if (gid !== 'platform' && gname && !row.models.includes(gname)) row.models.push(gname);
        if (gid !== 'platform' && family && family !== '平台与通用' && !row.families.includes(family)) row.families.push(family);
      }
    }
  }
  return Array.from(rows.values());
}

function groupsOf(state) {
  const history = (state && typeof state.history === 'object' && state.history && !Array.isArray(state.history))
    ? state.history : {};
  const groups = Array.isArray(history.groups) ? history.groups : [];
  return groups.filter((g) => g && typeof g === 'object' && !Array.isArray(g) && String(g.id || '') !== 'platform');
}

function normName(text) {
  let out = '';
  for (const ch of String(text).toLowerCase()) {
    const cp = ch.codePointAt(0);
    if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || cp > 0x7f) out += ch;
  }
  return out;
}

function groupKeys(group) {
  const keys = [];
  for (const raw of [group.id, group.name]) {
    const key = normName(String(raw || ''));
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

function matchModel(groupsArr, query) {
  const q = normName(query);
  if (!q) return { group: null, many: [] };
  const exact = groupsArr.filter((g) => groupKeys(g).includes(q));
  if (exact.length === 1) return { group: exact[0], many: [] };
  if (exact.length > 1) return { group: null, many: exact };

  const longer = [];
  for (const g of groupsArr) {
    let best = 0;
    for (const key of groupKeys(g)) {
      if (q.startsWith(key) && key.length > best) best = key.length;
    }
    if (best) longer.push({ score: best, group: g });
  }
  if (longer.length) {
    const top = Math.max(...longer.map((x) => x.score));
    const chosen = longer.filter((x) => x.score === top).map((x) => x.group);
    if (chosen.length === 1) return { group: chosen[0], many: [] };
    return { group: null, many: chosen };
  }
  const broader = groupsArr.filter((g) => groupKeys(g).some((key) => key.startsWith(q)));
  if (broader.length === 1) return { group: broader[0], many: [] };
  return { group: null, many: broader };
}

function matchFeature(features, query) {
  const q = String(query).toLowerCase().trim();
  const exact = features.filter(
    (f) => q === f.id.toLowerCase() || q === f.title.toLowerCase() || q === f.english.toLowerCase(),
  );
  const chosen = exact.length
    ? exact
    : features.filter(
        (f) => f.id.toLowerCase().includes(q) || f.title.toLowerCase().includes(q) || f.english.toLowerCase().includes(q),
      );
  if (chosen.length === 1) return { feature: chosen[0], many: [] };
  return { feature: null, many: chosen };
}

function publicGroup(group) {
  return {
    id: String(group.id || ''),
    name: String(group.name || ''),
    family: String(group.family || ''),
  };
}

function hitFeatures(row, catalog) {
  const text = `${row.title} ${row.titleZh}`;
  const out = [];
  for (const f of catalog) if (f.pattern.test(text)) out.push({ id: f.id, title: f.title });
  return out;
}

function publicPr(row, catalog) {
  const category = prCategory(row.title, row.titleZh, row.labels || []);
  return {
    number: row.number,
    title: row.title,
    titleZh: row.titleZh,
    url: row.url,
    day: row.day,
    merged: !!row.merged,
    category,
    categoryName: CATEGORY_NAME[category],
    features: hitFeatures(row, catalog),
    models: row.models.slice(),
    families: row.families.slice(),
  };
}

function sortRowsDesc(a, b) {
  if (a.day === b.day) return b.number - a.number;
  return a.day > b.day ? -1 : 1;
}

// queryPrs(state, {model, feature, category, days, limit, features}) →
//   { status, body }，与 community_prs.py 的 query_prs 返回 (status, body) 一致。
function queryPrs(state, opts) {
  opts = opts || {};
  let modelQ = String(opts.model || '').trim();
  let featureQ = String(opts.feature || '').trim();
  let categoryQ = String(opts.category || '').trim();
  if (!modelQ && !featureQ && !categoryQ) {
    return { status: 400, body: { error: 'model or feature is required' } };
  }

  const daysRaw = opts.days == null ? 30 : Number(opts.days);
  const limitRaw = opts.limit == null ? 10 : Number(opts.limit);
  const daysN = (daysRaw >= 1 && daysRaw <= 30) ? Math.trunc(daysRaw) : (daysRaw > 30 ? 30 : 1);
  const limitN = (limitRaw >= 1 && limitRaw <= 20) ? Math.trunc(limitRaw) : (limitRaw > 20 ? 20 : 1);

  const catalog = opts.features || loadFeatures();
  const todayStr = todayOf(state);
  const start = todayStr ? dayShift(todayStr, -(daysN - 1)) : '';
  let rows = collect(state);
  if (start && todayStr) {
    rows = rows.filter((r) => r.day && start <= r.day && r.day <= todayStr);
  }

  let matchedModel = null;
  let matchedFeature = null;
  let note = '';

  // 功能 / 性能 / 修复 / 其他是模型页上的词条，不是特性目录。
  if (featureQ && !categoryQ && Object.prototype.hasOwnProperty.call(CATEGORY_ALIAS, featureQ.toLowerCase())) {
    categoryQ = featureQ;
    featureQ = '';
  }
  const matchedCategory = categoryQ ? (CATEGORY_ALIAS[categoryQ.toLowerCase()] || '') : '';
  if (categoryQ && !matchedCategory) {
    note = '没有这个分类。模型页上的词条是修复、功能、性能、其他。';
  }

  let candidates = [];
  let ambiguous = false;
  if (modelQ) {
    const { group, many } = matchModel(groupsOf(state), modelQ);
    if (many.length) {
      ambiguous = true;
      candidates = many.map((g) => publicGroup(g));
    } else if (group === null) {
      rows = [];
    } else {
      matchedModel = publicGroup(group);
      const gid = matchedModel.id;
      rows = rows.filter((r) => r._groups.has(gid));
    }
  }
  if (featureQ && !ambiguous) {
    const { feature, many } = matchFeature(catalog, featureQ);
    if (feature === null && many.length) {
      ambiguous = true;
      candidates = many.map((f) => f.public());
      rows = [];
    } else if (feature === null) {
      note = '没有这个特性。功能、性能、修复是模型页上的分类，请用 category。';
      if (matchedModel === null) rows = [];
    } else {
      matchedFeature = feature.public();
      rows = rows.filter((r) => feature.pattern.test(`${r.title} ${r.titleZh}`));
    }
  }

  const scopedRows = rows.slice();
  if (matchedCategory && !ambiguous) {
    rows = rows.filter((r) => prCategory(r.title, r.titleZh, r.labels || []) === matchedCategory);
  }
  rows.sort(sortRowsDesc);
  if (ambiguous) rows = [];

  const body = {
    generatedAt: state && state.generatedAt !== undefined ? state.generatedAt : null,
    window: { start, end: todayStr, days: daysN },
    matched: { model: matchedModel, feature: matchedFeature, category: matchedCategory || null },
    ambiguous,
    candidates,
    items: rows.slice(0, limitN).map((r) => publicPr(r, catalog)),
  };

  // 性能栏只认标题里的性能词。同期命中特性目录的 PR 另附，分类仍按页面词条。
  if (matchedCategory === 'performance' && matchedFeature === null && !ambiguous) {
    const related = scopedRows
      .filter((r) => prCategory(r.title, r.titleZh, r.labels || []) !== 'performance' && hitFeatures(r, catalog).length > 0)
      .sort(sortRowsDesc);
    body.relatedFeatures = related.slice(0, limitN).map((r) => publicPr(r, catalog));
  }
  if (note) body.note = note;
  return { status: 200, body };
}

// dailyStats(state, days) → 近 N 天逐日「PR 合入 / 未合入」计数（社区状态柱状图），数字只来自快照。
function dailyStats(state, days) {
  const d = Math.max(1, Math.min(30, Math.trunc(Number(days) || 14)));
  const todayStr = todayOf(state);
  const start = todayStr ? dayShift(todayStr, -(d - 1)) : '';
  const items = [];
  for (let i = 0; i < d; i++) {
    const day = start ? dayShift(start, i) : '';
    items.push({ day, merged: 0, open: 0, total: 0 });
  }
  const byDay = {};
  items.forEach((b) => { byDay[b.day] = b; });
  for (const r of collect(state)) {
    if (r.day && byDay[r.day]) {
      byDay[r.day].total += 1;
      if (r.merged) byDay[r.day].merged += 1; else byDay[r.day].open += 1;
    }
  }
  return { start, end: todayStr, days: d, items };
}

// ---- 模型总览 / 模型详情 / 早报（对齐网页 app.js 的 renderModelBoard / renderModelDetail / renderBriefColumn） ----

const PR_CATEGORIES = [
  ['bugfix', '修复'],
  ['feature', '功能'],
  ['performance', '性能'],
  ['other', '其他'],
];

// modelsOf(state) → 模型全集：优先取快照 state.models（网页 renderModelBoard 的数据源），
// 旧快照没有该字段时回退 history.groups（剔除 platform）。
function modelsOf(state) {
  const raw = (state && Array.isArray(state.models)) ? state.models : [];
  const out = [];
  for (const m of raw) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
    const id = String(m.id || '');
    if (!id || id === 'platform') continue;
    out.push({ id, name: String(m.name || id), family: String(m.family || '') || '其他' });
  }
  if (out.length) return out;
  return groupsOf(state).map((g) => ({
    id: String(g.id || ''),
    name: String(g.name || ''),
    family: String(g.family || '') || '其他',
  }));
}

function communityOf(state) {
  return (state && typeof state.community === 'object' && state.community && !Array.isArray(state.community)) ? state.community : {};
}

// modelMergedRows(state, modelId) → 网页 modelRecords 同款：本月内已合入的 PR（landed 且 day >= month 的字符串口径）、
// 以及 progressAction=open/draft 或 state=open 的讨论中 PR（按 number 去重，先到先得）。
function modelMergedRows(state, modelId) {
  const month = typeof communityOf(state).month === 'string' ? communityOf(state).month : '';
  const group = groupsOf(state).find((g) => String(g.id || '') === modelId);
  const merged = [];
  const open = [];
  const seen = new Set();
  for (const bucket of (group && Array.isArray(group.days) ? group.days : [])) {
    if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) continue;
    const day = String(bucket.day || '');
    for (const item of (Array.isArray(bucket.items) ? bucket.items : [])) {
      if (!item || typeof item !== 'object' || Array.isArray(item) || item.kind !== 'pr') continue;
      const rawNumber = item.number;
      let number;
      if (typeof rawNumber === 'number') number = rawNumber;
      else if (typeof rawNumber === 'string' && /^-?\d+$/.test(rawNumber.trim())) number = parseInt(rawNumber.trim(), 10);
      else continue;
      if (!Number.isFinite(number) || !Number.isInteger(number)) continue;
      number = Math.trunc(number);
      if (seen.has(number)) continue;
      const landed = isMerged(item);
      if (landed && month && day && day < month) continue;
      seen.add(number);
      if (landed) merged.push(item);
      else if (item.progressAction === 'open' || item.progressAction === 'draft' || item.state === 'open') open.push(item);
    }
  }
  return { merged, open };
}

function monthMergedCount(state, modelId) {
  return modelMergedRows(state, modelId).merged.length;
}

function publicModelPr(item) {
  const category = prCategory(item.title || '', item.titleZh || '', labelsOf(item));
  return {
    number: item.number,
    title: String(item.title || ''),
    titleZh: String(item.titleZh || ''),
    url: String(item.url || ''),
    day: String(item.day || ''),
    merged: isMerged(item),
    progressAction: String(item.progressAction || ''),
    state: String(item.state || ''),
    category,
    categoryName: CATEGORY_NAME[category] || category,
  };
}

// modelDetail(state, modelId) → 单个模型的详情：四分类栏（修复/功能/性能/其他）+ 仍在讨论列表。
function modelDetail(state, modelId) {
  const models = modelsOf(state);
  const model = models.find((m) => m.id === modelId) || null;
  if (!model) return { found: false, error: '没有这个模型：' + modelId, model: null };
  const { merged, open } = modelMergedRows(state, modelId);
  const buckets = PR_CATEGORIES.map(([id, name]) => {
    const items = merged
      .filter((it) => prCategory(it.title || '', it.titleZh || '', labelsOf(it)) === id)
      .map((it) => publicModelPr(it));
    return { id, name, count: items.length, items };
  });
  return {
    generatedAt: state ? state.generatedAt : null,
    found: true,
    model,
    month: typeof communityOf(state).month === 'string' ? communityOf(state).month : '',
    mergedCount: merged.length,
    openCount: open.length,
    buckets,
    open: open.map((it) => publicModelPr(it)),
  };
}

// overview(state) → 模型家族分组 + 各家族模型卡片（社区日报「模型总览」），数字只来自快照。
function overview(state) {
  const models = modelsOf(state);
  const famMap = new Map();
  for (const m of models) {
    const fam = m.family || '其他';
    if (!famMap.has(fam)) famMap.set(fam, []);
    famMap.get(fam).push(Object.assign({}, m, { merged: monthMergedCount(state, m.id) }));
  }
  const community = communityOf(state);
  return {
    generatedAt: state ? state.generatedAt : null,
    today: (typeof community.today === 'string' && community.today) ? community.today : todayOf(state),
    month: typeof community.month === 'string' ? community.month : '',
    warnings: Array.isArray(state && state.warnings) ? state.warnings : [],
    families: Array.from(famMap, ([name, list]) => ({ name, count: list.length, models: list })),
    modelCount: models.length,
  };
}

// briefItemsOf(state, day) → 某一天的 PR/Issue 进展（按 kind:number 去重，合入优先、编号倒序），附家族。
function briefItemsOf(state, day) {
  const history = (state && typeof state.history === 'object' && state.history && !Array.isArray(state.history)) ? state.history : {};
  const groups = Array.isArray(history.groups) ? history.groups : [];
  const map = new Map();
  for (const group of groups) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    const gid = String(group.id || '');
    const family = String(group.family || '');
    const bucket = (Array.isArray(group.days) ? group.days : []).find((b) => b && typeof b === 'object' && !Array.isArray(b) && String(b.day || '') === day);
    if (!bucket) continue;
    for (const item of (Array.isArray(bucket.items) ? bucket.items : [])) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const key = String(item.kind || '') + ':' + item.number;
      if (!map.has(key)) {
        map.set(key, {
          kind: String(item.kind || ''),
          number: item.number,
          title: String(item.title || ''),
          titleZh: String(item.titleZh || ''),
          url: String(item.url || ''),
          merged: isMerged(item),
          progressAction: String(item.progressAction || ''),
          state: String(item.state || ''),
          families: [],
        });
      }
      const row = map.get(key);
      if (gid !== 'platform' && family && family !== '平台与通用' && !row.families.includes(family)) row.families.push(family);
    }
  }
  const rank = (it) => (it.kind === 'pr' && it.merged ? 0 : 1);
  return Array.from(map.values()).sort((a, b) => rank(a) - rank(b) || b.number - a.number);
}

// briefs(state) → 连续三天（今天/昨天/前天）的早报，与网页「早报」栏一致。
function briefs(state) {
  const community = communityOf(state);
  const todayStr = (typeof community.today === 'string' && community.today) ? community.today : todayOf(state);
  const days = todayStr ? [todayStr, dayShift(todayStr, -1), dayShift(todayStr, -2)] : [];
  const list = days.map((day) => {
    const items = briefItemsOf(state, day);
    return {
      day,
      mergedCount: items.filter((it) => it.kind === 'pr' && it.merged).length,
      total: items.length,
      items,
    };
  });
  return { generatedAt: state ? state.generatedAt : null, today: todayStr, days: list };
}

// ---- Issue 六宫格 / 特性目录页 / 人员流动与维护者统计 ----
// 快照里 community.activity / community.issues.categories / community.people 已是后端算好的统计，
// 这里原样暴露（数字只来自快照，不 client 自造）；Issue 条目与特性匹配条目则从 history.groups 收集。

const ISSUE_BOARD_ORDER = ['bugfix', 'feature', 'doc', 'performance', 'question', 'other'];
const ISSUE_LABEL = { bugfix: 'Bug', feature: 'Feature', performance: 'Perf', doc: 'Docs', question: 'Question', other: 'Other' };

function classifyIssue(item) {
  const text = `${item.title || ''} ${item.titleZh || ''} ${(item.labels || []).join(' ')}`;
  if (CAT_DOC.test(text)) return 'doc';
  if (CAT_BUG.test(text)) return 'bugfix';
  if (CAT_QUESTION.test(text)) return 'question';
  if (CAT_PERF.test(text)) return 'performance';
  if (CAT_FEATURE.test(text)) return 'feature';
  return 'other';
}

function collectIssues(state) {
  const history = (state && typeof state.history === 'object' && state.history && !Array.isArray(state.history))
    ? state.history : {};
  const groups = Array.isArray(history.groups) ? history.groups : [];
  const rows = new Map();
  for (const group of groups) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    const gid = String(group.id || '');
    const gname = String(group.name || '');
    const family = String(group.family || '');
    for (const bucket of (Array.isArray(group.days) ? group.days : [])) {
      if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) continue;
      const day = String(bucket.day || '');
      for (const item of (Array.isArray(bucket.items) ? bucket.items : [])) {
        if (!item || typeof item !== 'object' || Array.isArray(item) || item.kind !== 'issue') continue;
        const rawNumber = item.number;
        let number;
        if (typeof rawNumber === 'number') number = rawNumber;
        else if (typeof rawNumber === 'string' && /^-?\d+$/.test(rawNumber.trim())) number = parseInt(rawNumber.trim(), 10);
        else continue;
        if (!Number.isFinite(number) || !Number.isInteger(number)) continue;
        number = Math.trunc(number);
        let row = rows.get(number);
        if (row === undefined) {
          row = {
            number,
            title: String(item.title || ''),
            titleZh: String(item.titleZh || ''),
            url: String(item.url || ''),
            author: String(item.author || ''),
            createdAt: String(item.createdAt || ''),
            excerpt: String(item.excerpt || ''),
            excerptZh: String(item.excerptZh || ''),
            day,
            state: String(item.state || item.progressAction || ''),
            labels: labelsOf(item),
            models: [],
            families: [],
          };
          rows.set(number, row);
        } else if (day && (!row.day || day > row.day)) row.day = day;
        if (gid !== 'platform' && gname && !row.models.includes(gname)) row.models.push(gname);
        if (gid !== 'platform' && family && family !== '平台与通用' && !row.families.includes(family)) row.families.push(family);
      }
    }
  }
  return Array.from(rows.values());
}

function shanghaiDate(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return String(iso || '').slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(t);
}

function isOpenIssue(it) {
  const s = String(it.state || '').toLowerCase();
  if (s === 'closed') return false;
  return true; // open / 空 → 视为开放
}

function publicIssue(it) {
  const cat = classifyIssue(it);
  return {
    number: it.number,
    title: it.title,
    titleZh: it.titleZh,
    url: it.url,
    author: it.author,
    day: it.day,
    createdAt: it.createdAt,
    category: cat,
    categoryName: ISSUE_LABEL[cat] || cat,
    models: it.models.slice(),
    families: it.families.slice(),
  };
}

// issueBoard(state, {query}) → 六宫格：六类 Issue 的 本月数 / 开放数 / 条目（本月或按 query 跨类检索）。
function issueBoard(state, opts) {
  opts = opts || {};
  const community = (state && typeof state.community === 'object' && state.community && !Array.isArray(state.community))
    ? state.community : {};
  const snapCategories = Array.isArray(community.issues && community.issues.categories) ? community.issues.categories : [];
  const month = typeof community.month === 'string' ? community.month : '';
  const issues = collectIssues(state);
  const query = String(opts.query || '').trim().toLowerCase();

  const matches = (it) => {
    if (!query) return true;
    const hay = `${it.number} ${it.title || ''} ${it.titleZh || ''} ${it.excerpt || ''} ${it.excerptZh || ''} ${it.author || ''}`.toLowerCase();
    return hay.indexOf(query) >= 0;
  };

  const categories = ISSUE_BOARD_ORDER.map((id) => {
    const snap = snapCategories.find((c) => c && c.id === id) || null;
    const pool = issues.filter((it) => classifyIssue(it) === id);
    const monthPool = pool.filter((it) => {
      if (!month) return true;
      return shanghaiDate(it.createdAt).slice(0, 7) === month.slice(0, 7);
    });
    return {
      id,
      name: ISSUE_LABEL[id] || id,
      month: snap ? snap.month : monthPool.length,
      open: snap ? snap.open : pool.filter((it) => isOpenIssue(it)).length,
      entries: (query ? pool.filter(matches) : monthPool)
        .sort((a, b) => String(b.createdAt || b.day || '').localeCompare(String(a.createdAt || a.day || '')))
        .slice(0, 200)
        .map((it) => publicIssue(it)),
    };
  });
  return { generatedAt: state ? state.generatedAt : null, month, query, categories };
}

// uniqueHistory(state) → 全部 PR + Issue（去重，附 models/families），供特性目录匹配与条目展示。
function uniqueHistory(state) {
  const history = (state && typeof state.history === 'object' && state.history && !Array.isArray(state.history))
    ? state.history : {};
  const groups = Array.isArray(history.groups) ? history.groups : [];
  const map = new Map();
  for (const group of groups) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    const gid = String(group.id || '');
    const gname = String(group.name || '');
    const family = String(group.family || '');
    for (const bucket of (Array.isArray(group.days) ? group.days : [])) {
      if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) continue;
      const day = String(bucket.day || '');
      for (const item of (Array.isArray(bucket.items) ? bucket.items : [])) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const kind = String(item.kind || '');
        if (kind !== 'pr' && kind !== 'issue') continue;
        const key = kind + ':' + item.number;
        if (!map.has(key)) {
          map.set(key, {
            kind, number: item.number, title: String(item.title || ''), titleZh: String(item.titleZh || ''),
            url: String(item.url || ''), day, author: String(item.author || ''),
            createdAt: String(item.createdAt || ''), state: String(item.state || item.progressAction || ''),
            labels: labelsOf(item), models: [], families: [],
          });
        }
        const row = map.get(key);
        if (day && (!row.day || day > row.day)) row.day = day;
        if (gid !== 'platform' && gname && !row.models.includes(gname)) row.models.push(gname);
        if (gid !== 'platform' && family && family !== '平台与通用' && !row.families.includes(family)) row.families.push(family);
      }
    }
  }
  return Array.from(map.values());
}

function publicHistoryItem(it) {
  return {
    kind: it.kind, number: it.number, title: it.title, titleZh: it.titleZh, url: it.url,
    day: it.day, author: it.author, createdAt: it.createdAt,
    models: it.models.slice(), families: it.families.slice(),
  };
}

// loadFeatureCatalog() → 特性目录（vm 加载 features.js，保留 分组 / 中英 / doc 链接 / 原理 / 正则 / 图解）。
function loadFeatureCatalog() {
  const src = fs.readFileSync(FEATURES_JS, 'utf8');
  const vm = require('vm');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  const cat = sandbox.window.FEATURE_CATALOG || [];
  return cat.map((group) => ({
    name: String(group.name || ''),
    items: (Array.isArray(group.items) ? group.items : []).map((f) => ({
      id: String(f.id || ''),
      title: String(f.title || ''),
      english: String(f.english || ''),
      doc: String(f.doc || ''),
      principle: String(f.principle || ''),
      pattern: f.pattern && typeof f.pattern === 'object' ? { source: String(f.pattern.source || ''), flags: String(f.pattern.flags || '') } : null,
      diagram: f.diagram || null,
    })),
  }));
}

// loadPrinciples() → 原理解读目录（vm 加载 principles.js，保留 window.FEATURE_PRINCIPLES 的 plain 内容）。
function loadPrinciples() {
  const src = fs.readFileSync(PRINCIPLES_JS, 'utf8');
  const vm = require('vm');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.FEATURE_PRINCIPLES || {};
}

// ---- 原理图结构化场景（对齐 frontend/community-daily/principles.js 的 SCENES 具名图） ----
// 面板只认结构化的 title/hint/nodes/tokens/steps/caption，不接受 HTML；这里在 engine 侧求值
// SCENES 场景函数并把产物解析成纯文本结构（节点/箭头/令牌/步骤/说明），避免面板重复实现场景逻辑。
let _sceneFnsCache; // undefined = 未加载哨兵；null 表示加载失败（不再重试），对象为成功缓存
function loadSceneFns() {
  if (_sceneFnsCache !== undefined) return _sceneFnsCache;
  try {
    const src = fs.readFileSync(PRINCIPLES_JS, 'utf8');
    const vm = require('vm');
    const sandbox = { window: {}, console };
    vm.createContext(sandbox);
    vm.runInContext(src + '\n;window.__SCENES__ = SCENES;', sandbox);
    _sceneFnsCache = sandbox.window.__SCENES__ || null;
  } catch (e) {
    _sceneFnsCache = null;
  }
  return _sceneFnsCache;
}

function stripTags(text) {
  return String(text == null ? '' : text)
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// sceneVisual(entry) → 具名场景（entry.scene）的结构化描述；无具名场景返回 null。
// 顺序：flow 节点/箭头 → NPU 色块 → PP 两段 → token 令牌 → cp 步骤 → 说明文字。
function sceneVisual(entry) {
  if (!entry || !entry.scene) return null;
  const fns = loadSceneFns();
  const draw = (fns && (fns[entry.scene] || fns.flow)) || null;
  let html = '';
  if (draw) { try { html = String(draw(entry) || ''); } catch (e) { html = ''; } }
  if (!html) return null;
  const head = /<div class="scene-top"><strong>([\s\S]*?)<\/strong><span>([\s\S]*?)<\/span><\/div>/.exec(html);
  const out = {
    scene: entry.scene,
    title: head ? stripTags(head[1]) : '',
    hint: head ? stripTags(head[2]) : '',
    nodes: [],
    tokens: [],
    steps: [],
    caption: '',
  };
  // flow 节点 + 箭头（保持顺序；箭头标签挂在后面那个节点上）
  const flowRe = /<div class="flow-node([^"]*)"[^>]*><b>([\s\S]*?)<\/b><small>([\s\S]*?)<\/small><\/div>|<span class="flow-arrow">([\s\S]*?)<\/span>/g;
  let fm, prevArrow = '';
  while ((fm = flowRe.exec(html))) {
    if (fm[1] !== undefined) {
      out.nodes.push({ label: stripTags(fm[2]), sub: stripTags(fm[3]), arrow: prevArrow, tone: /replay/.test(fm[1]) ? 'replay' : '' });
      prevArrow = '';
    } else {
      prevArrow = stripTags(fm[4]);
    }
  }
  // NPU 色块（tp/dp/ep/eplb 等）
  if (!out.nodes.length) {
    const npuRe = /<div class="npu([^"]*)"[^>]*><b>([\s\S]*?)<\/b><small>([\s\S]*?)<\/small>/g;
    let nm;
    while ((nm = npuRe.exec(html))) {
      out.nodes.push({ label: stripTags(nm[2]), sub: stripTags(nm[3]), arrow: '', tone: /hot/.test(nm[1]) ? 'hot' : '' });
    }
  }
  // PP 两段（pp 场景）
  if (!out.nodes.length) {
    const ppRe = /<div class="pp-rank"><b>([\s\S]*?)<\/b><small>([\s\S]*?)<\/small><em>([\s\S]*?)<\/em><\/div>/g;
    let pm;
    while ((pm = ppRe.exec(html))) {
      const em = stripTags(pm[3]);
      out.nodes.push({ label: stripTags(pm[1]), sub: em ? stripTags(pm[2]) + ' · ' + em : stripTags(pm[2]), arrow: '' });
    }
  }
  // 投机 token（spec 场景）
  const tokRe = /<span class="token (ok|bad|drop)">([^<]*)<\/span>/g;
  let tm;
  while ((tm = tokRe.exec(html))) out.tokens.push({ label: stripTags(tm[2]), tone: tm[1] });
  // 上下文并行步骤（cp 场景）
  const stepRe = /<li>\s*<b>([\s\S]*?)<\/b>\s*<p>([\s\S]*?)<\/p>/g;
  let sm;
  while ((sm = stepRe.exec(html))) out.steps.push({ title: stripTags(sm[1]), text: stripTags(sm[2]) });
  // 说明（scene-caption 或 comm-line 的 em）
  const capRe = /<p class="scene-caption">([\s\S]*?)<\/p>/.exec(html);
  if (capRe) out.caption = stripTags(capRe[1]);
  else {
    const commRe = /class="comm-line"[\s\S]*?<em>([\s\S]*?)<\/em>/.exec(html);
    if (commRe) out.caption = stripTags(commRe[1]);
  }
  return out;
}

// featureCatalog(state) → 特性目录页：分组特性 + 每条特性的命中 PR/Issue（全量 matched 供家族过滤与详情，
// recent 保留近 40 条；hasPrinciple 标记是否有原理解读）。Graph Mode 等计数只来自快照匹配。
function featureCatalog(state) {
  const catalog = loadFeatureCatalog();
  const principles = loadPrinciples();
  const all = uniqueHistory(state);
  const textOf = (it) => `${it.title || ''} ${it.titleZh || ''}`;
  const groups = catalog.map((group) => ({
    name: group.name,
    items: group.items.map((f) => {
      let re = null;
      try { re = new RegExp(f.pattern.source, f.pattern.flags.indexOf('i') >= 0 ? 'i' : ''); } catch (e) { re = /$a/; }
      const matched = all.filter((it) => re.test(textOf(it)));
      const sorted = matched.slice().sort((a, b) => String(b.day || '').localeCompare(String(a.day || '')));
      return {
        id: f.id, title: f.title, english: f.english, doc: f.doc, principle: f.principle, diagram: f.diagram,
        hasPrinciple: Object.prototype.hasOwnProperty.call(principles, f.id),
        matchedCount: matched.length,
        matched: sorted.slice(0, 500).map((it) => publicHistoryItem(it)),
        recent: sorted.slice(0, 40).map((it) => publicHistoryItem(it)),
      };
    }),
  }));
  return { generatedAt: state ? state.generatedAt : null, groups };
}

// featurePrinciple(state, id) → 单条特性的原理解读（原理图场景 / 段落 / 要点 / 支持矩阵 / 对照 / 启用 / 注意 / 依据）。
function featurePrinciple(state, id) {
  const catalog = loadFeatureCatalog();
  let feature = null;
  for (const group of catalog) {
    const found = (group.items || []).find((f) => f.id === id);
    if (found) { feature = found; break; }
  }
  const entry = loadPrinciples()[id] || null;
  return {
    generatedAt: state ? state.generatedAt : null,
    feature: feature ? { id: feature.id, title: feature.title, english: feature.english, doc: feature.doc, principle: feature.principle } : null,
    entry: entry ? Object.assign({}, entry, { visual: sceneVisual(entry) }) : null,
  };
}

// status(state) → 社区状态页：PR/Issue 统计卡 + 近 14 天柱状 + 人员流动 / 维护者 / 提交者（数字只来自快照）。
function status(state) {
  const community = (state && typeof state.community === 'object' && state.community && !Array.isArray(state.community))
    ? state.community : {};
  const activity = (community.activity && typeof community.activity === 'object' && !Array.isArray(community.activity))
    ? community.activity : {};
  const issues = (community.issues && typeof community.issues === 'object' && !Array.isArray(community.issues))
    ? community.issues : {};
  const people = (community.people && typeof community.people === 'object' && !Array.isArray(community.people))
    ? community.people : {};
  return sanitize({
    today: typeof community.today === 'string' ? community.today : '',
    month: typeof community.month === 'string' ? community.month : '',
    activity: {
      prMerged: activity.prMerged || null,
      issuesOpened: activity.issuesOpened || null,
      previousWeekMerges: activity.previousWeekMerges != null ? activity.previousWeekMerges : null,
      previousWeekIssues: activity.previousWeekIssues != null ? activity.previousWeekIssues : null,
      prDaily: Array.isArray(activity.prDaily) ? activity.prDaily : [],
      issueDaily: Array.isArray(activity.issueDaily) ? activity.issueDaily : [],
    },
    issueCategories: Array.isArray(issues.categories) ? issues.categories : [],
    people: {
      activeWeek: people.activeWeek != null ? people.activeWeek : null,
      activePrevious: people.activePrevious != null ? people.activePrevious : null,
      joined: Array.isArray(people.joined) ? people.joined : [],
      quiet: Array.isArray(people.quiet) ? people.quiet : [],
      maintainers: Array.isArray(people.maintainers) ? people.maintainers : [],
      committers: Array.isArray(people.committers) ? people.committers : [],
    },
  });
}

module.exports = {
  fetchSnapshot, loadFeatures, queryPrs, dailyStats, overview, prCategory, sanitize,
  issueBoard, featureCatalog, status, collectIssues, classifyIssue, uniqueHistory, loadFeatureCatalog,
  modelsOf, modelDetail, briefs, featurePrinciple, loadPrinciples,
};
