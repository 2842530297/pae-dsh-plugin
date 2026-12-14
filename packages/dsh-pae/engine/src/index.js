// @pae/engine —— AI可视化负载分析平台计算内核（框架无关）。
// 只依赖原 frontend 下的纯计算引擎（Node 双挂载），浏览器 UI 层不参与。
'use strict';

module.exports = {
  memory: require('./memory'),
  host: require('./host'),
  scheduler: require('./scheduler'),
  profiling: require('./profiling'),
  group: require('./group'),
  community: require('./community'),
  structure: require('./structure'),
};