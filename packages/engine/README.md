# @pae/engine

AI 可视化负载分析平台（Pae-agent-platform）的计算内核，框架无关（Node 双挂载），供 DSH bundle 与 MCP 复用。

六引擎：`memory`（显存/KV）、`host`（Host CPU trace）、`scheduler`（请求调度仿真）、`profiling`（昇腾 Profiling）、`group`（数据组）、`community`（社区日报）、`structure`（模型结构）。

## 用法

```js
const { memory, structure, community, group } = require('@pae/engine');

memory.catalog();                 // 内置模型目录
structure.catalog();              // 8 个模型族
structure.structure('glm5');      // 算子路径（层段/配方/首尾）
structure.graphScene('glm5');     // 全图场景（节点/边/框/残差，逐边分类）
community.fetchSnapshot();        // 社区日报快照（多镜像回退）
group.list();                     // 数据组
```

## CLI

```bash
node scripts/export-structure.js [outDir]   # 算子路径 + 全图场景导出 JSON
# 或经 npm bin：
pae-structure-export [outDir]
```

## MCP

`mcp/pae-mcp-server.mjs` 是 stdio MCP 示例服务器，把 `memory/community/structure/group` 以工具形式暴露给任意 MCP 客户端：

```bash
node mcp/pae-mcp-server.mjs
```

## 数据口径

数字 / GiB / 时延 / 算子名只来自引擎返回；原始 Profiling / trace 文件不出本机；ModelScope 权重与社区快照联网失败时显式报错，不回退伪造数值。
