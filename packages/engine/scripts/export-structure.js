#!/usr/bin/env node
// export-structure.js —— 算子路径导出 CLI（@pae/engine 的对外命令行入口）。
// 用法：node export-structure.js [outDir]
//   把每个模型族的算子路径（structure：层段/去重配方/首尾）+ 每层段全图场景（节点/边/框/残差）
//   落盘为 JSON。数字、算子名、形状只来自手写数据文件，不读 Profiling 耗时。
'use strict';

const path = require('path');
const fs = require('fs');
const { structure } = require('../src/index.js');

const outDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '..', '..', '..', 'tmp', 'structure-export');
fs.mkdirSync(outDir, { recursive: true });

const catalog = structure.catalog();
const written = [];
for (const m of catalog) {
  const doc = structure.structure(m.id);
  const sFile = path.join(outDir, m.id + '.structure.json');
  fs.writeFileSync(sFile, JSON.stringify(doc, null, 2) + '\n');

  const scenes = (m.sections || []).map((_s, i) => structure.graphScene(m.id, null, { section: i }));
  const gFile = path.join(outDir, m.id + '.graph.json');
  fs.writeFileSync(gFile, JSON.stringify(scenes, null, 2) + '\n');

  written.push({ id: m.id, layers: m.layerCount, sections: m.sections.length, structure: sFile, graph: gFile });
}

const idx = path.join(outDir, 'index.json');
fs.writeFileSync(idx, JSON.stringify(written, null, 2) + '\n');
console.log('exported ' + written.length + ' model families to ' + outDir);
written.forEach((w) => console.log('  ' + w.id + '  ' + w.layers + 'L · ' + w.sections + ' sections'));