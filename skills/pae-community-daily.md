---
name: pae-community-daily
description: 查询 vLLM-Ascend 社区日报快照里的 PR / Issue / 特性目录 / 人员统计。用户问某模型或特性最近合入了什么、社区有哪些 Issue、某个特性的进展、维护者与提交者情况时使用。PR 编号、标题、链接、Issue 条目、人员名单只能来自 pae_community_daily 返回，不要编造。
---

# 社区日报

读每天 07:00 发布的社区快照（hucheng-star/vllm-ascend-monitor），按 模型 / 特性 / 分类 / 天数 查最近 PR，也能看 Issue 六宫格、特性目录与人员流动/维护者/提交者。数字与条目只来自 `pae_community_daily` 返回，不要编。

## 工具

`pae_community_daily`，参数：
- `model`（模型名/族，如 DeepSeek-V4.1 / GLM-5.2 / Qwen3，模糊匹配，歧义返回 candidates）
- `feature`（特性目录 id/中文/英文，如 graph / 图模式 / 投机解码；也可填分类词条 修复/功能/性能/其他 → 走 category）
- `category`（PR 分类：bugfix/feature/performance/other）
- `days`（1–30，默认 30）、`limit`（1–20，默认 10）

## 规则

- PR 的分类 `categoryName` 就是模型页词条：修复 / 功能 / 性能 / 其他。文档和提问归「其他」。
- 性能栏只认标题里的性能词；同期命中特性目录的 PR 会另附在 `relatedFeatures`（分类仍按页面词条）。
- 分析性能时要对照社区背景：当前快照 `snapshot.generatedAt` 唯一；用模型名再查一次最近 PR，只作背景，不要当成这次 Profiling 变慢的原因。
- 返回 `ambiguous: true` 时列出 `candidates` 请用户收窄，不要从候选里猜一条。
- Issue 条数、特性支持标记、人员名单以页面/返回为准，不要编。
- 不要跨数据组借数，也不要回答访问量和意见反馈。