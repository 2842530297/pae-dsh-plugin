---
name: pae-scheduler
description: vllm-ascend 请求调度仿真 what-if。用户问调度、排队、TTFT、TPOT、mnbt、mns、吞吐、并发、PD 分离/混部时使用。数字只能来自 pae_scheduler_simulate 返回，不要编造时延。
---

# 调度仿真

用 vllm-ascend 请求调度仿真引擎做 what-if：给定 aisbench 请求分布图（Plotly HTML），调节 max-num-batched-tokens / max-num-seqs / KV 等参数，看 TTFT / TPOT / E2EL / 吞吐 / 并发变化。结果附「指标对比 + 并发曲线 + KV 使用率 + TTFT/TPOT 直方图」。

## 工具

`pae_scheduler_simulate`：
- 必填 `plot_path`（aisbench 请求分布图 Plotly HTML），或先 `pae_group_mount` 挂载 `sched_plot` 到当前数据组后省略。
- 可选 `log_path`（服务化启动日志，填 mnbt/mns/mml/kv 等参数基线）与 `stats_path`（实测结果，锚定 TTFT/TPOT）。
- 可选 `log_path_p` / `log_path_d`：PD 分离时分别挂 P 节点（prefill）与 D 节点（decode）启动日志，返回里 `baseline` 带 `{p, d, disagg}`，`baselineP`/`baselineD` 分开给参数基准。
- 可覆盖参数：mnbt/mns/mml/kv_tokens/block_size/chunked/policy/prefix_cache/mode/rate/client_c/req_num/isl/osl。
- 返回：source（nRequests/日志/实测/PD 双节点）、assumptions（isl/lam/C0）、params（实际参数）、steps（run/wait/preempt/nPre/nDec/free 随时间）、ttfts/tpots（分布）、metrics（ttftMean/tpotMean/e2eMean/P50/P90/P99/throughput/done/preempts）。

## 并发口径（别混）

- `max_num_seqs`（mns）= **服务端**调度器 RUNNING 队列上限（`num_running >= mns → break`），实际并发 = min(mns, KV 能驻留的请求数)。
- `client_c`（= aisbench `-c` / batch_size）= **客户端**在途请求信号量上限。关系：客户端在途 = 服务端 RUNNING + 服务端 WAITING。
- 闭环下拉低 mns：在途不变（贴 -c）、RUNNING 压到 mns、差额进 WAITING —— mns 的真实作用是排队/时延/吞吐，不是让客户端并发曲线下降。

## PD 分离 vs PD 混部

- **混部**：一份日志、一套 mnbt/mns、一张 NPU 图。每步先 RUNNING 各 1 个 decode token（保 TPOT），剩余 mnbt 收 WAITING 的 prefill（保 TTFT）；昇腾 `max_num_partial_prefills=1`，leftover 不够整段 ISL 就等。
- **分离**：P 实例 + D 实例两套引擎、两份 mnbt/mns，中间 KV 传输（kv_producer=P、kv_consumer=D）。P 主导 TTFT，D 主导 TPOT。改 P 不直接改 D 的 decode batch；耦合在 KV 是否及时送到。
- **平台现状**：`pae_scheduler_simulate` 仍是单一混部引擎。PD 分离时 P/D 并行策略、mnbt、mns 应分开读 `baselineP`/`baselineD`；给出的 TTFT/TPOT 只是统一引擎视角，建议 TTFT 看 P、TPOT 看 D，不要把混部 Δ 当成分离压测结果。

## 参数速查（给建议时）

| 旋钮 | 调度 | TTFT | TPOT |
|---|---|---|---|
| mns 下降且卡住 RUNNING | decode batch 变瘦，leftover 变大 | 往往变差 | 往往变好，但混入更长 prefill 可能把 decode 步拉长，**不保证单调** |
| mnbt 增大 | 一步能喂更长 prefill | 排队缩短时变好 | 混跑步可能变长 |
| mnbt < 最长 ISL 且不能切块 | 长请求进不去 | 停滞/尾部极差 | 无意义 |
| KV / mml 不够 | 抢占重算 | 尾部恶化 | 抖动 |

- `chunked_prefill` 关闭后超预算新请求直接 break 等 decode 腾预算；开启则受 `max_num_partial_prefills=1` 限制。
- 抢占频繁：根因是 KV 容量不足（gpu_memory_utilization / mml / mns），`watermark` 适度调大是缓解。
- 长短请求混部、长 prompt 拖慢 decode：`long_prefill_token_threshold` 设 2048~4096。

## 规则

- 数字只来自 `pae_scheduler_simulate` 的 metrics，不要编造 TTFT / TPOT / 吞吐 / 时延。
- 调参后重新调用看变化；不加路径时自动从当前数据组读三源。
- 只有调度数据时只讲方向（排队/是否顶满），不是下一轮压测的绝对值；有 Profiling 时再对照算子，时延仍只引用 metrics。