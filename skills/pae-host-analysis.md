---
name: pae-host-analysis
description: Host CPU 线程调度分析。用户问 host trace、线程 TopN、被抢占、资源受限、中断、上下文切换、CPU 迁移时使用。数字只能来自 pae_host_analyze 返回，不要编造时长。
---

# Host 分析

在 DSH 里本地解析 Host CPU trace（ftrace / perf script / tracing JSON / gzip / zip），返回线程 TopN（运行 / 被抢占 / 资源受限 / 被中断 / 上下文切换 / CPU 迁移），附「线程 TopN 堆叠柱状图」。文件不出本机。

## 工具

`pae_host_analyze`：
- `file_path`：本机 trace 文件绝对路径；或先 `pae_group_mount` 挂载 `host_file` 到当前数据组后省略。
- `top_n`：返回前 N 个线程（默认 50，上限 50）。
- 返回：format（ftrace/perf-script）、summary（durationUs/cpuCount/eventCount/threadCount）、threads（comm/runningUs/preemptUs/preemptCount/resourceUs/irqUs/switches/migrations）。

## 规则

- 时长 / 计数只来自 `pae_host_analyze` 返回，不要编造。
- 分析线程打断 / 迁移时，引用返回的 preemptUs / preemptCount / resourceUs / irqUs / migrations。