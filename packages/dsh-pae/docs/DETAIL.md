# 昇腾负载分析平台（Ascend workload analysis）

在 DeepSeek Harness 内部直接分析昇腾 NPU 负载，原始 Profiling / trace 文件不出本机。

## 能力

- **AI 负载分析**：挂载本机昇腾 Profiling 目录，解析模型分层、算子耗时条带、统计表（含 19 个利用率列，全量排序后截 400 组）、Hot ops、集合通信、多卡对比、Host 接口耗时。
- **显存 / KV Cache**：按模型（联网读 ModelScope 真实权重）估算每卡 KV Cache / 权重 / 并发，展示 KPI、显存构成、权重分片与预算链。
- **调度仿真**：读 aisbench 请求分布图（Plotly HTML）与 vllm-ascend 服务化日志，仿真 TTFT / TPOT / E2EL / 吞吐 / 并发，支持 PD 分离双节点与基线对比。
- **Host 分析**：解析 ftrace / perf script / tracing JSON / gzip / zip，给出线程 TopN 与运行 / 抢占 / 受限 / 中断 / 上下文切换 / CPU 迁移统计。
- **社区日报**：查询 vLLM-Ascend 社区 PR 快照（模型 / 特性 / 分类 / 天数过滤）。
- **模型结构**：vllm-model-visualize 算子路径 / 卡片 / 检索，只读。
- **工作台数据组**：多数据组 + 源挂载（Profiling 目录、服务化日志、请求分布图、实测结果、Host 文件），同一时间一组生效。

## 界面

安装后在 DSH 客户端左侧边栏出现「AI 负载分析平台」入口，主区为六模块看板（显存/KV、Host 分析、调度仿真、AI 负载分析、社区日报、模型结构），全部数字来自本机引擎计算。

对话侧另注册 13 个 `pae_*` 工具，可让 DSH agent 直接调用。

## 安装形态

本包是 DSH bundle（`@local/dsh-pae`）。它依赖同目录树内的计算内核 `packages/engine` 与前端源码 `frontend/`，因此**必须从本分发目录内的 `packages/dsh-pae` 安装**（见分发根目录 README.md 的安装步骤），不能单独拷走 `packages/dsh-pae`。

## 限制

- 图表 PNG 文件卡片依赖 Python（Pillow）；未找到 Python 时仅图表缺失，数值与 GUI 看板不受影响。可用环境变量 `PAE_PYTHON` 指定解释器。
- 显存按模型联网读 ModelScope 权重、社区日报联网拉快照；离线时这两项明确报错，不伪造数值。
- 数据组状态保存在 `$PAE_DATA_DIR/groups.json`（默认 `~/.pae`）。
