---
name: pae-profiling
description: 查询昇腾 Profiling 负载分析：热算子、模块拆分、chunk 对比、多卡对比、集合通信、慢卡定位、Host 接口耗时。用户问算子耗时、层、MoE、chunk、多卡对比、通信、快慢卡、瓶颈在计算/通信还是下发、Host 接口时使用。数字只能来自 pae_profiling_* 返回，数据留本机。
---

# AI负载分析（Profiling）

在 DSH 里本地解析昇腾 Profiling 目录（ASCEND_PROFILER_OUTPUT/kernel_details.csv），查询热算子 / 模块耗时 / chunk / 多卡 / Host 接口，原始 CSV 不出本机。

## 工具

1. `pae_profiling_mount`：给定本机 Profiling 目录（整模型目录或 PP 分卡 run 根目录），本地解析后返回模型 / 层数 / 卡列表 / 形态（whole/run）。
2. `pae_profiling_query`：对已挂载数据集执行查询，`query` 参数选：
   - 设备侧：get_overview / get_phase_timings / get_module_breakdown / get_hot_ops / search_ops / compare_chunks / list_cards / get_comm / compare_cards / compare_card_chunks / get_op_instances / align_op
   - Host 接口（api_statistic.csv）：get_host_apis / search_host_apis / compare_host_apis —— Host 侧接口耗时，不是 kernel 耗时，也不是 ftrace；`card` 与设备侧同，可用 label/rank/key；`level` 可过滤接口层级
3. `pae_profiling_query` 里的 `card` 传 label（如 `tp1·ep1·rank1`）、`rank1` 或卡的 key；不传时结果属于默认卡。引用数字带上卡名。

## 慢卡 / 瓶颈归因（先认快慢卡，再判种类）

问慢卡、快慢卡、瓶颈在计算/通信还是下发时，按这个顺序取证：

1. `list_cards`（或快照 cards）：几张卡、代表卡、pp/tp/ep。
2. 多卡时 `compare_card_chunks`：按模型 chunk（prefill/decode 段）比。先写 `appeared`（出现过慢卡的卡）、各卡 `slowN`/`dragUs`、`worstDrag`。这一步**不要**下计算/通信/下发的结论。没有层窗时工具改按各卡第 i 次 ArgMax 切步（`metric=argmaxStep`），不要当失败。两路都没有切分时再退回 `compare_cards` 的整段合计，并写明「是整段、不是按步」。
3. 快慢卡点名后，先看 `compare_card_chunks` 的 `cause` 和各段 `kind`（hostGap / compute / wait / comm），再决定是否下钻。
4. 下钻只服务判断：`get_module_breakdown`、`get_hot_ops`（scope=file）、`search_ops`、`get_comm`、`align_op`。都传这对卡的 `card`。

三种快慢卡：
- **hostGap（HostBound / PyTorch 层）**：慢卡该段 `idleUs` 明显高于快卡、`dComputeUs` 不大，Insight 上慢卡 pytorch 线程条带更长、NPU 核之间空隙更大。`cause=hostGap` 已够写，不要要求再查到 launch 更长。
- **compute**：慢卡该段 `computeUs`（非通信核合计）明显更高，`dComputeUs` 盖过 `dIdleUs`；同名算子 `count` 接近而 `align_op` 的 `durUs` 更高。
- **wait（等慢卡，是现象）**：轮转 `rotating=true`，或各卡非通信合计接近、差距几乎全在整段 `commUs` 时——写成「快卡在集合通信里等慢卡」，**不要**写成通信瓶颈/带宽不足。HCCL/hcom 核长的那张往往是先算完在等的快卡。

**不要**：用整段 `compare_cards.totalUs` 最高点名慢卡；用整段 `compare_host_apis`/`api_statistic` 的 launch 合计接近来否定 HostBound（轮转会抵消）；把游走的 `top` 当同一条执行链（kernel 表没有 stream）。

Host 接口对得上的时（下发）：写慢卡/快卡 label 与同位置 `durUs`；Host 接口两边 `name`/`durUs`/`count`/`avgUs`；更晚时写 `index`/`startUs`/`minStart`。`aclrtSynchronizeStream` 与名字带 Synchronize 的接口含等待设备，不拿来当下发差距。`get_host_context` 不按卡拆；`preemptUs=R` 抢占、`resourceUs=D` 资源等待、`irqUs` 中断、`migrations` 迁移，只解释这台机器下发线程有没有被打断，单独有抢占不能把某卡写成下发慢卡。

## 规则

- 数字只来自 `pae_profiling_*` 返回，不要编造算子耗时 / 层 / chunk / Host 接口耗时。
- 先 `pae_profiling_mount` 再查询；跨会话可省略 mount（自动从当前数据组 `profilingDir` 恢复）。
- 单卡下钻先 `get_module_breakdown` 再 `get_hot_ops`，不要只报第一名算子；Attention/MLA/Indexer/MoE dispatch/combine/GroupedMatmul 分开报。
- 回答慢卡时四句：①出现慢卡的卡 + slowN + worstDrag（rotating 时写明轮转）；②属于哪一类（引用 cause/kind）；③支撑的按段 slowN/dragUs/dIdleUs/dComputeUs/commUs；④这次没有的量（Free/wait/transit/带宽/MFU）缺哪项写哪项。
- 设备侧没有 device Free、step 准备、通信 wait/transit、带宽、链路类型、block dim、mac_ratio：空着就写「这次 Profiling 里没有这项」。
- 快照里 `chunks=0`/`noLayerMarkers`/`commOnly` 或只有代表卡 loaded：仍须调 `compare_card_chunks`（会解析其余卡），不能写成「只有通信卡」；只有一张卡或 `nImbalanced=0` 才说看不出快慢卡。