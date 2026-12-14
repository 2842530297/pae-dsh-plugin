# 昇腾负载分析平台 · DeepSeek Harness 插件（dsh-pae）

在 DeepSeek Harness 内部直接分析昇腾 NPU 负载：原始 Profiling / trace 文件只在本地解析，**不上传**。

## 能力

- **AI 负载分析**：挂载本机昇腾 Profiling 目录，解析模型分层、算子耗时条带、统计表（19 个利用率列）、Hot ops、集合通信、多卡对比、Host 接口耗时
- **显存 / KV Cache**：按模型估算每卡 KV Cache / 权重 / 并发，展示 KPI、显存构成、权重分片与预算链
- **调度仿真**：读 aisbench 请求分布图与 vllm-ascend 服务化日志，仿真 TTFT / TPOT / E2EL / 吞吐 / 并发，支持 PD 分离双节点与基线对比
- **Host 分析**：解析 ftrace / perf script / tracing JSON / gzip / zip，给出线程 TopN 与运行 / 抢占 / 受限 / 中断 / 上下文切换 / CPU 迁移统计
- **社区日报**：查询 vLLM-Ascend 社区 PR 快照（模型 / 特性 / 分类 / 天数过滤）
- **模型结构**：vllm-model-visualize 算子路径 / 卡片 / 检索（只读）
- **工作台数据组**：多数据组 + 源挂载（Profiling 目录、服务化日志、请求分布图、实测结果、Host 文件）

安装后在 DSH 客户端左侧边栏出现「AI 负载分析平台」入口，主区为六模块看板；对话侧另有 13 个 `pae_*` 工具可直接调用。

## 安装（DSH 插件市场）

1. 在 DSH 中打开 **Plugins → 实验性插件**，开启 **Custom plugin indexes**（自定义插件索引）
2. 切到 **Discover（发现）** 标签，**Add index source**（添加索引源），输入本仓库地址：`https://github.com/2842530297/pae-dsh-plugin`
3. 在列表中找到「昇腾负载分析平台」并 **Install**

> 也可以直接在 Plugins 页 **Add plugin** 选择本仓库的 `packages/dsh-pae` 目录（本地安装形态）。

## 环境要求

- DSH `>= 0.3.0-rc.1`（bundle 的 `engines.dsh` 范围）
- 图表 PNG 文件卡片依赖 Python（Pillow）：优先 `PAE_PYTHON` 环境变量，其次 PATH 上的 `python`。GUI 看板用 React/SVG 绘制，**不依赖 Python**；找不到 Python 仅对话侧图表文件缺失
- 数据组状态默认存 `~/.pae/groups.json`，可用环境变量 `PAE_DATA_DIR` 改位置

## 目录结构

```
packages/
├─ dsh-pae/         DSH bundle（安装目标，自包含：含 engine 内核 + frontend 纯计算源码）
└─ engine/          计算内核源码（memory / host / scheduler / profiling / group / community / structure）
frontend/           浏览器纯计算源码（8.7 MiB，内核复用）
skills/             5 个 pae-* skill（可选，拷到 ~/.dsh/skills/ 自动发现）
```

## 开发

- 内核：`packages/engine/src/`（Node 双挂载，框架无关）
- bundle：`packages/dsh-pae/`（Host `index.js` + 客户端 `client.js` + `cordis.patch.yml`）
- 修改 `packages/engine` 或 `frontend` 源码后，需同步到 `packages/dsh-pae/engine`、`packages/dsh-pae/frontend`（Git 源安装取 bundle 内副本），再发布新版本

## 隐私

原始 Profiling / trace 文件只在安装插件的主机本地解析，不离开本机。显存按模型联网读 ModelScope 权重、社区日报联网拉快照；离线时这两项明确报错，不伪造数值。

## License

MIT
