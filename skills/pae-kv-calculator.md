---
name: pae-kv-calculator
description: 昇腾 NPU 显存 / KV Cache 估算。用户问显存、KV Cache、内存、每卡权重、并发、量化时使用。数字只能来自 pae_memory_estimate 返回，不要编造 GiB。
---

# 显存计算

在 DSH 里本地估算昇腾 NPU 每 rank 的 KV Cache / 权重 / 并发，原始权重 / 配置联网读取 ModelScope，结果附一张「KPI 卡组 + 显存构成堆叠条 + KV 环形图」。

## 工具

1. `pae_memory_catalog`：列出内置可选的模型名（84 个，覆盖 DeepSeek/GLM/Qwen/Kimi/MiniMax 等），用于 pae_memory_estimate 的 model 参数。
2. `pae_memory_estimate`：给定 model（必填）及可选的 tp/dp/ep/num_npus/input_len/output_len/quantization/device_type/max_model_len/max_num_seqs/max_num_batched_tokens/num_speculative_tokens/block_size/gpu_memory_utilization/chat_template/kv_cache_memory_gb/checkpoint_weight_gb_per_npu，联网读 ModelScope 真实权重（safetensors header）后返回 gib / pool / concurrency。

## 规则

- 数字只来自 `pae_memory_estimate` 返回的 gib/pool/concurrency，不要编造 GiB / tokens / 并发。
- 缺「真实每卡权重」时工具会联网读，失败会返回 error（不落回结构推导伪造）；报错就照实说明，不要补数字。
- 换模型或量化要重新调用；同一参数下结果应稳定。