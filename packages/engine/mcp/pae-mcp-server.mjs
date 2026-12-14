#!/usr/bin/env node
// pae-mcp-server.mjs —— @pae/engine 的 MCP 示例服务器（对外联动参考）。
// 把内核能力以 MCP 工具形式暴露，任何支持 MCP 的客户端都能复用显存/模型结构/社区日报查询。
// 用法：node mcp/pae-mcp-server.mjs   （stdio 传输，JSON-RPC 2.0）
import { createRequire } from 'node:module';
import readline from 'node:readline';
const require = createRequire(import.meta.url);
const engine = require('../src/index.js');

const TOOLS = [
  { name: 'pae_memory_catalog', description: '列出内置可选模型名（供显存估算）', inputSchema: { type: 'object', properties: {} } },
  { name: 'pae_model_structure_catalog', description: '列出 8 个 vLLM-Ascend 模型族', inputSchema: { type: 'object', properties: {} } },
  { name: 'pae_model_structure', description: '查询某模型的算子路径（层段/配方/首尾）', inputSchema: { type: 'object', properties: { model: { type: 'string' } }, required: ['model'] } },
  { name: 'pae_group_list', description: '列出工作台数据组', inputSchema: { type: 'object', properties: {} } },
  { name: 'pae_community_daily', description: '社区日报 PR 查询（分类/天数/条数）', inputSchema: { type: 'object', properties: { category: { type: 'string' }, days: { type: 'number' }, limit: { type: 'number' } } } },
];

function textResult(obj) { return { content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] } }

function call(name, args) {
  args = args || {};
  switch (name) {
    case 'pae_memory_catalog':
      return textResult(engine.memory.catalog().map((m) => ({ name: m.name, family: m.family })));
    case 'pae_model_structure_catalog':
      return textResult(engine.structure.catalog().map((m) => ({ id: m.id, label: m.label, layers: m.layerCount })));
    case 'pae_model_structure':
      return textResult(engine.structure.structure(String(args.model)));
    case 'pae_group_list':
      return textResult(engine.group.list());
    case 'pae_community_daily':
      return engine.community.fetchSnapshot().then((snap) => {
        const r = engine.community.queryPrs(snap, { category: args.category, days: args.days, limit: args.limit });
        return textResult(r.body);
      });
    default:
      return textResult({ error: 'unknown tool ' + name });
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
const respond = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');

rl.on('line', (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch (e) { return; }
  if (!msg || msg.jsonrpc !== '2.0') return;
  const id = msg.id;
  try {
    if (msg.method === 'initialize') {
      respond(id, { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'pae-engine', version: '0.2.0' } });
    } else if (msg.method === 'tools/list') {
      respond(id, { tools: TOOLS });
    } else if (msg.method === 'tools/call') {
      Promise.resolve(call(msg.params && msg.params.name, msg.params && msg.params.arguments))
        .then((res) => respond(id, res))
        .catch((e) => respond(id, textResult({ error: String((e && e.message) || e) })));
    } else if (msg.method === 'notifications/initialized') {
      // 无响应（notification）
    } else {
      respond(id, textResult({ error: 'method not supported: ' + msg.method }));
    }
  } catch (e) {
    respond(id, textResult({ error: String((e && e.message) || e) }));
  }
});