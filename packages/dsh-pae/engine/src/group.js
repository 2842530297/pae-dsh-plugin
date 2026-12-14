// group.js —— 数据组状态持久化（工作台「数据组」的 Node 版）。
// 状态文件：$PAE_DATA_DIR/groups.json（PAE_DATA_DIR 默认 ~/.pae），记录多组及其挂载的源路径。
// 每组 sources：{ profilingDir, schedLog, schedPlot, schedStats, hostFile, schedLogP, schedLogD, pdMode }
'use strict';

// 允许挂载的来源键：只存本机路径/部署形态引用，不上传、不复制、不删除原文件。
// 旧 JSON（仅前 5 个键）读入时原样保留，不重置任何既存来源。
const SOURCE_KEYS = ['profilingDir', 'schedLog', 'schedPlot', 'schedStats', 'hostFile', 'schedLogP', 'schedLogD', 'pdMode'];

const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');

function dataDir() {
  return process.env.PAE_DATA_DIR || path.join(os.homedir(), '.pae');
}
function statePath() {
  return path.join(dataDir(), 'groups.json');
}
function emptyState() {
  return { groups: [], activeId: null, updatedAt: null };
}
function readState() {
  try {
    const raw = JSON.parse(fs.readFileSync(statePath(), 'utf8'));
    if (raw && Array.isArray(raw.groups)) return raw;
  } catch (e) { /* 首次或损坏 */ }
  return emptyState();
}
function writeState(s) {
  fs.mkdirSync(dataDir(), { recursive: true });
  s.updatedAt = new Date().toISOString();
  const tmp = statePath() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2));
  fs.renameSync(tmp, statePath());
}
function id() {
  return crypto.randomBytes(4).toString('hex');
}

function list() {
  return readState();
}
function getActive() {
  const s = readState();
  return (s.groups || []).find((g) => g.id === s.activeId) || null;
}
function create(name) {
  const s = readState();
  const g = { id: id(), name: String(name || '未命名数据组'), sources: {}, createdAt: new Date().toISOString() };
  s.groups.push(g);
  s.activeId = g.id;
  writeState(s);
  return { ok: true, group: g, state: s };
}
function switchGroup(gid) {
  const s = readState();
  if (!s.groups.some((g) => g.id === gid)) return { error: '数据组不存在: ' + gid, phase: 'group' };
  s.activeId = gid;
  writeState(s);
  return { ok: true, group: s.groups.find((g) => g.id === gid), state: s };
}
function remove(gid) {
  const s = readState();
  const i = s.groups.findIndex((g) => g.id === gid);
  if (i < 0) return { error: '数据组不存在: ' + gid, phase: 'group' };
  s.groups.splice(i, 1);
  // 移除当前组后选中剩余最后一组（网页 group.js remove 同口径）
  if (s.activeId === gid) s.activeId = s.groups.length ? s.groups[s.groups.length - 1].id : null;
  writeState(s);
  return { ok: true, state: s };
}
function rename(gid, name) {
  const s = readState();
  const g = s.groups.find((x) => x.id === gid);
  if (!g) return { error: '数据组不存在: ' + gid, phase: 'group' };
  const nm = String(name == null ? '' : name).trim();
  if (!nm) return { error: '数据组名称不能为空', phase: 'arg' };
  g.name = nm.slice(0, 60);
  writeState(s);
  return { ok: true, group: g, state: s };
}
function setSource(gid, key, value) {
  return setSources(gid, { [key]: value });
}
// 多键一次落盘（工作台 PD 混部/分离配置等）：先校验键，再统一写文件，避免半套状态。
function setSources(gid, patch) {
  const s = readState();
  const g = s.groups.find((x) => x.id === gid);
  if (!g) return { error: '数据组不存在: ' + gid, phase: 'group' };
  const entries = Object.entries(patch || {});
  for (const [key] of entries) {
    if (SOURCE_KEYS.indexOf(key) < 0) return { error: '未知来源键: ' + key, phase: 'arg' };
  }
  for (const [key, value] of entries) {
    if (value === null || value === undefined) delete g.sources[key];
    else g.sources[key] = value;
  }
  writeState(s);
  return { ok: true, group: g, state: s };
}

module.exports = { list, getActive, create, switchGroup, remove, rename, setSource, setSources, dataDir, statePath, SOURCE_KEYS };