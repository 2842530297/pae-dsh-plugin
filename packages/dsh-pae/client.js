// @local/dsh-pae —— Client UI：侧边栏入口「AI 负载分析平台」+ 全屏六模块可视化看板。
// 对标 dsh-ssh-manage 的「SSH 主机」：sidebar.panellist 入口 + main slot 全屏页面。
// 图表用 React + SVG/CSS 直接画（继承主题），数据全部经 host 侧 /pae-dashboard/* 路由从内核取，不编造数值。
window.__ModuleLoader__.load({
  id: '@local/dsh-pae',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = '@local/dsh-pae'
    const PANEL_ID = 'pae-dashboard'
    const STATE_ROUTE = '/pae-dashboard/state'
    const ACTION_ROUTE = '/pae-dashboard/action'

    // ---------------------------------------------------------------------
    // Copy (zh / en pairs)
    // ---------------------------------------------------------------------
    const TEXT = {
      panel: ['AI 负载分析平台', 'AI Workload Analysis'],
      'tabs.workbench': ['工作台', 'Workbench'],
      'common.workbench': ['回工作台', 'Back to workbench'],
      'wb.kicker': ['WORKSPACE', 'WORKSPACE'],
      'wb.desc': ['每个框是一组相关联的数据。右边一格的 + 新建数据组；框内用弹窗添加 Profiling、服务化日志、请求分布图、实测结果或 Host CPU trace。同一时间只有一组生效。', 'Each card is a set of related data. The + on the right creates a new group; use the dialog inside a card to add Profiling, service logs, request plot, measured results or Host CPU trace. Only one group is active at a time.'],
      'wb.persist': ['数据组与来源只保存在本机，不上传、不复制、不删除原始文件。', 'Groups and sources stay on this machine only — nothing is uploaded, copied or deleted.'],
      'wb.emptyHint': ['点击右侧 + 新建数据组，再在框内添加数据源。', 'Click + to create a group, then add sources inside the card.'],
      'wb.new': ['新建数据组', 'New data group'],
      'wb.current': ['当前', 'Active'],
      'wb.renameHint': ['点击重命名', 'Click to rename'],
      'wb.noSources': ['还没有数据源', 'No sources yet'],
      'wb.addSource': ['+ 添加数据源', '+ Add source'],
      'wb.addSourceFull': ['数据源已满', 'All sources added'],
      'wb.renameTitle': ['重命名数据组', 'Rename data group'],
      'wb.renamePlaceholder': ['输入名称后回车', 'Type a name and press Enter'],
      'wb.renameEmpty': ['名称不能为空', 'Name must not be empty'],
      'wb.save': ['保存', 'Save'],
      'wb.cancel': ['取消', 'Cancel'],
      'wb.deleteTitle': ['删除数据组', 'Delete data group'],
      'wb.deleteText': ['删除「{name}」将清除本组已挂载的数据源关联（本机记录），不可恢复。原始文件不会被删除。', 'Deleting "{name}" clears this group\'s mounted source associations (local records) and cannot be undone. Original files are never deleted.'],
      'wb.delete': ['删除', 'Delete'],
      'wb.removeSourceTitle': ['移除数据源', 'Remove source'],
      'wb.removeSourceText': ['从本组移除「{label}：{name}」？仅清除本机关联记录，原始文件不会被删除。', 'Remove "{label}: {name}" from this group? Only the local association is cleared; original files are never deleted.'],
      'wb.remove': ['移除', 'Remove'],
      'wb.addSourceTitle': ['添加数据源', 'Add data source'],
      'wb.addSourceText': ['添加到「{name}」。每种数据源一组只能挂一份。', 'Add to "{name}". Each source type can be mounted once per group.'],
      'wb.added': ['（已添加）', ' (added)'],
      'wb.configured': ['（已配置，可修改）', ' (configured, editable)'],
      'wb.logConfigTitle': ['配置服务化日志', 'Configure service log'],
      'wb.logConfigHint': ['点击配置部署形态 / P、D 节点日志', 'Click to configure deployment mode / P, D logs'],
      'wb.manualTarget': ['手动输入 {label} 路径', 'Enter {label} path manually'],
      'wb.saved': ['已保存', 'Saved'],
      'wb.saving': ['保存中…', 'Saving…'],
      'wb.saveFail': ['保存失败：{message}', 'Save failed: {message}'],
      'wb.busy': ['处理中…', 'Working…'],
      'wb.selectFile': ['选择文件', 'Choose file'],
      'wb.selectDir': ['选择目录', 'Choose directory'],
      'wb.manualToggle': ['手动输入路径', 'Enter path manually'],
      'wb.manualPlaceholder': ['输入完整本地路径', 'Enter full local path'],
      'wb.usePath': ['使用该路径', 'Use this path'],
      'wb.pathFail': ['无法获取该文件的宿主绝对路径（当前环境未暴露 __DSH_HOST_PATHS__），请手动填写完整路径。', 'Could not resolve the host absolute path for this file (no __DSH_HOST_PATHS__); enter the full path manually.'],
      'wb.importing': ['正在解析并保存…', 'Parsing and saving…'],
      'wb.importOk': ['已添加：{name}', 'Added: {name}'],
      'wb.importFail': ['「{name}」：{message}', '"{name}": {message}'],
      'wb.fileNeeded': ['请先选择文件或填写路径', 'Choose a file or enter a path first'],
      'wb.pdTitle': ['部署形态', 'Deployment mode'],
      'wb.pdColocated': ['PD混部', 'PD colocated'],
      'wb.pdDisagg': ['PD分离', 'PD disaggregated'],
      'wb.pdColHint': ['单份服务化日志（含 max_num_batched_tokens 等行）', 'One service log (with lines like max_num_batched_tokens)'],
      'wb.pdDisHint': ['分别挂 P 节点（Prefill）与 D 节点（Decode）启动日志', 'Mount P-node (Prefill) and D-node (Decode) logs separately'],
      'wb.logColocated': ['选择服务化日志', 'Choose service log'],
      'wb.logP': ['P 节点日志', 'P-node log'],
      'wb.logD': ['D 节点日志', 'D-node log'],
      'wb.logPPicked': ['P 节点日志：{name}', 'P-node log: {name}'],
      'wb.logDPicked': ['D 节点日志：{name}', 'D-node log: {name}'],
      'wb.picked': ['已选择：{name}', 'Selected: {name}'],
      'wb.pickedDir': ['已选择目录：{name}', 'Selected directory: {name}'],
      'wb.profDirHint': ['选含 ASCEND_PROFILER_OUTPUT 的整模型目录；多卡时选含多个 rank 子目录的那一层。', 'Pick the directory containing ASCEND_PROFILER_OUTPUT, or the layer holding multiple rank subdirectories for multi-card.'],
      'wb.logHint': ['vLLM / vLLM-Ascend 启动完整日志（.log / .txt，需含 max_num_batched_tokens 等行）。PD 分离时在形态切换后分别挂 P/D 节点日志。', 'Full vLLM / vLLM-Ascend startup log (.log / .txt, must include lines like max_num_batched_tokens). For PD disaggregation, mount P/D node logs after switching mode.'],
      'wb.plotHint': ['aisbench 导出的 Plotly HTML（.html / .htm）。截图或图片无法解析。', 'aisbench Plotly HTML export (.html / .htm). Screenshots or images cannot be parsed.'],
      'wb.statsHint': ['aisbench 打屏 / 汇总文本（.log / .md / .txt）。不要用图片。', 'aisbench console / summary text (.log / .md / .txt). No images.'],
      'wb.hostHint': ['精确选择单个文件：cpu_trace_all / ftrace，或已解析的 .xlsx / .csv。建议采集时长大于 1 秒。', 'Pick one file: cpu_trace_all / ftrace, or a parsed .xlsx / .csv. Prefer traces longer than 1 second.'],
      'wb.srcProfiling': ['Profiling 目录', 'Profiling directory'],
      'wb.srcLog': ['服务化日志', 'Service log'],
      'wb.srcPlot': ['请求分布图', 'Request plot'],
      'wb.srcStats': ['实测结果', 'Measured results'],
      'wb.srcHost': ['Host CPU 文件', 'Host CPU file'],
      'wb.shortProfiling': ['Profiling', 'Profiling'],
      'wb.shortLog': ['服务化日志', 'Service log'],
      'wb.shortLogP': ['P 节点日志', 'P-node log'],
      'wb.shortLogD': ['D 节点日志', 'D-node log'],
      'wb.shortPlot': ['请求分布图', 'Request plot'],
      'wb.shortStats': ['实测结果', 'Measured results'],
      'wb.shortHost': ['Host 文件', 'Host file'],
      'wb.dataset': ['数据组', 'Data group'],
      'wb.none': ['无数据组', 'No group'],
      'wb.noSource': ['未挂载', 'Not mounted'],
      'wb.open': ['打开', 'Open'],
      'wb.cardProfIcon': ['负载', 'Load'],
      'wb.cardProfBadge': ['本地解析', 'Local'],
      'wb.cardProfName': ['AI负载分析', 'Profiling workload'],
      'wb.cardProfDesc': ['查看当前数据组已挂载的 Profiling：模型分层与算子耗时。', 'Inspect the active group\'s mounted Profiling: model layers and op costs.'],
      'wb.cardMemIcon': ['显存', 'KV'],
      'wb.cardMemBadge': ['内嵌工具', 'Built-in'],
      'wb.cardMemName': ['显存计算', 'Memory / KV'],
      'wb.cardMemDesc': ['本地估算每 rank 可用 KV、权重与并发。', 'Estimate per-rank KV, weights and concurrency locally.'],
      'wb.cardSchedIcon': ['调度', 'Sched'],
      'wb.cardSchedBadge': ['内嵌工具', 'Built-in'],
      'wb.cardSchedName': ['调度仿真', 'Scheduler'],
      'wb.cardSchedDesc': ['当前数据组挂载分布图后，调节 mnbt / mns 看 TTFT、TPOT。', 'With a plot mounted, adjust mnbt / mns to see TTFT, TPOT.'],
      'wb.cardStructIcon': ['模型', 'Model'],
      'wb.cardStructBadge': ['源码路径', 'Source'],
      'wb.cardStructName': ['模型结构分析', 'Model structure'],
      'wb.cardStructDesc': ['按模型和 vllm-ascend 版本查看算子路径。', 'Browse operator paths by model and vllm-ascend version.'],
      'wb.cardCommunityIcon': ['日报', 'Daily'],
      'wb.cardCommunityBadge': ['新页面', 'New'],
      'wb.cardCommunityName': ['社区日报', 'Community'],
      'wb.cardCommunityDesc': ['按模型和版本看 vLLM-Ascend 发布说明，以及每天 07:00 发布的 PR / Issue 进展。', 'Release notes, plus PR / Issue progress published daily at 07:00.'],
      'wb.cardHostIcon': ['Host', 'Host'],
      'wb.cardHostBadge': ['选文件', 'Pick'],
      'wb.cardHostName': ['Host分析', 'Host'],
      'wb.cardHostDesc': ['从本机精确选 ftrace / cpu_trace_all / xlsx，查看线程 Top N 与打断、迁移。', 'Pick ftrace / cpu_trace_all / xlsx and inspect thread Top N, preemptions and migrations.'],
      'host.noSourceTitle': ['当前数据组未挂载 Host CPU 数据', 'No Host CPU data mounted for the active group'],
      'host.noSourceHint': ['请回工作台为当前数据组添加 Host CPU 文件。', 'Go to the workbench and add a Host CPU file to the active group.'],
      'sched.noSourceTitle': ['当前数据组未挂载请求分布图', 'No request plot mounted for the active group'],
      'sched.noSourceHint': ['请回工作台为当前数据组挂载 aisbench 请求分布图（服务化日志与实测结果可按需另挂）。', 'Go to the workbench and mount the aisbench request plot (logs and measured results are optional).'],
      'prof.noSourceTitle': ['当前数据组未挂载 Profiling 目录', 'No Profiling directory mounted for the active group'],
      'prof.noSourceHint': ['请回工作台为当前数据组挂载 Profiling 目录。', 'Go to the workbench and mount a Profiling directory for the active group.'],
      'common.loading': ['加载中…', 'Loading…'],
      'common.error': ['操作失败：{message}', 'Operation failed: {message}'],
      'common.retry': ['重试', 'Retry'],
      'common.refresh': ['刷新', 'Refresh'],
      'common.run': ['分析', 'Run'],
      'common.empty': ['暂无数据', 'No data'],
      'common.back': ['返回', 'Back'],
      'common.search': ['检索', 'Search'],
      'common.export': ['导出 CSV', 'Export CSV'],
      'common.reset': ['复位', 'Reset'],
      'common.baseline': ['基线', 'Baseline'],
      'common.uiError': ['界面渲染失败：{message}', 'Interface failed to render: {message}'],
      'tabs.memory': ['显存 / KV', 'Memory / KV'],
      'tabs.host': ['Host 分析', 'Host'],
      'tabs.scheduler': ['调度仿真', 'Scheduler'],
      'tabs.profiling': ['AI 负载分析', 'Profiling'],
      'tabs.community': ['社区日报', 'Community'],
      'tabs.structure': ['模型结构', 'Model structure'],
      'group.title': ['数据组', 'Data group'],
      'group.none': ['无数据组', 'No group'],
      'group.create': ['新建', 'New'],
      'group.placeholder': ['输入名称后回车', 'Type a name and press Enter'],
      'mem.title': ['显存 / KV 估算', 'Memory / KV estimate'],
      'mem.family': ['厂商', 'Vendor'],
      'mem.model': ['模型', 'Model'],
      'mem.repo': ['权重', 'Weight'],
      'mem.parallel': ['并行', 'Parallelism'],
      'mem.tp': ['TP', 'TP'],
      'mem.dp': ['DP', 'DP'],
      'mem.ep': ['EP', 'EP'],
      'mem.npus': ['NPU 数', 'NPUs'],
      'mem.maxlen': ['max_model_len', 'max_model_len'],
      'mem.mns': ['max_num_seqs', 'max_num_seqs'],
      'mem.mnbt': ['max_num_batched_tokens', 'max_num_batched_tokens'],
      'mem.block': ['block_size', 'block_size'],
      'mem.spec': ['spec tokens', 'spec tokens'],
      'mem.inlen': ['输入长度 (tokens)', 'Input len (tokens)'],
      'mem.outlen': ['输出长度 (tokens)', 'Output len (tokens)'],
      'mem.chat': ['Chat 模板', 'Chat template'],
      'mem.quant': ['量化', 'Quantization'],
      'mem.device': ['芯片选择', 'Device'],
      'mem.gpuutil': ['gpu_memory_utilization', 'gpu_memory_utilization'],
      'mem.grp.model': ['模型配置', 'Model config'],
      'mem.grp.device': ['芯片设置', 'Device'],
      'mem.grp.parallel': ['并行策略', 'Parallelism'],
      'mem.grp.serving': ['服务参数', 'Serving'],
      'mem.grp.load': ['负载参数', 'Load'],
      'mem.grp.runtime': ['运行时', 'Runtime'],
      'mem.hbm': ['芯片显存 (GiB)', 'Chip HBM (GiB)'],
      'mem.specType': ['spec 方式', 'Spec method'],
      'mem.kvDtype': ['KV 缓存精度', 'KV cache dtype'],
      'mem.dsaCp': ['DSA CP', 'DSA CP'],
      'mem.async': ['async scheduling', 'Async scheduling'],
      'mem.chatMode': ['请求方式', 'Request mode'],
      'mem.thinking': ['thinking（chat 时生效）', 'Thinking (chat only)'],
      'mem.kvMemGb': ['KV Cache Memory(GiB)', 'KV Cache Memory(GiB)'],
      'mem.aclgraph': ['NPU graph 个数', 'NPU graph count'],
      'mem.cann': ['CANN + PTA + 算子 (GiB)', 'CANN + PTA + ops (GiB)'],
      'mem.kpi.kvmem': ['KV Cache 显存', 'KV Cache Memory'],
      'mem.kpi.kvsize': ['KV 容量', 'KV Size'],
      'mem.kpi.pertoken': ['每 token', 'Per Token'],
      'mem.kpi.concurrency': ['最大并发', 'Max Concurrency'],
      'mem.stack': ['显存构成', 'Memory composition'],
      'mem.weight': ['权重分片表', 'Weight shard table'],
      'mem.ring': ['KV 预算链', 'KV budget ring'],
      'mem.conc': ['并发推导', 'Concurrency derivation'],
      'mem.weightFail': ['权重分片表未读取（联网失败），每卡权重按结构推导估算。', 'Weight shard table not read (network failed); per-rank weight is structurally estimated.'],
      'mem.weightWarn': ['权重读取失败，已回退结构推导：', 'Weight read failed; fell back to structural estimate: '],
      'mem.legend.weight': ['权重', 'Weight'],
      'mem.wt.module': ['模块', 'Module'],
      'mem.wt.formula': ['计算公式', 'Formula'],
      'mem.wt.full': ['模块权重', 'Module weight'],
      'mem.wt.shard': ['分片', 'Shard'],
      'mem.wt.per': ['每卡权重', 'Per-rank weight'],
      'host.title': ['Host CPU 线程分析', 'Host CPU thread analysis'],
      'host.file': ['Trace 文件路径', 'Trace file path'],
      'host.topn': ['TopN 线程', 'TopN threads'],
      'host.summary': ['关键指标', 'Key metrics'],
      'host.threads': ['线程 TopN', 'Thread TopN'],
      'host.percpu': ['每 CPU running', 'Per-CPU running'],
      'host.hideKernel': ['隐藏内核线程', 'Hide kernel threads'],
      'host.showAll': ['显示全部', 'Show all'],
      'sched.setBaseline': ['设为基线', 'Set baseline'],
      'sched.clearBaseline': ['清除基线', 'Clear baseline'],
      'sched.delta': ['Δ vs 基线', 'Δ vs baseline'],
      'sched.title': ['调度仿真', 'Scheduler simulation'],
      'sched.plot': ['分布图 (Plotly HTML)', 'Distribution plot (Plotly HTML)'],
      'sched.log': ['服务化日志（可选）', 'Service log (optional)'],
      'sched.stats': ['实测结果（可选）', 'Measured results (optional)'],
      'sched.overrides': ['参数覆盖', 'Parameter overrides'],
      'sched.metrics': ['指标对比', 'Metrics comparison'],
      'sched.concurrent': ['并发曲线', 'Concurrency'],
      'sched.kv': ['KV 使用率', 'KV usage'],
      'sched.ttft': ['TTFT 分布', 'TTFT distribution'],
      'sched.tpot': ['TPOT 分布', 'TPOT distribution'],
      'sched.tokens': ['每步 token 构成', 'Per-step token mix'],
      'sched.src': ['数据源', 'Sources'],
      'sched.svc': ['vllm-ascend 服务化参数', 'Service parameters'],
      'sched.test': ['测试参数配置', 'Test parameters'],
      'sched.adv': ['高级参数', 'Advanced'],
      'sched.wl': ['工作负载假设', 'Workload assumptions'],
      'sched.base': ['基线', 'Baseline'],
      'sched.recal': ['重新标定', 'Recalibrate'],
      'sched.auto': ['自动', 'Auto'],
      'sched.suggest': ['应用建议参数', 'Apply suggested'],
      'sched.emptyTitle': ['当前数据组未挂载 aisbench 请求分布图', 'No aisbench request distribution plot mounted'],
      'sched.emptySub': ['请先在工作台创建数据组并挂载分布图。服务化日志与实测结果可按需另挂，不必一次挂齐。', 'Create a data group and mount the plot first. Logs and measured results can be mounted separately.'],
      'sched.obs': ['aisbench 请求分布图数据', 'aisbench request plot data'],
      'sched.statsPanel': ['aisbench 测试结果', 'aisbench measured results'],
      'sched.parTitle': ['并行策略', 'Parallelism'],
      'sched.parColocated': ['PD混部 · P/D 相同', 'PD colocated · P/D same'],
      'sched.parDisagg': ['PD分离 · P/D 分别配置', 'PD disaggregated · separate P/D'],
      'sched.parP': ['P 节点并行策略', 'P-node parallelism'],
      'sched.parD': ['D 节点并行策略', 'D-node parallelism'],
      'sched.srcEmpty': ['未设置分布图', 'No plot set'],
      'sched.srcExpand': ['展开数据源', 'Expand sources'],
      'sched.obsSpan': ['总时长', 'Duration'],
      'sched.obsMode': ['压测模式', 'Mode'],
      'sched.obsClosed': ['闭环（静态并发）', 'Closed-loop'],
      'sched.obsOpen': ['开环', 'Open-loop'],
      'sched.autoTpot': ['TPOT 锚（ms）', 'TPOT anchor (ms)'],
      'sched.cur': ['当前', 'current'],
      'prof.title': ['AI 负载分析（Profiling）', 'Profiling workload analysis'],
      'prof.dir': ['Profiling 目录', 'Profiling directory'],
      'prof.mount': ['挂载', 'Mount'],
      'prof.overview': ['概述', 'Overview'],
      'prof.query': ['查询', 'Query'],
      'prof.card': ['卡', 'Card'],
      'prof.topn': ['TopN', 'TopN'],
      'prof.op': ['算子（子串）', 'Operator (substring)'],
      'prof.chunkA': ['Chunk A', 'Chunk A'],
      'prof.chunkB': ['Chunk B', 'Chunk B'],
      'prof.hotops': ['热算子', 'Hot operators'],
      'prof.modules': ['模块占比', 'Module breakdown'],
      'prof.comm': ['集合通信', 'Collective comm'],
      'prof.compare': ['多卡对比', 'Compare cards'],
      'prof.slow': ['慢卡定位', 'Slow-card analysis'],
      'prof.arch': ['架构示意图（逐层色块）', 'Architecture ribbon (per layer)'],
      'prof.opstrip': ['算子条带（时间轴）', 'Operator strip (timeline)'],
      'prof.hero': ['挂载 Profiling 目录，查看模型分层结构与算子耗时', 'Mount a Profiling directory to inspect model layers and op costs'],
      'prof.heroHint': ['整模型选直接含 ASCEND_PROFILER_OUTPUT 的目录，或选它的上一层（子目录都是文件夹、且任一下一层有 ASCEND_PROFILER_OUTPUT）。', 'Pick the directory containing ASCEND_PROFILER_OUTPUT, or one level above it.'],
      'prof.groupHint': ['当前数据组', 'Active data group'],
      'prof.groupNone': ['无数据组', 'No group'],
      'prof.groupMountHint': ['挂载目录会记录到当前数据组，之后可直接从数据组打开。', 'Mounting records the directory to the active group for later reuse.'],
      'prof.mounting': ['挂载中…', 'Mounting…'],
      'prof.mounted': ['已挂载', 'Mounted'],
      'prof.empty': ['暂无数据', 'No data'],
      'prof.summary': ['数据集摘要', 'Dataset summary'],
      'prof.warnings': ['警告 ×{n}', 'Warnings ×{n}'],
      'prof.warnTitle': ['解析警告（{n}）', 'Parse warnings ({n})'],
      'prof.modTitle': ['模块分层耗时汇总', 'Module timing summary'],
      'prof.modTop': ['耗时最高', 'Hottest'],
      'prof.modDead': ['该数据集无分层窗结构，模块汇总不可用', 'No layered window structure; module summary unavailable'],
      'prof.phaseNav': ['Prefill / Decode', 'Prefill / Decode'],
      'prof.phaseExpand': ['展开', 'Expand'],
      'prof.phaseCollapse': ['收起', 'Collapse'],
      'prof.phaseLocate': ['定位左侧结构树：{label}', 'Locate in tree: {label}'],
      'prof.archTitle': ['模型架构', 'Architecture'],
      'prof.treeTitle': ['模型结构', 'Model structure'],
      'prof.legendTitle': ['色图例', 'Legend'],
      'prof.bandTitle': ['算子条带（时间轴）', 'Operator strip (timeline)'],
      'prof.bandMerge': [' · 条带按像素合并', ' · strip merged by pixel'],
      'prof.bandOps': ['算子 {n} 个', '{n} ops'],
      'prof.bandTotal': ['总耗时 {v}', 'Total {v}'],
      'prof.bandAxis': ['时间轴 {a} → {b}', 'Axis {a} → {b}'],
      'prof.noRows': ['该范围内无算子行', 'No op rows in range'],
      'prof.opEmpty': ['解析算子明细中…', 'Parsing op details…'],
      'prof.statsTitle': ['算子统计', 'Operator stats'],
      'prof.scopeA': ['当前范围', 'Current scope'],
      'prof.scopeB': ['所在 chunk 全段', 'Chunk full span'],
      'prof.scopeB2': ['该卡全部 chunk', 'All chunks of this card'],
      'prof.scopeC': ['整份文件', 'Whole file'],
      'prof.sameAB': ['与当前范围相同', 'Same as current scope'],
      'prof.filterPh': ['筛选 Name / Input Shapes', 'Filter Name / Input Shapes'],
      'prof.noMatchFilt': ['无匹配算子（筛选：{f}）', 'No match (filter: {f})'],
      'prof.noRows2': ['当前范围无算子行', 'No op rows in current scope'],
      'prof.noUtil': ['⚠ 当前Profiling数据中未包含vec_time、vec_ratio等参数，请显示开启PipeUtilization。', '⚠ vec_time / vec_ratio columns are missing; enable PipeUtilization when capturing.'],
      'prof.totalRow': ['合计 ({n} 行)', 'Total ({n} rows)'],
      'prof.copyTsv': ['复制', 'Copy'],
      'prof.dlCsv': ['下载 CSV', 'Download CSV'],
      'prof.dlJson': ['下载 JSON', 'Download JSON'],
      'prof.copied': ['已复制 TSV', 'Copied TSV'],
      'prof.dlCsvOk': ['已下载 CSV', 'CSV downloaded'],
      'prof.dlJsonOk': ['已下载 JSON', 'JSON downloaded'],
      'prof.noExport': ['没有可导出的统计', 'Nothing to export'],
      'prof.drawerTitle': ['算子详情', 'Op details'],
      'prof.drowStart': ['归零后 Start(us)', 'Zero-based Start(us)'],
      'prof.drowDur': ['归零后 Duration(us)', 'Zero-based Duration(us)'],
      'prof.drowCat': ['类别', 'Category'],
      'prof.drowRank': ['所属 rank', 'Rank'],
      'prof.drowOtherCat': ['（未识别）', ' (unknown)'],
      'prof.noDetail': ['无明细', 'No detail'],
      'prof.queryCard': ['查询（保留全部查询能力）', 'Queries (all preserved)'],
      'prof.selLabel': ['当前作用域', 'Current scope'],
      'com.title': ['社区日报', 'Community daily'],
      'com.model': ['模型', 'Model'],
      'com.feature': ['特性', 'Feature'],
      'com.category': ['分类', 'Category'],
      'com.days': ['天数', 'Days'],
      'com.limit': ['条数', 'Limit'],
      'com.result': ['查询结果', 'Results'],
      'com.snapshot': ['快照时间', 'Snapshot'],
      'com.snapshotTag': ['快照', 'Snapshot'],
      'com.snapshotLine': ['上海时间 {time} · 每天 07:00 发布', 'Shanghai time {time} · published daily at 07:00'],
      'com.boardTitle': ['vLLM-Ascend 社区洞察看板', 'vLLM-Ascend community insight board'],
      'com.refreshBoard': ['重新读取', 'Reload'],
      'com.hist': ['近 14 天合入柱状图', 'Merges (last 14 days)'],
      'com.merged': ['已合并', 'Merged'],
      'com.open': ['未合并', 'Open'],
      'struct.title': ['模型结构', 'Model structure'],
      'struct.model': ['模型', 'Model'],
      'struct.version': ['版本', 'Version'],
      'struct.path': ['算子路径', 'Operator path'],
      'struct.detail': ['卡片详情', 'Card detail'],
      'struct.drill': ['点融合卡片钻取内部', 'Click a fusion card to drill into its inner operators'],
      'struct.kind': ['类型', 'Kind'],
      'struct.shape': ['形状', 'Shape'],
      'struct.code': ['代码', 'Code'],
      'struct.prof': ['Profiling 名', 'Profiling name'],
      'struct.symbol': ['形状符号', 'Shape symbols'],
      'host.drop': ['拖拽 trace 文件到此处自动读取路径', 'Drop a trace file here to fill its path'],
      'host.exportCsv': ['导出 CSV', 'Export CSV'],
      'host.exportXlsx': ['导出 xlsx', 'Export xlsx'],
      'host.fields': ['显示字段', 'Fields'],
      'host.pidTable': ['pid 指标表', 'PID metrics'],
      'host.customExclude': ['自定义排除（逗号分隔，如 init,watchdog）', 'Custom exclude (comma-separated, e.g. init,watchdog)'],
      'host.expand': ['展开 pid', 'Expand pids'],
      'host.collapse': ['收起 pid', 'Collapse pids'],
      'host.selectAll': ['全选', 'All'],
      'host.clearAll': ['清空', 'None'],
      'host.brand': ['Host 线程调度分析', 'Host thread scheduling analysis'],
      'host.formTitle': ['分析输入', 'Analysis input'],
      'host.formHint': ['点击展开更换文件或拖拽新 trace', 'Expand to change the file or drop a new trace'],
      'host.list': ['列表', 'List'],
      'host.listAll': ['全部线程', 'All threads'],
      'host.list10': ['前 10', 'Top 10'],
      'host.list20': ['前 20', 'Top 20'],
      'host.list50': ['前 50', 'Top 50'],
      'host.pick': ['选择文件', 'Choose file'],
      'host.clear': ['清除', 'Clear'],
      'host.import': ['导入 Host CPU 数据', 'Import Host CPU data'],
      'host.importHint1': ['打开 Linux ftrace / perf script / tracing JSON（可无扩展名，如 cpu_trace_all），或已解析的 .xlsx / .csv 表。', 'Open a Linux ftrace / perf script / tracing JSON (extensionless is fine, e.g. cpu_trace_all), or a parsed .xlsx / .csv table.'],
      'host.importHint2': ['文件在本地解析，不上传到服务器。', 'Files are parsed locally and never uploaded.'],
      'host.groupEmpty': ['当前数据组「{name}」未挂载 Host CPU 数据；可在上方填写 trace 路径分析。', 'Current data group "{name}" has no Host CPU data mounted; enter a trace path above to analyze.'],
      'host.groupNone': ['尚无数据组；请先创建数据组，或直接在上方填写 trace 路径分析。', 'No data group yet; create one above, or enter a trace path above to analyze.'],
      'host.threadHelp': ['线程说明', 'Thread help'],
      'host.pctNote': ['仅当该 pid {b1} 且占比大于 {b2}（{sw1}）才视为性能问题；大于 {b3}（{sw2}）更为严重。{b4}', 'Only when this pid {b1} with a percentage over {b2} ({sw1}) is it a performance problem; over {b3} ({sw2}) is more serious. {b4}'],
      'host.pctB1': ['运行满 10 ms', 'runs at least 10 ms'],
      'host.pctB4': ['运行不足 10 ms 不评为瓶颈。', 'Under 10 ms it is never a bottleneck.'],
      'host.pctSw1': ['蓝色', 'blue'],
      'host.pctSw2': ['红色', 'red'],
      'host.search': ['搜索线程名', 'Search thread name'],
      'host.filter': ['筛选', 'Filter'],
      'host.onlyVllm': ['仅显示 vllm-ascend 相关', 'vllm-ascend related only'],
      'host.hideNoise': ['隐藏常见内核线程', 'Hide common kernel threads'],
      'host.noMatch': ['没有匹配的线程', 'No matching threads'],
      'host.cancelOnlyVllm': ['可在筛选中取消「仅 vllm-ascend」', 'Uncheck "vllm-ascend only" in filters'],
      'host.helpTitle': ['vllm-ascend 相关线程', 'vllm-ascend threads'],
      'host.vllmList': ['vllm-ascend 线程', 'vllm-ascend threads'],
      'host.helpIntro': ['左侧默认按下面这些名字筛选。匹配不区分大小写；线程名最长 15 个字符。', 'The list filters by these names by default. Matching is case-insensitive; thread names are at most 15 chars.'],
      'host.close': ['关闭', 'Close'],
      'host.hiddenOther': [' · 已隐藏其它', ' · others hidden'],
      'host.noVllmAll': [' · 无 vllm-ascend，已显示全部', ' · no vllm-ascend, showing all'],
      'host.hiddenN': [' · 已筛 {n}', ' · filtered {n}'],
      'host.pid': ['pid', 'pid'],
      'host.threadName': ['线程名称', 'Thread name'],
      'host.summFormat': ['格式', 'Format'],
      'host.summDur': ['时长', 'Duration'],
      'host.summCpu': ['CPU', 'CPU'],
      'host.summEvents': ['事件', 'Events'],
      'host.summThreads': ['线程', 'Threads'],
      'host.conclude': ['分析结论', 'Conclusion'],
      'host.reanalyze': ['重新分析', 'Re-analyze'],
      'host.noConclude': ['尚未生成分析结论。点「重新分析」按本地规则扫描。', 'No conclusion yet. Click "Re-analyze" to run the local rule scan.'],
      'host.cpuAll': ['全部核（统合）', 'All CPUs (aggregated)'],
      'host.cpuAllLab': ['全部核', 'All CPUs'],
      'host.cpuLab': ['CPU {n}', 'CPU {n}'],
      'host.subRun': ['运行 ', 'run '],
      'host.subSwitch': [' · 切换 ', ' · switches '],
      'host.subMigrate': [' · 迁移 ', ' · migrations '],
      'host.tHide': ['隐藏此线程', 'Hide this thread'],
      'host.pathFail': ['无法获取该文件的宿主绝对路径（当前环境未暴露 __DSH_HOST_PATHS__），请手动填写完整路径。', 'Could not resolve the host absolute path for this file (this environment does not expose __DSH_HOST_PATHS__); enter the full path manually.'],
      'host.pidCpuTitle': ['出现过 CPU {cpus}', 'Seen on CPU {cpus}'],
      'host.pidCurCpu': ['当前 CPU {cpu}', 'Current CPU {cpu}'],
      'host.pidHelp': ['该线程的 tid。把鼠标放到数值上可看该 pid 出现过的 CPU。', 'The thread tid. Hover the value to see the CPUs this pid ran on.'],
      'host.commHelp': ['该 pid 的 comm（Linux 线程名，最长 15 字）。', 'The comm of this pid (Linux thread name, max 15 chars).'],
      'host.fieldN': ['显示 {n}/{total} 字段', 'Showing {n}/{total} fields'],
      'host.notEligible': ['运行不足 10 ms，占比会因分母过小失真，不评为瓶颈', 'Run under 10 ms; the percentage is skewed by a small denominator and is not a bottleneck'],
      'host.severe': ['运行满 10 ms 且占比大于 10%，存在较严重的性能问题', 'Ran at least 10 ms with a percentage over 10% — a serious performance issue'],
      'host.mild': ['运行满 10 ms 且占比大于 5%，存在性能问题', 'Ran at least 10 ms with a percentage over 5% — a performance issue'],
      'host.chartPid': ['{comm} - PID 指标 ({page}/{pages})', '{comm} - PID metrics ({page}/{pages})'],
      'host.pagerPage': ['{page}/{pages}', '{page}/{pages}'],
      'host.noThreads': ['无线程可显示', 'No threads to show'],
      'host.noThreadsSub': ['请调整筛选，或取消「仅 vllm-ascend」', 'Adjust the filters, or uncheck "vllm-ascend only"'],
      'host.threadN': ['{n} pid', '{n} pid'],
      'host.f.preemptUs': ['被抢占时间', 'Preempted time'],
      'host.f.preemptCount': ['被抢占次数', 'Preemptions'],
      'host.f.preemptPct': ['被抢占百分比', 'Preempted %'],
      'host.f.resourceUs': ['资源等待时间', 'Resource wait time'],
      'host.f.resourceCount': ['资源等待次数', 'Resource waits'],
      'host.f.resourcePct': ['资源等待百分比', 'Resource wait %'],
      'host.f.irqUs': ['被中断时间', 'IRQ time'],
      'host.f.irqCount': ['被中断次数', 'IRQs'],
      'host.f.irqPct': ['被中断百分比', 'IRQ %'],
      'host.f.runningUs': ['运行时间', 'Running time'],
      'host.f.sleepingUs': ['睡眠时间', 'Sleeping time'],
      'host.f.runnableUs': ['可执行时间', 'Runnable time'],
      'host.f.switches': ['上下文切换次数', 'Context switches'],
      'host.f.migrations': ['CPU 间迁移次数', 'CPU migrations'],
      'host.fh.preemptUs': ['prev_state=R 被其它线程切走后、再次上 CPU 前的等待时长。', 'Time waiting off-CPU after being preempted (prev_state=R) until it runs again.'],
      'host.fh.preemptCount': ['因被抢占（prev_state=R）而切出的次数。', 'Times switched out because of preemption (prev_state=R).'],
      'host.fh.preemptPct': ['被抢占时间相对本 pid 运行时长。运行满 10 ms 且大于 5% 视为存在性能问题，大于 10% 更严重；运行不足 10 ms 不评为瓶颈。', 'Preempted time relative to this pid run time. At least 10 ms run with >5% is a problem, >10% worse; under 10 ms is not a bottleneck.'],
      'host.fh.resourceUs': ['prev_state=D（不可中断睡眠）离开 CPU 后、被 wakeup 前的时长。', 'Time off-CPU after leaving with prev_state=D (uninterruptible sleep) until wakeup.'],
      'host.fh.resourceCount': ['进入 D 状态（资源等待）的次数。', 'Times entering D state (resource wait).'],
      'host.fh.resourcePct': ['资源等待时间相对本 pid 运行时长。运行满 10 ms 且大于 5% 视为存在性能问题，大于 10% 更严重；运行不足 10 ms 不评为瓶颈。', 'Resource wait time relative to this pid run time. At least 10 ms run with >5% is a problem, >10% worse; under 10 ms is not a bottleneck.'],
      'host.fh.irqUs': ['该线程在 CPU 上时被硬中断 / 软中断占用的时长。', 'Time spent by hard/soft IRQs while this thread was on CPU.'],
      'host.fh.irqCount': ['该线程在 CPU 上时遇到的硬中断 / 软中断次数。', 'Hard/soft IRQ hits while this thread was on CPU.'],
      'host.fh.irqPct': ['被中断时间相对本 pid 运行时长。运行满 10 ms 且大于 5% 视为存在性能问题，大于 10% 更严重；运行不足 10 ms 不评为瓶颈。', 'IRQ time relative to this pid run time. At least 10 ms run with >5% is a problem, >10% worse; under 10 ms is not a bottleneck.'],
      'host.fh.runningUs': ['实际占用 CPU 的时长（不含 idle / swapper）。', 'Actual on-CPU time (excluding idle / swapper).'],
      'host.fh.sleepingUs': ['可中断睡眠等睡眠态等待时长（不含 D 状态）。', 'Sleeping wait time such as interruptible sleep (excluding D state).'],
      'host.fh.runnableUs': ['已唤醒或被抢占后仍在 runqueue、尚未上 CPU 的时长。', 'Time on the runqueue after being woken or preempted, before running.'],
      'host.fh.switches': ['该 pid 作为 prev 被 sched_switch 切出的次数。', 'Times this pid was switched out as prev by sched_switch.'],
      'host.fh.migrations': ['sched_migrate_task 或跨核上线的次数。', 'Times of sched_migrate_task or coming up on another CPU.'],
      'host.cp.preemptCount': ['被抢占次数', 'Preemption count'],
      'host.cp.preemptUs': ['被抢占时间(ms)', 'Preempted time (ms)'],
      'host.cp.resourceCount': ['资源等待次数', 'Resource wait count'],
      'host.cp.resourceUs': ['资源等待时间(ms)', 'Resource wait time (ms)'],
      'host.cp.migrations': ['CPU 间迁移次数', 'CPU migrations'],
      'host.cp.irqUs': ['被中断时间(ms)', 'IRQ time (ms)'],
      'host.cy.count': ['次数', 'Count'],
      'host.cy.ms': ['时间(ms)', 'Time (ms)'],
      'sched.pd': ['PD 分离双节点', 'PD disaggregation'],
      'sched.logP': ['P 节点日志（Prefill）', 'Prefill node log'],
      'sched.logD': ['D 节点日志（Decode）', 'Decode node log'],
      'sched.overlay': ['叠加基线曲线', 'Overlay baseline'],
      'sched.ganttHint': ['滚轮缩放 · 拖拽平移 · 双击复位 · 悬停查看', 'Wheel zoom · drag pan · dblclick reset · hover'],
      'com.issueBoard': ['Issue 六宫格', 'Issue board'],
      'com.featureCatalog': ['特性目录', 'Feature catalog'],
      'com.status': ['社区状态', 'Community status'],
      'com.month': ['本月', 'This month'],
      'com.open': ['开放', 'Open'],
      'com.people': ['人员流动', 'People flow'],
      'com.maintainers': ['维护者', 'Maintainers'],
      'com.committers': ['本月提交者', 'Committers'],
      'com.issueDaily': ['近 14 天新 Issue', 'New issues (14d)'],
      'com.prMerged': ['PR 合入', 'PR merged'],
      'com.active': ['本周活跃', 'Active this week'],
      'com.noCategory': ['本月还没有这一类', 'No items this month'],
      'com.doc': ['文档', 'Docs'],
      'com.models': ['模型总览', 'Models'],
      'com.issueOverview': ['Issue 总览', 'Issues'],
      'com.featuresView': ['特性介绍', 'Features'],
      'com.queryTab': ['PR 查询', 'PR query'],
      'com.family': ['模型家族', 'Model families'],
      'com.searchModel': ['搜索模型', 'Search models'],
      'com.brief': ['早报', 'Briefings'],
      'com.briefHint': ['连续三天，按上海时间。', 'Three consecutive days, Shanghai time.'],
      'com.noMatchModel': ['没有匹配的模型。', 'No matching models.'],
      'com.monthMerged': ['本月合入', 'Merged this month'],
      'com.briefStat': ['合入 {merged} · 共 {total} 条', '{merged} merged · {total} items'],
      'com.noBrief': ['这一天没有记录到进展。', 'No activity recorded this day.'],
      'com.discussing': ['讨论中', 'In discussion'],
      'com.issue': ['Issue', 'Issue'],
      'com.backModels': ['返回全部模型', 'Back to all models'],
      'com.detailSum': ['本月合入 {merged} 条，仍在讨论 {open} 条', '{merged} merged, {open} in discussion this month'],
      'com.noCatMerge': ['本月没有这一类合入。', 'No merges in this category this month.'],
      'com.moreN': ['还有 {n} 条', '{n} more'],
      'com.discuss': ['仍在讨论', 'Still in discussion'],
      'com.noOpen': ['没有还开着的 PR。', 'No open PRs.'],
      'com.issueHero': ['六个类别同屏。每格标题固定，条目在格子里滚动。', 'Six categories on one screen. Fixed titles; entries scroll within each cell.'],
      'com.searchIssue': ['搜索类似问题', 'Search similar issues'],
      'com.monthLabel': ['本月', 'This month'],
      'com.openLabel': ['开放', 'Open'],
      'com.noSimilar': ['没有类似问题。', 'No similar issues.'],
      'com.noMonthCat': ['本月还没有这一类。', 'No issues this month.'],
      'com.glossary': ['名词说明', 'Glossary'],
      'com.overview': ['总览', 'Overview'],
      'com.featureCount': ['{total} 个特性，{active} 个最近有动态', '{total} features, {active} with recent activity'],
      'com.none': ['暂无', 'None'],
      'com.principles': ['原理解读', 'Principle guide'],
      'com.backFeatures': ['返回全部特性', 'Back to all features'],
      'com.backPrinciple': ['返回特性介绍', 'Back to feature overview'],
      'com.officialDoc': ['官方说明', 'Official docs'],
      'com.all': ['全部', 'All'],
      'com.recentDaily': ['最近动态', 'Recent activity'],
      'com.recentDailyOf': ['{family} 的最近动态', '{family} recent activity'],
      'com.noDaily': ['还没有相关动态。', 'No related activity yet.'],
      'com.noDailyOf': ['这个类别还没有相关动态。', 'No activity for this family.'],
      'com.detailToday': ['{day} · 今天', '{day} · Today'],
      'com.noRecent14': ['近 14 天没有匹配到相关 PR 或 Issue。', 'No related PR or Issue in the last 14 days.'],
      'com.principleKicker': ['原理解读', 'Principle guide'],
      'com.scene': ['原理图', 'Diagram'],
      'com.theory': ['原理', 'How it works'],
      'com.points': ['要点', 'Key points'],
      'com.support': ['支持范围', 'Support'],
      'com.example': ['对照', 'Example'],
      'com.applies': ['适用范围', 'Applies to'],
      'com.enable': ['怎么启用', 'How to enable'],
      'com.notes': ['注意', 'Notes'],
      'com.sources': ['依据', 'Sources'],
      'com.officialFeature': ['官方特性说明', 'Official feature docs'],
      'com.statusHero': ['统计到 {today}。合入按合并日，Issue 按提出日。', 'Through {today}. Merges by merge day, issues by creation day.'],
      'com.prMergedBox': ['PR 合入', 'PR merged'],
      'com.todayMerged': ['今日合入', 'Merged today'],
      'com.weekMerged': ['本周合入', 'Merged this week'],
      'com.todayNew': ['今日新增', 'New today'],
      'com.weekNew': ['本周新增', 'New this week'],
      'com.monthNew': ['本月新增', 'New this month'],
      'com.higher': ['高于上周', 'Above last week'],
      'com.lower': ['低于上周', 'Below last week'],
      'com.flat': ['与上周持平', 'Same as last week'],
      'com.chartMerges': ['近 14 天 PR 合入', 'PR merges (14d)'],
      'com.todayHint': ['当日合并', 'Merged that day'],
      'com.monthSince': ['{n} 月起', 'since month {n}'],
      'com.todayIssueHint': ['当日提出', 'Opened that day'],
      'com.monthIssueHint': ['本月提出', 'This month'],
      'com.peopleStat': ['本周 {week} 人有动态，上周 {prev} 人。', '{week} active this week, {prev} last week.'],
      'com.joined': ['新出现：{names}', 'New: {names}'],
      'com.quiet': ['未再出现：{names}', 'Gone quiet: {names}'],
      'com.fromCodeowners': ['来自 CODEOWNERS。', 'From CODEOWNERS.'],
      'com.nonePeople': ['无', 'None'],
      'struct.graph': ['全图', 'Full graph'],
      'struct.path2': ['路径', 'Path'],
      'struct.weightDash': ['权重虚线', 'Weight (dashed)'],
      'struct.tensorSolid': ['张量实线', 'Tensor (solid)'],
      'struct.residSolid': ['残差实线', 'Residual (solid)'],
      'struct.peers': ['组合权重', 'Combined weights'],
      'struct.section': ['层段', 'Section'],
      'struct.hint.graph': ['点卡片看详情，点融合块钻取内部，组合权重会一起显示', 'Click a card for detail; click a fusion to drill in; combined weights show together'],
      'struct.export': ['导出', 'Export'],
      'struct.exportCsv': ['导出 CSV', 'Export CSV'],
      'struct.exportJson': ['导出 JSON', 'Export JSON'],
      'struct.file': ['文件', 'File'],
      'struct.func': ['函数', 'Function'],
      'struct.noteLabel': ['说明', 'Note'],
      'struct.fusionHint': ['点击融合内部算子查看 shape、文件和函数。', 'Click an inner op to see its shape, file and function.'],
      'struct.selectHint': ['点击色块查看 shape、文件和函数；点 FUSION 色块钻取内部算子。', 'Click a card for its shape, file and function; click a FUSION card to drill into its inner ops.'],
      'struct.fusionNote': ['这一次调用内部的算子。外面的色块仍是这一整个核。', 'This call runs its inner ops. The outer card is still the whole kernel.'],
    }
    const ZH = {}
    const EN = {}
    for (const [key, pair] of Object.entries(TEXT)) { ZH[key] = pair[0]; EN[key] = pair[1] }

    // ---------------------------------------------------------------------
    // CSS（全部用 --dsw-alias-* token，类名 pae- 前缀）
    // ---------------------------------------------------------------------
    const CSS = `
.pae-root{--pae-bg:var(--dsw-alias-bg-base);--pae-layer-1:var(--dsw-alias-bg-layer-1);--pae-layer-2:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1));--pae-border:var(--dsw-alias-border-l1);--pae-border-strong:var(--dsw-alias-border-l2,var(--dsw-alias-border-l1));--pae-text:var(--dsw-alias-label-primary);--pae-text-2:var(--dsw-alias-label-secondary);--pae-text-3:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));--pae-dim:var(--dsw-alias-label-dimmed,var(--dsw-alias-label-secondary));--pae-brand:var(--dsw-alias-brand-primary);--pae-success:var(--dsw-alias-state-success-primary);--pae-error:var(--dsw-alias-state-error-primary);--pae-warn:var(--dsw-alias-state-warn-primary);--pae-hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,var(--dsw-alias-bg-base) 92%,var(--dsw-alias-label-primary) 8%));--pae-focus:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary));--pae-fg-on-brand:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-base));--pae-radius-sm:var(--dsw-radius-sm,6px);--pae-radius-md:var(--dsw-radius-md,8px);--pae-radius-lg:var(--dsw-radius-lg,12px);display:flex;flex-direction:column;height:100%;min-height:0;background:var(--pae-bg);color:var(--pae-text);font-size:13px;line-height:1.55;overflow:hidden}
.pae-top{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:10px 16px;border-bottom:1px solid var(--pae-border)}
.pae-brand{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}
.pae-brandMark{width:10px;height:22px;border-radius:3px;background:linear-gradient(180deg,var(--dsw-alias-brand-primary),var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)))}
.pae-topSpacer{flex:1}
.pae-tabs{flex:0 0 auto;display:flex;gap:2px;padding:0 12px;border-bottom:1px solid var(--pae-border);overflow-x:auto}
.pae-tab{display:inline-flex;align-items:center;gap:6px;padding:9px 12px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--pae-text-2);font-size:13px;cursor:pointer;white-space:nowrap}
.pae-tab:hover{color:var(--pae-text);background:var(--pae-hover)}
.pae-tab.active{color:var(--pae-brand);border-bottom-color:var(--pae-brand);font-weight:600}
.pae-body{flex:1;min-height:0;overflow:auto;padding:16px}
.pae-page{display:flex;flex-direction:column;gap:14px}
.pae-split{display:grid;grid-template-columns:300px 1fr;gap:14px;align-items:start}
.pae-card{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md)}
.pae-cardHead{padding:10px 14px;border-bottom:1px solid var(--pae-border);font-weight:600;display:flex;align-items:center;gap:8px;justify-content:space-between}
.pae-cardBody{padding:12px 14px}
.pae-field{display:flex;flex-direction:column;gap:4px;margin-bottom:10px}
.pae-label{font-size:12px;color:var(--pae-text-2)}
.pae-input,.pae-select{box-sizing:border-box;width:100%;padding:6px 9px;border:1px solid var(--pae-border-strong);border-radius:var(--pae-radius-sm);background:var(--pae-bg);color:var(--pae-text);font-size:13px;font-family:inherit}
.pae-input:focus,.pae-select:focus{outline:none;border-color:var(--pae-focus)}
.pae-row{display:flex;gap:8px;align-items:flex-end}
.pae-row>.pae-field{flex:1}
.pae-btn{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px solid var(--pae-border-strong);border-radius:var(--pae-radius-sm);background:var(--pae-layer-2);color:var(--pae-text);font-size:13px;cursor:pointer}
.pae-btn:hover{background:var(--pae-hover)}
.pae-btn:disabled{opacity:.5;cursor:default}
.pae-btn.primary{background:var(--pae-brand);border-color:transparent;color:var(--pae-fg-on-brand)}
.pae-btn.primary:hover{filter:brightness(1.05);background:var(--pae-brand)}
.pae-btn.ghost{border-color:transparent;background:transparent;color:var(--pae-text-2)}
.pae-btn.ghost:hover{color:var(--pae-text);background:var(--pae-hover)}
.pae-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.pae-kpi{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px 14px}
.pae-kpiLabel{font-size:12px;color:var(--pae-text-2)}
.pae-kpiValue{font-size:22px;font-weight:700;margin-top:2px}
.pae-kpiUnit{font-size:12px;color:var(--pae-dim);margin-left:4px}
.pae-table{width:100%;border-collapse:collapse;font-size:12px}
.pae-table th,.pae-table td{text-align:left;padding:6px 9px;border-bottom:1px solid var(--pae-border)}
.pae-table th{color:var(--pae-text-2);font-weight:600;position:sticky;top:0;background:var(--pae-layer-1)}
.pae-table tbody tr:hover{background:var(--pae-hover)}
.pae-tableScroll{max-height:420px;overflow:auto;border:1px solid var(--pae-border);border-radius:var(--pae-radius-sm)}
.pae-num{text-align:right;font-variant-numeric:tabular-nums}
.pae-chip{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:11px;border:1px solid var(--pae-border-strong);color:var(--pae-text-2)}
.pae-note{padding:9px 12px;border-radius:var(--pae-radius-sm);font-size:12px;background:var(--pae-layer-1);border:1px solid var(--pae-border);color:var(--pae-text-2)}
.pae-note.warn{border-color:var(--pae-warn);color:var(--dsw-alias-state-warn-label,var(--pae-text-2))}
.pae-note.error{border-color:var(--pae-error);color:var(--dsw-alias-state-error-label,var(--pae-text-2))}
.pae-empty,.pae-error{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:36px 20px;color:var(--pae-text-2);text-align:center}
.pae-spin{display:inline-block;width:14px;height:14px;border:2px solid var(--pae-border-strong);border-top-color:var(--pae-brand);border-radius:50%;animation:paeSpin .7s linear infinite}
@keyframes paeSpin{to{transform:rotate(360deg)}}
.pae-legend{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:12px;color:var(--pae-text-2)}
.pae-legendItem{display:inline-flex;align-items:center;gap:5px}
.pae-sw{width:11px;height:11px;border-radius:3px;display:inline-block;flex:0 0 auto}
.pae-breadcrumb{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--pae-text-2);flex-wrap:wrap}
.pae-node{display:inline-flex;flex-direction:column;gap:2px;padding:6px 9px;border:1px solid var(--pae-border-strong);border-radius:var(--pae-radius-sm);background:var(--pae-layer-2);font-size:12px;cursor:pointer;min-width:0;max-width:320px}
.pae-node:hover{border-color:var(--pae-focus)}
.pae-node.fusion{border-color:var(--dsw-alias-state-business-primary,var(--pae-brand))}
.pae-nodeName{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:5px}
.pae-nodeMeta{font-size:11px;color:var(--pae-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pae-flow{display:flex;flex-direction:column;gap:6px}
.pae-flowRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pae-flowArrow{color:var(--pae-dim)}
.pae-graphCard{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:10px 12px}
.pae-graphTitle{font-size:12px;color:var(--pae-text-2);margin-bottom:8px}
.pae-branch{border:1px dashed var(--pae-border);border-radius:6px;padding:6px;flex:1;min-width:0}
.pae-branchTitle{font-size:11px;color:var(--pae-text-3);margin-bottom:4px}
.pae-range{flex:1;min-width:70px;accent-color:var(--pae-brand)}
.pae-gwrap{overflow:auto;border:1px solid var(--pae-border);border-radius:var(--pae-radius-sm);background:var(--pae-bg);position:relative}
.pae-gframe{fill:none;stroke:var(--pae-border-strong);stroke-width:1;stroke-dasharray:6 4;pointer-events:none}
.pae-gedge{stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;fill:none}
.pae-gedge.dash{stroke-dasharray:6 4}
.pae-pipe{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px;border-radius:12px;background:var(--pae-layer-2);border:1px solid var(--pae-border);margin-bottom:12px}
.pae-chev{color:var(--pae-dim);font-size:13px;padding:0 1px}
.pae-spill{flex:0 0 128px;width:128px;border:1px solid transparent;background:transparent;color:var(--pae-text-2);border-radius:999px;padding:7px 8px;font-size:13px;line-height:1.3;text-align:center;cursor:pointer;font-family:inherit}
.pae-spill b{font-size:13px;font-weight:650}
.pae-spill:hover{color:var(--pae-text);background:var(--pae-hover)}
.pae-spill.on{background:var(--dsw-alias-interactive-bg-selected,var(--pae-hover));border-color:var(--dsw-alias-interactive-border-selected,var(--pae-focus));color:var(--pae-text);box-shadow:0 0 0 1px var(--dsw-alias-interactive-border-selected,var(--pae-focus))}
.pae-structWork{display:grid;grid-template-columns:1fr 360px;gap:14px;align-items:start}
.pae-structStage{min-width:0;display:flex;flex-direction:column;gap:8px}
.pae-ghead{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.pae-gheadTitle{font-size:14px;font-weight:650}
.pae-gheadNote{font-size:12px;color:var(--pae-text-2);margin-top:3px}
.pae-back{display:inline-flex;align-items:center;gap:4px;margin:0 0 6px;border:1px solid var(--pae-border);background:var(--pae-layer-1);border-radius:999px;padding:3px 10px;font-size:12px;cursor:pointer;color:var(--pae-text);font-family:inherit}
.pae-back:hover{background:var(--pae-hover)}
.pae-structSide{min-width:0;height:clamp(320px,calc(100vh - 340px),760px);overflow:auto;padding-right:2px}
.pae-sideHead{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px}
.pae-sideName{font-size:16px;font-weight:650;line-height:1.35;word-break:break-word}
.pae-sideKind{flex:0 0 auto;margin-top:2px;padding:3px 10px;border-radius:999px;background:var(--pae-layer-2);color:var(--pae-text-2);font-size:12px;font-weight:650;line-height:1.5}
.pae-sideShape{margin:0 0 14px;font-family:ui-monospace,Consolas,monospace;font-size:13px;line-height:1.5;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:8px;padding:9px 11px;word-break:break-word}
.pae-sideLead{margin:0 0 12px;font-size:14px;line-height:1.6;color:var(--pae-text-2)}
.pae-terms,.pae-src{width:100%;border-collapse:collapse;margin:0 0 14px;font-size:13px}
.pae-terms caption,.pae-src caption{caption-side:top;text-align:left;padding:0 0 6px;font-size:11px;letter-spacing:.14em;font-weight:700;color:var(--pae-text-3)}
.pae-terms th,.pae-terms td,.pae-src th,.pae-src td{text-align:left;vertical-align:top;padding:8px 0;border-top:1px solid var(--pae-border);line-height:1.5}
.pae-terms th{width:46%;padding-right:12px;font-family:ui-monospace,Consolas,monospace;font-size:12px;word-break:break-word}
.pae-terms td{color:var(--pae-text-2)}
.pae-src th{width:1%;white-space:nowrap;padding-right:12px;color:var(--pae-text-2);font-weight:650;font-size:12px}
.pae-src td{overflow-wrap:anywhere}
.pae-profiles{margin:0 0 14px}
.pae-profilesLabel{margin:0 0 8px;font-size:11px;letter-spacing:.14em;font-weight:700;color:var(--pae-text-3)}
.pae-profiles ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.pae-profiles li{display:flex;align-items:flex-start;gap:8px;margin:0;padding:8px 10px;border:1px solid var(--pae-border);border-left:3px solid var(--pae-border-strong);border-radius:8px;background:var(--pae-layer-1)}
.pae-profIdx{flex:0 0 18px;width:18px;height:18px;margin-top:1px;border-radius:999px;background:var(--pae-layer-2);color:var(--pae-text-2);font-size:11px;font-weight:700;line-height:18px;text-align:center}
.pae-profiles code{flex:1;min-width:0;font-family:ui-monospace,Consolas,monospace;font-size:12px;line-height:1.45;overflow-wrap:anywhere}
.pae-sideNote{margin:0;font-size:13px;line-height:1.6;color:var(--pae-text-2)}
.pae-sideNoteLabel{margin:0 0 6px;font-size:11px;letter-spacing:.14em;font-weight:700;color:var(--pae-text-3)}
.pae-emptySide{margin-top:56px;text-align:center;color:var(--pae-text-3);font-size:13px;line-height:1.7;padding:0 10px}
.pae-ops{display:flex;flex-wrap:wrap;gap:8px}
.pae-opChip{padding:4px 10px;border-radius:999px;background:var(--pae-layer-2);border:1px solid var(--pae-border);font-size:12px;line-height:1.45}
.pae-gnodeText{font-size:10px;pointer-events:none}
/* 结构图专用配色变量：浅色默认对应网页五色；深色按宿主 data-ds-dark-theme 用 alias token 调整填色/边框/对比度 */
.pae-root{--pae-struct-tensor-fill:#e7f6df;--pae-struct-tensor-stroke:#c5e0b4;--pae-struct-tensor-ink:#2f6b45;--pae-struct-weight-fill:#f6ead2;--pae-struct-weight-stroke:#e4cf9e;--pae-struct-weight-ink:#7a5a22;--pae-struct-op-fill:#fff2ac;--pae-struct-op-stroke:#ead56a;--pae-struct-op-ink:#6a5a16;--pae-struct-fusion-fill:#fbe7e6;--pae-struct-fusion-stroke:#f0c9c7;--pae-struct-fusion-ink:#8a4548;--pae-struct-cache-fill:#e3eef8;--pae-struct-cache-stroke:#b5cbe4;--pae-struct-cache-ink:#2a5278;--pae-struct-plus-fill:#ffffff;--pae-struct-plus-stroke:#d5ddd6;--pae-struct-plus-ink:#8b948c;--pae-struct-tensor-swatch:#7dbe86;--pae-struct-weight-swatch:#e3c27a;--pae-struct-op-swatch:#f0d35a;--pae-struct-fusion-swatch:#e7b4b2;--pae-struct-cache-swatch:#7aa4cc;--pae-struct-sel:#7c6bb5;--pae-struct-flow:#3e6554;--pae-struct-weight-line:#927042;--pae-struct-frame:#d5ddd6;--pae-struct-frame-text:#5c6b63;--pae-struct-title:#243028;--pae-struct-sub:#7d8b82}
body[data-ds-dark-theme] .pae-root{--pae-struct-tensor-fill:color-mix(in srgb,#2f6b45 36%,var(--dsw-alias-bg-layer-1,#1a1f1c));--pae-struct-tensor-stroke:color-mix(in srgb,#7dbe86 62%,var(--dsw-alias-border-l2,#2c3530));--pae-struct-tensor-ink:color-mix(in srgb,#8fce9c 70%,var(--dsw-alias-label-primary,#e7eee9));--pae-struct-weight-fill:color-mix(in srgb,#7a5a22 38%,var(--dsw-alias-bg-layer-1,#1a1f1c));--pae-struct-weight-stroke:color-mix(in srgb,#e3c27a 58%,var(--dsw-alias-border-l2,#2c3530));--pae-struct-weight-ink:color-mix(in srgb,#e3c27a 72%,var(--dsw-alias-label-primary,#e7eee9));--pae-struct-op-fill:color-mix(in srgb,#6a5a16 40%,var(--dsw-alias-bg-layer-1,#1a1f1c));--pae-struct-op-stroke:color-mix(in srgb,#f0d35a 56%,var(--dsw-alias-border-l2,#2c3530));--pae-struct-op-ink:color-mix(in srgb,#f0d35a 72%,var(--dsw-alias-label-primary,#e7eee9));--pae-struct-fusion-fill:color-mix(in srgb,#8a4548 40%,var(--dsw-alias-bg-layer-1,#1a1f1c));--pae-struct-fusion-stroke:color-mix(in srgb,#e7b4b2 56%,var(--dsw-alias-border-l2,#2c3530));--pae-struct-fusion-ink:color-mix(in srgb,#e7b4b2 72%,var(--dsw-alias-label-primary,#e7eee9));--pae-struct-cache-fill:color-mix(in srgb,#2a5278 38%,var(--dsw-alias-bg-layer-1,#1a1f1c));--pae-struct-cache-stroke:color-mix(in srgb,#7aa4cc 56%,var(--dsw-alias-border-l2,#2c3530));--pae-struct-cache-ink:color-mix(in srgb,#7aa4cc 70%,var(--dsw-alias-label-primary,#e7eee9));--pae-struct-tensor-swatch:color-mix(in srgb,#7dbe86 78%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-weight-swatch:color-mix(in srgb,#e3c27a 78%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-op-swatch:color-mix(in srgb,#f0d35a 78%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-fusion-swatch:color-mix(in srgb,#e7b4b2 78%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-cache-swatch:color-mix(in srgb,#7aa4cc 78%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-sel:color-mix(in srgb,#b3a4e0 70%,var(--dsw-alias-label-primary,#e7eee9));--pae-struct-flow:color-mix(in srgb,#9fc3ae 55%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-weight-line:color-mix(in srgb,#d3b583 55%,var(--dsw-alias-label-secondary,#9aa59c));--pae-struct-frame:var(--dsw-alias-border-l2,#2c3530);--pae-struct-frame-text:var(--dsw-alias-label-secondary,#9aa59c);--pae-struct-title:var(--dsw-alias-label-primary,#e7eee9);--pae-struct-sub:var(--dsw-alias-label-secondary,#9aa59c)}
.pae-ghover{position:absolute;pointer-events:none;background:var(--pae-layer-2);border:1px solid var(--pae-border-strong);border-radius:6px;padding:5px 8px;font-size:11px;max-width:260px;z-index:5;box-shadow:0 4px 14px rgba(0,0,0,.18)}
.pae-drop{border:1px dashed var(--pae-border-strong);border-radius:8px;padding:12px;text-align:center;color:var(--pae-text-3);font-size:12px;cursor:pointer}
.pae-drop.over{border-color:var(--pae-brand);color:var(--pae-brand)}
.pae-colsMenu{display:flex;flex-wrap:wrap;gap:4px;max-width:420px}
.pae-colChip{display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 7px;border-radius:999px;border:1px solid var(--pae-border-strong);cursor:pointer;color:var(--pae-text-2)}
.pae-colChip.on{background:var(--pae-brand);border-color:transparent;color:var(--pae-fg-on-brand)}
.pae-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:0 0 auto;margin-right:6px}
.pae-hero{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-lg);padding:16px 18px}
.pae-heroLabel{font-size:12px;color:var(--pae-text-2);letter-spacing:.02em}
.pae-heroValue{font-size:34px;font-weight:700;line-height:1.15;margin-top:2px;font-variant-numeric:tabular-nums}
.pae-heroUnit{font-size:16px;font-weight:600;color:var(--pae-text-2);margin-left:6px}
.pae-active{display:flex;flex-direction:column;gap:8px;padding:4px 2px}
.pae-activeHead{font-size:11px;letter-spacing:.08em;color:var(--pae-brand);font-weight:700}
.pae-activeName{font-size:13px;color:var(--pae-brand)}
.pae-metaGrid{display:flex;flex-wrap:wrap;gap:6px 22px}
.pae-meta{display:flex;flex-direction:column;gap:1px;min-width:64px}
.pae-meta span{font-size:11px;color:var(--pae-text-2)}
.pae-meta b{font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
.pae-kpis4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.pae-pill{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:var(--pae-layer-2);border:1px solid var(--pae-border);font-size:11px;color:var(--pae-text-2);font-variant-numeric:tabular-nums}
.pae-donutWrap{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
.pae-donutLegend{display:flex;flex-direction:column;gap:5px;flex:1;min-width:230px}
.pae-lgRow{display:flex;align-items:center;gap:8px;font-size:12px}
.pae-lgName{flex:1;color:var(--pae-text)}
.pae-lgVal{font-variant-numeric:tabular-nums}
.pae-lgPct{width:52px;text-align:right;color:var(--pae-text-2);font-variant-numeric:tabular-nums}
.pae-formula{background:var(--pae-layer-2);border:1px solid var(--pae-border);border-radius:var(--pae-radius-sm);padding:10px 12px;font-size:12px;line-height:1.8;font-variant-numeric:tabular-nums}
.pae-formulaHead{font-weight:700;margin-bottom:4px}
.pae-formulaResult{margin-top:8px;padding:6px 10px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);font-weight:700;font-size:13px}
.pae-wblock{border:1px solid var(--pae-border);border-radius:var(--pae-radius-sm);margin-top:10px;overflow:hidden}
.pae-wblock>summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;cursor:pointer;font-size:12px;background:var(--pae-layer-2)}
.pae-wblock>summary::-webkit-details-marker{display:none}
.pae-wbTitle{font-weight:600}
.pae-wbMeta{font-size:11px;color:var(--pae-text-2);font-variant-numeric:tabular-nums}
.pae-mdList{display:flex;flex-direction:column;gap:10px}
.pae-mdCard{border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:10px 12px}
.pae-mdHead{display:flex;align-items:center;justify-content:space-between;gap:10px}
.pae-mdLabel{display:inline-flex;align-items:center;font-size:12px;font-weight:600}
.pae-mdValue{font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
.pae-mdPct{font-size:11px;color:var(--pae-text-3);margin:1px 0 6px}
.pae-mdStep{display:grid;grid-template-columns:minmax(120px,auto) 1fr auto;gap:8px 12px;align-items:baseline;padding:2px 0;border-top:1px dashed var(--pae-border)}
.pae-mdStep:first-of-type{border-top:none}
.pae-mdStepK{font-size:11px;color:var(--pae-text-2);white-space:nowrap}
.pae-mdStep code{font-size:11px;color:var(--pae-text-2);word-break:break-word;line-height:1.5}
.pae-mdStepV{font-size:11px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
/* ---- 调度仿真（对齐原网页：左参数区 + 右结果区双栏） ---- */
.pae-schedSplit{display:grid;grid-template-columns:372px minmax(0,1fr);gap:14px;align-items:start}
.pae-schedPage{display:flex;flex-direction:column;gap:12px}
.pae-schedLeft{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0;position:sticky;top:0;max-height:calc(100vh - 130px);overflow-y:auto;padding-right:4px}
.pae-schedRight{display:flex;flex-direction:column;gap:14px;min-width:0;min-height:0}
.pae-schedRow{margin-bottom:10px}
.pae-schedRowHead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;min-width:0}
.pae-schedCode{font:600 11.5px ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--pae-text-2);background:var(--pae-layer-2);padding:1px 6px;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pae-pbase{font-size:11px;color:var(--pae-text-3);white-space:nowrap;padding-left:8px;flex:0 0 auto}
.pae-pbase.diff{color:var(--pae-warn);font-weight:600}
.pae-schedCards{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch}
.pae-schedCard{flex:1 1 116px;min-width:108px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:8px;padding:5px 9px 6px;min-width:0}
.pae-schedCard.key{border-color:var(--pae-brand);border-width:1.5px}
.pae-schedCard .cl{font-size:11px;color:var(--pae-text-2);display:flex;align-items:center;justify-content:space-between;gap:4px;white-space:nowrap;min-width:0}
.pae-schedCard .clt{overflow:hidden;text-overflow:ellipsis}
.pae-schedCard .clb{flex:0 0 auto;font-size:9.5px;white-space:nowrap}
.pae-cd{display:inline-block;border-radius:4px;padding:0 4px;font-weight:600;font-variant-numeric:tabular-nums}
.pae-cd.up{color:#dc2626;background:rgba(220,38,38,.10)}
.pae-cd.down{color:#059669;background:rgba(5,150,105,.10)}
.pae-cd.flat{color:var(--pae-text-3);background:var(--pae-layer-2)}
.pae-schedCard .cv{font-size:17px;font-weight:700;margin:1px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pae-schedCard .cs{font-size:10.5px;color:var(--pae-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pae-schedCard.key .cl{color:var(--pae-brand)}
.pae-schedStats{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.pae-schedStat{flex:1 1 128px;min-width:116px;background:var(--pae-layer-2);border:1px solid var(--pae-border);border-radius:7px;padding:5px 9px}
.pae-schedStat i{font-style:normal;display:block;font-size:11px;color:var(--pae-text-2)}
.pae-schedStat b{font-size:14px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.pae-schedAnchor{display:inline-block;background:var(--pae-layer-2);border:1px solid var(--pae-border);color:var(--pae-text-2);font-size:11px;padding:2px 9px;border-radius:6px;margin:0 6px 6px 0;line-height:1.7}
.pae-schedSec{font-size:11px;font-weight:600;color:var(--pae-text-2);margin:12px 0 5px;padding-bottom:3px;border-bottom:1px solid var(--pae-border)}
.pae-schedHint{padding:30px 20px;border:1px dashed var(--pae-border-strong);border-radius:10px;text-align:center;color:var(--pae-text-3)}
.pae-schedHint h3{margin:0 0 8px;font-size:16px;font-weight:700;color:var(--pae-text)}
.pae-schedHint p{margin:0;font-size:12px;line-height:1.7}
.pae-schedCharts{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.pae-schedPair{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}
/* 数据源：紧凑可展开区（已运行页面收起为一条，不遮住并行/服务参数首屏） */
.pae-schedSrc{border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);background:var(--pae-layer-1)}
.pae-schedSrc[open]{border-color:var(--pae-border-strong)}
.pae-schedSrcSummary{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer;list-style:none;user-select:none}
.pae-schedSrcSummary::-webkit-details-marker{display:none}
.pae-schedSrcSummary::before{content:'▸';flex:0 0 auto;color:var(--pae-text-3);font-size:12px;transition:transform .12s ease}
.pae-schedSrc[open] .pae-schedSrcSummary::before{transform:rotate(90deg)}
.pae-schedSrcTitle{flex:0 0 auto;font-size:13px;font-weight:600}
.pae-schedSrcMeta{flex:1;min-width:0;font-size:11px;color:var(--pae-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;text-align:right}
.pae-schedSrcBody{padding:0 12px 12px}
/* 并行策略（DP/TP/PP/EP）：服务参数上方，PD 混部一组 / 分离 P、D 两组 */
.pae-parGroup{margin-bottom:10px}
.pae-parGroup:last-child{margin-bottom:0}
.pae-parHead{font-size:12px;font-weight:700;color:var(--pae-text-2);margin-bottom:8px}
.pae-parGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.pae-parField{display:flex;flex-direction:column;gap:4px;min-width:0}
.pae-parLabel{display:flex;align-items:center;gap:4px;min-width:0}
.pae-parLabel code{font:600 11px ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--pae-text-2)}
.pae-parLabel .pae-pbase{font-size:10px;padding-left:0;overflow:hidden;text-overflow:ellipsis}
.pae-parField .pae-input{width:100%}
@media (max-width:1120px){.pae-schedSplit{grid-template-columns:1fr}.pae-schedCharts{grid-template-columns:1fr}.pae-schedPair{grid-template-columns:1fr}}
@media (max-width:900px){.pae-split{grid-template-columns:1fr}.pae-kpis,.pae-kpis4{grid-template-columns:repeat(2,1fr)}.pae-mdStep{grid-template-columns:1fr}}
/* ---- Host 分析（对齐原网页 host-analysis 布局） ---- */
.pae-hostTop{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:2px 0 10px}
.pae-hostLimit{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--pae-text-2);white-space:nowrap}
.pae-hostLimit .pae-select{width:auto;padding:4px 8px;font-size:12px}
.pae-heroHost{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:28px 18px;border:2px dashed var(--pae-border-strong);border-radius:var(--pae-radius-lg);cursor:pointer;transition:border-color .15s,background .15s}
.pae-heroHost.over{border-color:var(--pae-brand);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.pae-heroHost h3{margin:0;font-size:17px;font-weight:700}
.pae-heroHost p{margin:0;font-size:12px;color:var(--pae-text-2);max-width:560px;line-height:1.6}
.pae-heroHost .pae-note{max-width:560px;width:100%}
.pae-hostSplit{display:grid;grid-template-columns:268px minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:14px;align-items:stretch;flex:1;min-height:0}
.pae-hostPage{height:100%;min-height:0}
.pae-hostLeft{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:auto;padding-right:2px}
.pae-hostRight{display:block;min-width:0;min-height:0;overflow:auto;padding-right:2px}
.pae-listHead{padding:0 2px 8px}
.pae-listTitle{font-size:13px;font-weight:700}
.pae-listMeta{font-size:11px;color:var(--pae-text-3);margin-top:1px}
.pae-listTools{display:flex;gap:6px;align-items:center;padding-bottom:8px}
.pae-listTools .pae-input{flex:1;min-width:0;padding:5px 8px}
.pae-fieldWrap{position:relative}
.pae-menu{position:absolute;right:0;top:calc(100% + 4px);min-width:250px;background:var(--pae-layer-2);border:1px solid var(--pae-border-strong);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:10px 12px;z-index:30;display:flex;flex-direction:column;gap:8px;font-size:12px}
.pae-menuRow{display:flex;gap:6px}
.pae-menuRow .pae-btn{flex:1;padding:4px 8px;font-size:12px}
.pae-menu input[type=checkbox]{accent-color:var(--pae-brand)}
.pae-menu label{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--pae-text)}
.pae-menu .pae-input{margin-top:2px}
.pae-tItems{display:flex;flex-direction:column;gap:2px;overflow:auto;min-height:0;max-height:none}
.pae-tItem{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;padding:6px 8px;border:1px solid transparent;border-radius:6px;cursor:pointer}
.pae-tItem:hover{background:var(--pae-hover)}
.pae-tItem.on{background:var(--pae-hover);border-color:var(--pae-brand)}
.pae-tName{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px}
.pae-tMeta{font-size:11px;color:var(--pae-text-3);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pae-tHide{border:0;background:none;color:var(--pae-text-3);cursor:pointer;grid-row:1/3;grid-column:2;align-self:start;font-size:13px;line-height:1.2}
.pae-tHide:hover{color:var(--pae-error)}
.pae-help{border:1px solid var(--pae-border);border-radius:8px;background:var(--pae-layer-1);padding:10px 12px;margin-bottom:12px}
.pae-helpHead{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.pae-helpHead b{font-size:13px}
.pae-helpHead .pae-btn{margin-left:auto}
.pae-help p{margin:0 0 8px;font-size:12px;color:var(--pae-text-3);line-height:1.45}
.pae-help dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0}
.pae-help dt{font-weight:600;font-size:12px}
.pae-help dd{margin:0;font-size:12px;color:var(--pae-text-2);line-height:1.45}
.pae-summar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.pae-kv{display:inline-flex;gap:6px;align-items:baseline;font-size:12px;padding:4px 11px;border:1px solid var(--pae-border);border-radius:999px;background:var(--pae-layer-1)}
.pae-kv .k{color:var(--pae-text-2)}
.pae-kv .v{font-weight:700;font-variant-numeric:tabular-nums}
.pae-jump{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.pae-jumpTitle{font-weight:700;font-size:14px}
.pae-jumpRight{margin-left:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pae-jumpSub{color:var(--pae-text-3);font-size:12px}
.pae-fieldHint{font-size:12px;color:var(--pae-text-3)}
.pae-cpuPick{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--pae-text-2)}
.pae-cpuPick .pae-select{width:auto;padding:4px 8px;font-size:12px}
.pae-pctNote{font-size:12px;color:var(--pae-text-2);margin:0 0 6px;line-height:1.5}
.pae-pctNote b{font-weight:700}
.pae-swatch{font-weight:700;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.pae-swatch.blue{color:#2563eb}
.pae-swatch.red{color:#dc2626}
.pae-pidWrap{overflow:auto;border:1px solid var(--pae-border);border-radius:8px;max-height:440px;margin-bottom:12px}
.pae-pidGrid{display:grid;grid-template-columns:72px minmax(96px,0.9fr) repeat(var(--pae-pid-cols,1),minmax(0,1fr));width:100%;min-width:100%}
.pae-pidHead,.pae-pidRow{display:contents}
.pae-pidHead .pae-pidCell{position:sticky;top:0;background:var(--pae-layer-2);font-weight:600;font-size:11px;padding:6px 8px;border-bottom:1px solid var(--pae-border);display:flex;align-items:center;gap:4px;min-width:0;z-index:1}
.pae-pidCell{padding:5px 8px;border-bottom:1px solid var(--pae-border);font-size:12px;font-variant-numeric:tabular-nums;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.5}
.pae-pidRow:last-child .pae-pidCell{border-bottom:none}
.pae-pidCell.pid,.pae-pidCell.comm{background:var(--pae-layer-2)}
.pae-pidCell.preempt{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,var(--pae-warn)) 7%,transparent)}
.pae-pidCell.resource{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,var(--pae-error)) 5%,transparent)}
.pae-pidCell.irq{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,var(--pae-brand)) 5%,transparent)}
.pae-pidCell.comm .pae-v{font-weight:600}
.pae-v.hi-blue{color:#2563eb;font-weight:700}
.pae-v.hi-red{color:#dc2626;font-weight:700}
.pae-q{flex:none;width:14px;height:14px;border-radius:50%;border:1px solid var(--pae-border-strong);display:inline-flex;align-items:center;justify-content:center;font-size:9.5px;cursor:help;color:var(--pae-text-3);line-height:1}
.pae-q:hover{color:var(--pae-brand);border-color:var(--pae-brand)}
.pae-sortBtn{border:1px solid var(--pae-border-strong);border-radius:4px;background:none;color:var(--pae-text-3);cursor:pointer;font-size:10px;padding:0 3px;line-height:1.4;flex:none}
.pae-sortBtn:hover{color:var(--pae-brand)}
.pae-sortBtn.on{color:var(--pae-brand);border-color:var(--pae-brand);font-weight:700}
.pae-chartBox{border:1px solid var(--pae-border);border-radius:8px;background:var(--pae-bg);overflow:hidden}
.pae-chartHead{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--pae-border)}
.pae-chartTitle{font-size:13px;font-weight:700}
.pae-chartPager{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--pae-text-2)}
.pae-chartPager button{padding:2px 10px;font-size:12px}
.pae-conclude{border:1px solid var(--pae-border);border-radius:8px;background:var(--pae-layer-1);padding:8px 12px;margin-bottom:10px}
.pae-concludeHead{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.pae-concludeHead b{font-size:14px}
.pae-concludeHead .pae-btn{margin-left:auto;padding:3px 10px;font-size:12px}
.pae-concludeBody{font-size:12.5px;line-height:1.6;color:var(--pae-text)}
.pae-concludeBody.is-wait{color:var(--pae-text-3)}
.pae-concludeBody h2{font-size:14px;margin:10px 0 4px}
.pae-concludeBody h3{font-size:13px;margin:10px 0 4px}
.pae-concludeBody p{margin:4px 0}
.pae-concludeBody ul{margin:4px 0;padding-left:1.4em}
.pae-concludeBody li{margin:3px 0}
.pae-concludeBody code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;background:color-mix(in srgb,var(--pae-bg) 60%,transparent);padding:0 3px;border-radius:3px}
.pae-concludeBody strong{font-weight:700}
.pae-chartSvg{display:block;width:100%;height:auto}
/* 已加载态：分析输入收进标题行里的可展开文件胶囊（展开面板绝对定位，不撑高首屏） */
.pae-hostCapsule{position:relative;flex:1 1 auto;min-width:0;max-width:520px;border:1px solid var(--pae-border-strong);border-radius:999px;background:var(--pae-layer-1)}
.pae-hostCapsule[open]{border-radius:var(--pae-radius-md);z-index:40}
.pae-hostCapsuleSummary{display:flex;align-items:center;gap:8px;padding:5px 12px;cursor:pointer;list-style:none;user-select:none;font-size:12px}
.pae-hostCapsuleSummary::-webkit-details-marker{display:none}
.pae-hostCapsuleSummary::before{content:'▸';flex:0 0 auto;color:var(--pae-text-3);font-size:11px;transition:transform .12s ease}
.pae-hostCapsule[open] .pae-hostCapsuleSummary::before{transform:rotate(90deg)}
.pae-hostCapsuleName{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-weight:600;color:var(--pae-text)}
.pae-hostCapsuleHint{flex:0 0 auto;font-size:11px;color:var(--pae-text-3);white-space:nowrap}
.pae-hostCapsuleBody{position:absolute;left:0;top:calc(100% + 6px);width:min(470px,88vw);background:var(--pae-layer-1);border:1px solid var(--pae-border-strong);border-radius:var(--pae-radius-md);box-shadow:0 10px 28px rgba(0,0,0,.18);padding:10px 12px;z-index:30}
/* 左右工作区响应式独立滚动：右 PID 表下滚时左搜索/线程列表仍固定 */
.pae-jump{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;margin-bottom:6px;overflow:hidden;min-width:0}
.pae-jumpTitle{flex:0 1 auto;font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:36%}
.pae-jumpSub{flex:1 1 auto;min-width:0;color:var(--pae-text-3);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:1100px){.pae-hostSplit{grid-template-columns:1fr}.pae-hostPage{height:auto}}
@media (max-width:900px){.pae-jump{flex-wrap:wrap}.pae-jumpTitle{max-width:none}.pae-jumpSub{white-space:normal}}
/* ---- Profiling（对齐网页 workload-analysis 的信息结构） ---- */
.pae-profHero{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:26px 18px;border:2px dashed var(--pae-border-strong);border-radius:var(--pae-radius-lg)}
.pae-profHero h3{margin:0;font-size:16px;font-weight:700}
.pae-profHero p{margin:0;font-size:12px;color:var(--pae-text-2);max-width:620px;line-height:1.6}
.pae-profSum{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:10px 14px}
.pae-profKv{display:inline-flex;gap:6px;align-items:baseline;font-size:12px;padding:3px 10px;border:1px solid var(--pae-border);border-radius:999px;background:var(--pae-bg)}
.pae-profKv .k{color:var(--pae-text-2)}
.pae-profKv .v{font-weight:700;font-variant-numeric:tabular-nums}
.pae-profSrc{margin-left:auto;font-size:11px;color:var(--pae-text-3)}
.pae-profSplit{display:grid;grid-template-columns:300px minmax(0,1fr);gap:14px;align-items:start}
.pae-profLeft{display:flex;flex-direction:column;gap:14px;min-width:0}
.pae-profRight{display:flex;flex-direction:column;gap:14px;min-width:0}
.pae-modChips{display:flex;flex-wrap:wrap;gap:7px}
.pae-mc{display:inline-flex;align-items:center;gap:7px;padding:2px 10px 2px 8px;border:1px solid var(--pae-border);border-radius:8px;background:var(--pae-layer-2)}
.pae-mc.hi{border-color:var(--pae-brand);box-shadow:0 0 0 1px color-mix(in srgb,var(--pae-brand) 28%,transparent)}
.pae-mc .dot{width:10px;height:10px;border-radius:3px;flex:0 0 auto}
.pae-mc .n{color:var(--pae-text-2);font-size:11.5px;white-space:nowrap}
.pae-mc .u{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:21px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums}
.pae-mc.hi .u{color:var(--pae-brand)}
.pae-mc .p{color:var(--pae-text-3);font-size:10.5px;min-width:44px;text-align:right;font-variant-numeric:tabular-nums}
.pae-mc .badge{font-size:10px;font-weight:700;color:var(--pae-fg-on-brand);background:var(--pae-brand);border-radius:999px;padding:1px 7px;letter-spacing:.5px}
.pae-modTrack{display:flex;width:100%;height:8px;border-radius:5px;overflow:hidden;background:var(--pae-layer-2);margin-top:10px}
.pae-modTrack i{display:block;height:100%;min-width:0}
.pae-barIndet{display:block;height:100%;width:38%;background:var(--pae-brand);border-radius:4px;animation:paeIndet 1.1s ease-in-out infinite}
@keyframes paeIndet{0%{transform:translateX(-100%)}100%{transform:translateX(320%)}}
.pae-specNote{font-size:12px;color:var(--pae-text-2);margin-top:8px}
.pae-phaseBar{display:flex;align-items:center;gap:8px;font-size:12px;margin-bottom:8px}
.pae-phaseBar .tt{font-weight:700;font-size:13px}
.pae-phaseBar .sum{color:var(--pae-text-3)}
.pae-phaseToggle{margin-left:auto;border:1px solid var(--pae-border-strong);background:none;color:var(--pae-text-2);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer}
.pae-phaseToggle:hover{color:var(--pae-brand);border-color:var(--pae-brand)}
.pae-phaseTiles{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.pae-ph{display:flex;flex-direction:column;gap:2px;min-width:92px;padding:6px 10px;border:1px solid var(--pae-border);border-radius:7px;cursor:pointer;background:var(--pae-layer-2)}
.pae-ph:hover{border-color:var(--pae-brand)}
.pae-ph.on{border-color:var(--pae-brand);background:color-mix(in srgb,var(--pae-brand) 10%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--pae-brand) 38%,transparent)}
.pae-ph .nm{font-weight:700;font-size:12.5px}
.pae-ph.pre .nm{color:#1d4ed8}
.pae-ph.dec .nm{color:#16a34a}
.pae-ph .du{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;color:var(--pae-text-3);font-variant-numeric:tabular-nums}
.pae-archMeta{font-size:11px;color:var(--pae-text-2)}
.pae-arch{display:flex;flex-wrap:wrap;gap:3px;margin-top:8px;padding:3px 2px;box-sizing:border-box}
.pae-arch.multi{display:grid;row-gap:3px;align-items:stretch;width:100%}
.pae-archCell{flex:1 1 0;min-width:2px;height:16px;border-radius:2px;cursor:pointer;opacity:.85}
.pae-archCell:hover{opacity:1;outline:1px solid var(--pae-brand);outline-offset:1px}
.pae-archCell.on{box-shadow:0 0 0 2px var(--pae-brand) inset;opacity:1}
.pae-archCell.na{opacity:.16;cursor:default}
.pae-archNote{font-size:11px;color:var(--pae-text-3);margin-top:6px;line-height:1.5}
.pae-tree{display:flex;flex-direction:column;gap:1px;font-size:12px;max-height:560px;overflow:auto}
.pae-treeHint{font-size:11px;color:var(--pae-text-3);margin-left:auto}
.pae-tRow{display:flex;align-items:center;gap:6px;padding:2px 6px;border-radius:4px;cursor:pointer;min-width:0}
.pae-tRow:hover{background:var(--pae-hover)}
.pae-tRow.sel{background:var(--pae-hover);box-shadow:inset 0 0 0 1px var(--pae-brand)}
.pae-tAr{width:12px;flex:0 0 auto;color:var(--pae-text-3);font-size:10px;text-align:center}
.pae-tBw{width:10px;height:12px;border-radius:2px;flex:0 0 auto}
.pae-tLb{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pae-tTag{font-size:10px;color:var(--pae-text-2);border:1px solid var(--pae-border-strong);border-radius:999px;padding:0 5px;font-variant-numeric:tabular-nums;flex:0 0 auto}
.pae-tSub{font-size:11px;color:var(--pae-text-3);font-variant-numeric:tabular-nums;white-space:nowrap;margin-left:auto}
.pae-tSub.warn{color:var(--pae-warn)}
.pae-tKids{margin-left:14px;border-left:1px solid var(--pae-border);padding-left:6px;display:flex;flex-direction:column;gap:1px}
.pae-t1{font-weight:700}
.pae-bandWrap{position:relative}
.pae-band svg{display:block;width:100%;background:var(--pae-bg);border:1px solid var(--pae-border);border-radius:6px}
.pae-bandStat{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:11px;color:var(--pae-text-2);margin-top:6px;align-items:center}
.pae-bandStat .sw{width:7px;height:7px;border-radius:2px;display:inline-block;margin-right:3px}
.pae-scopeSeg{display:flex;gap:4px;flex-wrap:wrap}
.pae-scopeBtn{border:1px solid var(--pae-border-strong);background:none;color:var(--pae-text-2);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer}
.pae-scopeBtn.on{background:var(--pae-brand);border-color:transparent;color:var(--pae-fg-on-brand)}
.pae-scopeBtn:disabled{opacity:.5;cursor:default}
.pae-stTools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pae-tfilt{box-sizing:border-box;padding:4px 8px;border:1px solid var(--pae-border-strong);border-radius:6px;background:var(--pae-bg);color:var(--pae-text);font-size:12px;font-family:inherit;min-width:180px}
.pae-tfilt:focus{outline:none;border-color:var(--pae-focus)}
.pae-stWrap{overflow:auto;max-height:480px;border:1px solid var(--pae-border);border-radius:6px}
.pae-stTbl{width:100%;border-collapse:collapse;font-size:11.5px;min-width:940px}
.pae-stTbl th,.pae-stTbl td{padding:4px 7px;border-bottom:1px solid var(--pae-border);white-space:nowrap}
.pae-stTbl th{position:sticky;top:0;background:var(--pae-layer-2);cursor:pointer;font-weight:600;color:var(--pae-text-2);z-index:1}
.pae-stTbl th .arr{color:var(--pae-brand);font-size:9px;margin-left:3px}
.pae-stTbl th.l,.pae-stTbl td.l{text-align:left}
.pae-stTbl td.l{max-width:230px;overflow:hidden;text-overflow:ellipsis}
.pae-stTbl td{text-align:right;font-variant-numeric:tabular-nums;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.pae-stTbl tbody tr:hover td{background:color-mix(in srgb,var(--pae-brand) 6%,transparent)}
.pae-stTbl tfoot td{font-weight:700;background:var(--pae-layer-2)}
.pae-ut{font-variant-numeric:tabular-nums}
.pae-ut.top{font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.45);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.6)}
.pae-noutil{border:1px solid var(--pae-warn);color:var(--dsw-alias-state-warn-label,var(--pae-text-2));background:color-mix(in srgb,var(--pae-warn) 8%,transparent);border-radius:6px;padding:8px 10px;font-size:12px;margin-bottom:8px}
.pae-tblLegend{color:var(--pae-text-3);font-size:10.5px;line-height:1.5;padding:2px 2px 6px}
.pae-drw{position:fixed;top:0;right:0;bottom:0;width:380px;max-width:88vw;background:var(--pae-layer-1);border-left:1px solid var(--pae-border-strong);box-shadow:-8px 0 24px rgba(0,0,0,.18);z-index:60;display:flex;flex-direction:column;transform:translateX(102%);transition:transform .18s ease}
.pae-drw.open{transform:none}
.pae-drwHead{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--pae-border)}
.pae-drwTitle{font-weight:700;font-size:13px;word-break:break-all}
.pae-drwClose{margin-left:auto;border:0;background:none;color:var(--pae-text-2);font-size:15px;cursor:pointer;padding:2px 6px;border-radius:4px}
.pae-drwClose:hover{background:var(--pae-hover);color:var(--pae-text)}
.pae-drwBody{flex:1;overflow:auto;padding:10px 14px;font-size:12px}
.pae-drow{display:flex;gap:10px;padding:3px 0;border-bottom:1px dashed var(--pae-border)}
.pae-drow .k{flex:0 0 132px;color:var(--pae-text-2);word-break:break-all}
.pae-drow .v{flex:1;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;word-break:break-all;font-variant-numeric:tabular-nums}
@media (max-width:1100px){.pae-profSplit{grid-template-columns:1fr}}
/* ---- 社区日报（对齐原网页 community-daily 的模型总览 / Issue / 特性 / 社区状态布局） ---- */
/* 日报作用域蓝色：宿主 --dsw-alias-state-business-primary 在真实主题可能近黑，联合原网页 --blue(#0071e3)
   做可见蓝色，并按明暗主题分别取值；刷新/合入/非零计数等一律用它，不再依赖 --pae-brand。 */
.pae-root{
  --pae-com-blue: color-mix(in srgb, var(--dsw-alias-state-business-primary, #0071e3) 28%, #0071e3 72%);
  --pae-com-blue-soft: color-mix(in srgb, var(--pae-com-blue) 12%, transparent);
  --pae-com-blue-fg: #ffffff;
}
body[data-ds-dark-theme] .pae-root{
  --pae-com-blue: color-mix(in srgb, #0071e3 58%, #b9d4ff 42%);
  --pae-com-blue-soft: color-mix(in srgb, var(--pae-com-blue) 20%, transparent);
  --pae-com-blue-fg: #071d33;
}
.pae-com-subtabs{display:flex;gap:4px;flex-wrap:wrap}
.pae-com-subtabs .pae-tab{border:1px solid var(--pae-border-strong);border-radius:6px;border-bottom:2px solid transparent}
.pae-com-subtabs .pae-tab.active{border-color:var(--pae-brand);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pae-com-header{display:flex;flex-direction:column;gap:8px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:10px 14px}
.pae-com-headerTop{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.pae-com-title{flex:0 0 auto;font-size:15px;font-weight:700;white-space:nowrap}
.pae-com-refresh{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;padding:5px 14px;border:1px solid var(--pae-com-blue);border-radius:999px;background:var(--pae-com-blue);color:var(--pae-com-blue-fg);font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap}
.pae-com-refresh:hover{filter:brightness(1.08)}
.pae-com-subtabs{flex:1;min-width:0}
.pae-com-snapLine{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--pae-text-2);line-height:1.4;min-width:0}
.pae-com-snapTag{flex:0 0 auto;padding:1px 8px;border-radius:999px;background:var(--pae-layer-2);border:1px solid var(--pae-border);font-size:11px;color:var(--pae-text-2);font-weight:600}
.pae-com-snapWait{color:var(--pae-text-3)}
.pae-com-glossary{margin-bottom:12px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:10px 14px}
.pae-com-glossary summary{cursor:pointer;font-size:13px;font-weight:700}
.pae-com-glossaryGrid{display:grid;grid-template-columns:120px 1fr;gap:6px 12px;margin:10px 0 4px}
.pae-com-glossaryGrid dt{font-weight:700;color:var(--pae-text)}
.pae-com-glossaryGrid dd{margin:0;color:var(--pae-text-2);font-size:12px;line-height:1.55}
.pae-com-modelStage{display:grid;grid-template-columns:minmax(0,2fr) minmax(280px,1fr);gap:14px;align-items:start}
.pae-com-pane{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:14px;min-width:0}
.pae-com-familyPane,.pae-com-briefPane{display:flex;flex-direction:column;max-height:640px}
.pae-com-paneHead{flex:none;margin-bottom:10px}
.pae-com-paneHead h2{margin:0;font-size:20px;font-weight:700}
.pae-com-paneHead p{margin:2px 0 0;font-size:12px;color:var(--pae-text-2)}
.pae-com-search{box-sizing:border-box;width:100%;margin-top:10px;padding:7px 11px;border:1px solid var(--pae-border-strong);border-radius:var(--pae-radius-sm);background:var(--pae-bg);color:var(--pae-text);font-size:13px;font-family:inherit}
.pae-com-search:focus{outline:none;border-color:var(--pae-focus)}
.pae-com-familyScroll{flex:1;min-height:0;overflow:auto}
.pae-com-familyName{display:flex;justify-content:space-between;align-items:baseline;margin:10px 0 8px;padding-bottom:6px;border-bottom:1px solid var(--pae-border);font-size:16px;font-weight:700;position:sticky;top:0;background:var(--pae-layer-1);z-index:1}
.pae-com-familyName b{font-size:12px;font-weight:600;color:var(--pae-com-blue)}
.pae-com-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
.pae-com-tile{aspect-ratio:1;display:flex;flex-direction:column;justify-content:space-between;text-align:left;border:1px solid var(--pae-border);border-radius:14px;background:var(--pae-layer-2);padding:10px;cursor:pointer}
.pae-com-tile:hover{border-color:var(--pae-focus)}
.pae-com-tile strong{font-size:13px;font-weight:600;line-height:1.3;word-break:normal;overflow-wrap:break-word}
.pae-com-tile b{font-size:24px;font-weight:700;color:var(--pae-com-blue);line-height:1.1;font-variant-numeric:tabular-nums}
.pae-com-tile.quiet b{color:var(--pae-text-3)}
.pae-com-tile small{font-size:11px;color:var(--pae-text-2)}
.pae-com-briefGrid{flex:1;min-height:0;display:grid;grid-template-rows:repeat(3,minmax(0,1fr));gap:10px}
.pae-com-briefDay{display:flex;flex-direction:column;min-height:0;background:var(--pae-layer-2);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);overflow:hidden}
.pae-com-briefHead{flex:none;padding:10px 12px 6px}
.pae-com-briefHead h3{margin:0;font-size:16px;font-weight:700}
.pae-com-briefHead small{display:block;margin-top:3px;font-size:11px;color:var(--pae-text-2)}
.pae-com-briefBody{flex:1;min-height:0;overflow:auto;padding:0 12px 10px}
.pae-com-briefItem{margin:8px 0}
.pae-com-badge{display:inline-block;margin-right:6px;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--pae-com-blue-soft);color:var(--pae-com-blue)}
.pae-com-badge.open{background:var(--pae-hover);color:var(--pae-text-2)}
.pae-com-briefItem small{display:block;margin-top:2px;font-size:11px;color:var(--pae-text-3)}
.pae-com-link{color:var(--pae-brand);text-decoration:none;font-size:13px;line-height:1.45}
.pae-com-link:hover{text-decoration:underline}
.pae-com-tpair{min-width:0}
.pae-com-orig{margin:3px 0 0;color:var(--pae-text-3);font-size:12px;line-height:1.4}
.pae-com-tag{display:inline;margin:0 1px;padding:0 4px;border-radius:5px;font-weight:600;font-size:12px}
.pae-com-tag.tag-bug{color:#c41e3a;background:#fdecef}
.pae-com-tag.tag-feature{color:#0b6e4f;background:#e7f6ee}
.pae-com-tag.tag-perf{color:#9a5b00;background:#fff1d6}
.pae-com-tag.tag-doc{color:#5b3cc4;background:#efeaff}
.pae-com-tag.tag-rfc{color:#0b5cab;background:#e7f1ff}
.pae-com-tag.tag-ci{color:#0a6e8a;background:#e5f6fa}
.pae-com-tag.tag-misc{color:#5c6570;background:#eef0f3}
.pae-com-tag.tag-other{color:#3a3a3c;background:#f0f0f2}
.pae-com-empty{color:var(--pae-text-3);font-size:12px}
.pae-com-detailHead{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:12px;flex-wrap:wrap}
.pae-com-detailHead h2{margin:4px 0 0;font-size:26px;font-weight:700}
.pae-com-kicker{margin:0;color:var(--pae-text-2);font-size:12px;letter-spacing:.05em}
.pae-com-back{border:1px solid var(--pae-border-strong);border-radius:999px;background:var(--pae-layer-2);color:var(--pae-text);padding:7px 14px;font-size:13px;cursor:pointer}
.pae-com-back:hover{background:var(--pae-hover)}
.pae-com-catGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.pae-com-catCol{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px 14px;min-height:150px}
.pae-com-catCol h3,.pae-com-talk h3{margin:0 0 8px;font-size:13px;color:var(--pae-text-2);font-weight:700}
.pae-com-talk{margin-top:12px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px 14px}
.pae-com-catCol .pae-com-tpair,.pae-com-talk .pae-com-tpair{margin:7px 0}
.pae-com-issueHero{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;margin-bottom:10px;flex-wrap:wrap}
.pae-com-issueHero h2{margin:0;font-size:24px;font-weight:700}
.pae-com-issueHero p{margin:4px 0 0;font-size:12px;color:var(--pae-text-2)}
.pae-com-issueSearch{width:min(300px,40vw);margin-top:0}
.pae-com-summary{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:10px}
.pae-com-summaryCard{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:12px;padding:10px 12px}
.pae-com-summaryCard strong{display:block;font-size:15px;font-weight:700}
.pae-com-summaryCard b{font-size:24px;font-weight:700;color:var(--pae-com-blue);margin-top:2px;font-variant-numeric:tabular-nums}
.pae-com-summaryCard small{display:inline-block;margin-left:6px;font-size:11px;color:var(--pae-text-2)}
.pae-com-board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:12px}
.pae-com-boardCell{display:flex;flex-direction:column;min-height:0;max-height:340px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);overflow:hidden}
.pae-com-cellHead{flex:none;padding:10px 14px 6px}
.pae-com-cellHead h3{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0}
.pae-com-cellHead h3 strong{font-size:16px;font-weight:700}
.pae-com-cellHead h3 span{font-size:11px;color:var(--pae-text-2);white-space:nowrap}
.pae-com-cellBody{flex:1;min-height:0;overflow:auto;padding:0 14px 10px}
.pae-com-entry{padding:7px 0;border-top:1px solid var(--pae-border)}
.pae-com-entry:first-of-type{border-top:none}
.pae-com-author{margin:2px 0 0;font-size:11px;color:var(--pae-text-3)}
.pae-com-featureStage{display:grid;grid-template-columns:minmax(240px,300px) minmax(0,1fr);gap:14px;align-items:start}
.pae-com-featureIndex{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px;max-height:640px;overflow:auto}
.pae-com-featureIndexHead{display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin-bottom:10px}
.pae-com-featureIndexHead h3{margin:0;font-size:15px;font-weight:700}
.pae-com-featureIndexHead p{margin:0;font-size:11px;color:var(--pae-text-2)}
.pae-com-featureIndexGrid{display:flex;flex-direction:column;gap:6px}
.pae-com-featureJump{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid var(--pae-border);background:var(--pae-layer-2);border-radius:10px;padding:8px 10px;cursor:pointer}
.pae-com-featureJump:hover{border-color:var(--pae-focus)}
.pae-com-featureJump b{font-size:12px;color:var(--pae-com-blue);white-space:nowrap;font-variant-numeric:tabular-nums}
.pae-com-featureJump.quiet b{color:var(--pae-text-3)}
.pae-com-featureJump.quiet strong,.pae-com-featureJump.quiet small{color:var(--pae-text-3)}
.pae-com-featureName{min-width:0;padding-right:20px}
.pae-com-featureName strong{display:block;font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pae-com-featureName small{display:block;margin-top:1px;color:var(--pae-text-2);font-size:11px;line-height:1.3}
.pae-com-principleOpen{position:absolute;top:6px;right:6px;z-index:1;display:grid;place-items:center;width:22px;height:22px;padding:0;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--pae-text-3);cursor:pointer;font-size:13px;line-height:1}
.pae-com-principleOpen:hover{color:var(--pae-brand);border-color:var(--pae-border-strong)}
.pae-com-featureBoard{display:flex;flex-direction:column;gap:12px;max-height:640px;overflow:auto;padding-right:2px}
.pae-com-featureCard{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:14px;cursor:pointer}
.pae-com-featureCard:hover,.pae-com-featureCard.active{border-color:var(--pae-focus)}
.pae-com-featureHead{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.pae-com-featureHead h3{margin:0;font-size:16px;font-weight:700}
.pae-com-featureHead small{display:block;margin-top:2px;color:var(--pae-text-2);font-size:12px}
.pae-com-featureHead a{color:var(--pae-brand);font-size:12px;text-decoration:none;white-space:nowrap}
.pae-com-filterBar{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
.pae-com-filterBar button{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--pae-border-strong);background:var(--pae-layer-2);border-radius:999px;padding:3px 8px;font-size:12px;color:var(--pae-text-2);cursor:pointer}
.pae-com-filterBar button.active{background:var(--pae-brand);color:var(--pae-fg-on-brand);border-color:transparent}
.pae-com-filterName{color:var(--pae-text);font-weight:600}
.pae-com-filterBar button.active .pae-com-filterName{color:var(--pae-fg-on-brand)}
.pae-com-filterCount{min-width:15px;padding:0 5px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--pae-brand);font-size:11px;font-weight:700;text-align:center;line-height:16px}
.pae-com-daily{margin-top:8px;padding-top:8px;border-top:1px solid var(--pae-border)}
.pae-com-daily strong{display:block;margin-bottom:4px;font-size:12px;font-weight:700}
.pae-com-featureDay{margin-top:12px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px 14px}
.pae-com-featureDay h3{margin:0 0 6px;font-size:14px}
.pae-com-muted{color:var(--pae-text-2);font-size:12px}
.pae-com-detailActions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pae-com-principleLayout{display:flex;flex-direction:column;gap:12px}
.pae-com-principleBox{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:14px 16px}
.pae-com-principleBox h3{margin:0 0 10px;font-size:14px;font-weight:700}
.pae-com-principleBox.tone-key{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 7%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 40%,transparent)}
.pae-com-principleBox.tone-warn{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.pae-com-principleBox.tone-warn h3{color:var(--pae-warn)}
.pae-com-principleBox p{margin:0 0 10px;font-size:13px;line-height:1.7}
.pae-com-principlePoints{margin:0 0 10px;padding-left:18px}
.pae-com-principlePoints li{margin:5px 0;font-size:13px;line-height:1.6}
.pae-com-principleStage{position:static}
.pae-com-scene{background:var(--pae-layer-2);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px}
.pae-com-sceneTop{display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin-bottom:10px}
.pae-com-sceneTop strong{font-size:13px}
.pae-com-sceneTop span,.pae-com-caption{color:var(--pae-text-2);font-size:12px;line-height:1.5}
.pae-com-flowRow{display:flex;gap:8px;align-items:stretch}
.pae-com-flowRow{align-items:center}
.pae-com-flowNode{flex:1;min-width:0;border:1px solid var(--pae-border-strong);border-radius:12px;background:var(--pae-bg);padding:9px 6px;text-align:center}
.pae-com-flowNode b{display:block;font-size:12px}
.pae-com-flowNode small{display:block;margin-top:2px;color:var(--pae-text-2);font-size:10px;line-height:1.3}
.pae-com-flowNode.tone-replay{border-color:var(--pae-brand);box-shadow:0 0 0 1px color-mix(in srgb,var(--pae-brand) 28%,transparent)}
.pae-com-flowNode.tone-hot{border-color:var(--pae-warn);background:color-mix(in srgb,var(--pae-warn) 10%,transparent)}
.pae-com-flowArrow{flex:none;align-self:center;display:inline-flex;align-items:center;font-size:10px;color:var(--pae-text-3);white-space:nowrap}
.pae-com-flowArrow:empty{width:16px;height:2px;background:var(--pae-border-strong);position:relative}
.pae-com-flowArrow:empty::after{content:"";position:absolute;right:-1px;top:-3px;border:4px solid transparent;border-left-color:var(--pae-border-strong)}
.pae-com-tokenLine{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.pae-com-token{flex:0 0 auto;padding:6px 12px;border-radius:8px;border:1px solid var(--pae-border-strong);font-size:12px;font-weight:600;background:var(--pae-bg)}
.pae-com-token.ok{color:var(--pae-success);border-color:color-mix(in srgb,var(--pae-success) 50%,transparent)}
.pae-com-token.bad{color:var(--pae-error);border-color:color-mix(in srgb,var(--pae-error) 50%,transparent)}
.pae-com-token.drop{color:var(--pae-text-3);opacity:.6}
.pae-com-cpSteps{margin:0;padding:0;list-style:none;display:grid;gap:8px}
.pae-com-cpSteps li{padding:8px 10px;border-radius:10px;background:var(--pae-layer-2);border:1px solid var(--pae-border)}
.pae-com-cpSteps b{display:block;margin-bottom:2px;font-size:12.5px}
.pae-com-cpSteps p{margin:0;color:var(--pae-text-2);font-size:12px;line-height:1.5}
.pae-com-tierCol{display:flex;flex-direction:column;gap:6px}
.pae-com-tierRow{display:flex;gap:8px}
.pae-com-tierRow span{flex:1;border:1px solid var(--pae-border-strong);border-radius:10px;background:var(--pae-bg);padding:8px 6px;text-align:center;font-size:12px}
.pae-com-supportTable{width:100%;border-collapse:collapse;font-size:13px}
.pae-com-supportTable th,.pae-com-supportTable td{padding:6px 8px;border-top:1px solid var(--pae-border);text-align:left;vertical-align:top}
.pae-com-supportTable th{color:var(--pae-text-2);font-weight:600}
.pae-com-supportTable td.ok{color:var(--pae-success)}
.pae-com-supportTable td.exp{color:var(--pae-brand)}
.pae-com-supportTable td.retired,.pae-com-supportTable td.no{color:var(--pae-error)}
.pae-com-supportTable td.unverified{color:var(--pae-warn)}
.pae-com-code{margin:0;padding:12px 14px;overflow:auto;border-radius:12px;background:var(--pae-layer-2);border:1px solid var(--pae-border);color:var(--pae-text);font-size:12px;line-height:1.55}
.pae-com-note{margin:0 0 10px}
.pae-com-note p{margin:0 0 6px}
.pae-com-refChip{display:inline-block;margin:0 6px 0 0;padding:2px 8px;border-radius:999px;background:var(--pae-bg);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);color:var(--pae-warn);font-size:12px;text-decoration:none}
.pae-com-sources{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
.pae-com-statusHead h2{margin:0;font-size:24px;font-weight:700}
.pae-com-statusHead p{margin:4px 0 10px;font-size:12px;color:var(--pae-text-2)}
.pae-com-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.pae-com-statbox{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px 14px 0}
.pae-com-statbox h3{margin:0 0 6px;font-size:14px;font-weight:700}
.pae-com-statline{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.pae-com-statCell{padding:4px 10px 12px 0}
.pae-com-statTitle{display:block;font-size:13px;font-weight:700}
.pae-com-statCell b{display:block;margin-top:4px;font-size:26px;font-weight:700;color:var(--pae-com-blue);line-height:1;font-variant-numeric:tabular-nums}
.pae-com-statCell small{color:var(--pae-text-2);font-size:11px}
.pae-com-charts{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.pae-com-panel{background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);padding:12px 14px}
.pae-com-panel h3{margin:0 0 8px;font-size:13px;font-weight:600;color:var(--pae-text-2)}
.pae-com-issueLine{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:12px}
.pae-com-issueLine button{border:1px solid var(--pae-border);background:var(--pae-layer-1);border-radius:12px;padding:10px 12px;text-align:left;cursor:pointer}
.pae-com-issueLine button:hover{border-color:var(--pae-focus)}
.pae-com-issueLine strong{display:block;font-size:15px;font-weight:700}
.pae-com-issueLine b{display:block;margin-top:2px;font-size:16px;font-weight:700;color:var(--pae-com-blue);font-variant-numeric:tabular-nums}
.pae-com-issueLine small{display:block;color:var(--pae-text-2);font-size:11px;margin-top:2px}
.pae-com-foot{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:12px}
.pae-com-foot .pae-com-panel h3{margin-bottom:6px}
.pae-com-foot p{margin:0 0 4px;font-size:12px;line-height:1.55;color:var(--pae-text-2)}
@media (max-width:1100px){.pae-com-modelStage,.pae-com-featureStage{grid-template-columns:1fr}.pae-com-catGrid{grid-template-columns:repeat(2,minmax(0,1fr))}.pae-com-board{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}.pae-com-summary,.pae-com-issueLine{grid-template-columns:repeat(3,minmax(0,1fr))}.pae-com-pair,.pae-com-charts,.pae-com-foot{grid-template-columns:1fr}}
@media (max-width:760px){.pae-com-board{grid-template-columns:1fr}.pae-com-summary,.pae-com-issueLine{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* ---- 工作台（对齐网页 #home：卡片横排 / 虚线加号 / 当前组蓝边徽章 / 数据源行 / 六模块入口） ---- */
/* 工作台作用域蓝色：宿主 --pae-brand 在真实浅色主题可能近黑，沿用网页首页 --acc（浅 #2563eb / 深 #4da3ff）。
   当前组边框、徽章、kicker 及悬停一律用它（对齐 web-reference-states.json 的 rgb(37,99,235)）。 */
.pae-root{
  --pae-wb-blue: #2563eb;
  --pae-wb-blue-soft: rgba(37,99,235,.08);
}
body[data-ds-dark-theme] .pae-root{
  --pae-wb-blue: #4da3ff;
  --pae-wb-blue-soft: rgba(77,163,255,.12);
}
.pae-wb{display:flex;flex-direction:column;padding:0 20px 36px}
.pae-wbHero{padding:32px 0 4px}
.pae-wbKicker{font-size:11px;letter-spacing:.14em;color:var(--pae-wb-blue);font-weight:700;text-transform:uppercase}
.pae-wbHeroTitle{margin:8px 0 8px;font-size:26px;line-height:1.3;font-weight:700;letter-spacing:-.02em;color:var(--pae-text)}
.pae-wbDesc{margin:0;color:var(--pae-text-2);max-width:640px;line-height:1.65;font-size:13.5px}
.pae-wbNote{margin:10px 0 0;font-size:12px;color:var(--pae-text-3);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pae-wbStatus{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--pae-text-2)}
.pae-wbStatus.ok{color:var(--pae-success)}
.pae-wbStatus.err{color:var(--pae-error)}
.pae-wbGroups{display:flex;flex-direction:column;gap:8px;min-width:0;margin-top:20px}
.pae-wbTrack{display:flex;align-items:stretch;gap:12px;overflow-x:auto;padding:2px 0 6px}
.pae-wbCards{display:flex;align-items:stretch;gap:12px;flex:0 0 auto}
.pae-wbCard,.pae-wbAdd{flex:0 0 320px;width:320px;min-height:240px;box-sizing:border-box}
.pae-wbCard{display:flex;flex-direction:column;padding:14px 14px 12px;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:16px;cursor:pointer}
.pae-wbCard:hover{border-color:var(--pae-border-strong)}
.pae-wbCard.is-on{border-color:var(--pae-wb-blue);box-shadow:0 0 0 1px var(--pae-wb-blue)}
.pae-wbCard.is-busy{opacity:.72;pointer-events:none}
.pae-wbCardHead{display:flex;align-items:flex-start;gap:8px;margin-bottom:10px}
.pae-wbCardHead h2{margin:0;flex:1;min-width:0;font-size:22px;font-weight:700;color:var(--pae-text);line-height:1.3;word-break:break-word;cursor:text}
.pae-wbBadge{flex-shrink:0;font-size:11px;font-weight:700;letter-spacing:.04em;color:var(--pae-wb-blue);background:var(--pae-wb-blue-soft);border-radius:999px;padding:2px 8px;line-height:1.6}
.pae-wbDel{flex-shrink:0;border:1px solid var(--pae-border);background:var(--pae-bg);color:var(--pae-text-2);border-radius:6px;width:26px;height:26px;padding:0;cursor:pointer;font-size:14px;line-height:1}
.pae-wbDel:hover{border-color:var(--pae-error);color:var(--pae-error)}
.pae-wbSources{flex:1;display:flex;flex-direction:column;gap:6px;min-height:0}
.pae-wbSource{display:flex;align-items:center;gap:8px;padding:7px 8px;border:1px solid var(--pae-border);border-radius:10px;background:var(--pae-layer-2,var(--pae-layer-1))}
.pae-wbSource b{flex-shrink:0;font-size:11px;color:var(--pae-text-3);font-weight:700;width:5em;white-space:nowrap}
.pae-wbSource span{flex:1;min-width:0;font-size:12.5px;color:var(--pae-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pae-wbSource button{flex-shrink:0;border:0;background:transparent;color:var(--pae-text-3);cursor:pointer;font-size:14px;line-height:1;padding:0 2px}
.pae-wbSource button:hover{color:var(--pae-error)}
.pae-wbSource.is-clickable{cursor:pointer}
.pae-wbSource.is-clickable:hover{border-color:var(--pae-wb-blue)}
.pae-wbEmpty{margin:0;font-size:12.5px;color:var(--pae-text-3);line-height:1.5}
.pae-wbAddSrc{margin-top:8px}
.pae-wbAddSrc>button{width:100%;border:1px dashed var(--pae-border-strong);background:transparent;color:var(--pae-text-2);border-radius:10px;padding:7px 10px;cursor:pointer;font-size:12.5px;font-weight:600;font-family:inherit}
.pae-wbAddSrc>button:hover{border-color:var(--pae-wb-blue);color:var(--pae-wb-blue)}
.pae-wbAddSrc>button:disabled{opacity:.5;cursor:not-allowed}
.pae-wbAdd{display:flex;align-items:center;justify-content:center;border:2px dashed var(--pae-border-strong);background:var(--pae-bg);color:var(--pae-text-3);border-radius:16px;font-size:40px;font-weight:400;line-height:1;cursor:pointer;font-family:inherit}
.pae-wbAdd:hover{border-color:var(--pae-wb-blue);color:var(--pae-wb-blue);background:var(--pae-layer-1)}
.pae-wbAdd:disabled{opacity:.45;cursor:not-allowed}
.pae-wbHint{flex:0 1 280px;align-self:center;margin:0 0 0 4px;font-size:13px;color:var(--pae-text-2);line-height:1.55;max-width:320px}
.pae-wbGrid{display:grid;grid-template-columns:repeat(auto-fill,260px);justify-content:start;gap:16px;margin-top:22px;padding:2px 0 8px}
.pae-wbModCard{display:flex;flex-direction:column;align-items:stretch;box-sizing:border-box;width:100%;text-align:left;font:inherit;line-height:inherit;color:inherit;background:var(--pae-layer-1);border:1px solid var(--pae-border);border-radius:16px;padding:18px 18px 16px;min-height:168px;cursor:pointer;transition:border-color .15s,transform .12s,box-shadow .15s}
.pae-wbModCard:hover{border-color:var(--pae-wb-blue);transform:translateY(-2px);box-shadow:0 8px 24px rgba(15,23,42,.08)}
.pae-wbModTop{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin:0 0 12px}
.pae-wbModIcon{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-width:40px;height:26px;padding:0 8px;border-radius:7px;background:var(--pae-wb-blue-soft);color:var(--pae-wb-blue);font-size:12px;font-weight:700;line-height:1;white-space:nowrap}
.pae-wbModIcon.mem{background:color-mix(in srgb,#10b981 18%,transparent);color:#10b981}
.pae-wbModIcon.sched{background:color-mix(in srgb,#f59e0b 20%,transparent);color:#b45309}
.pae-wbModIcon.host{background:color-mix(in srgb,#8b5cf6 18%,transparent);color:#8b5cf6}
.pae-wbModIcon.path{background:color-mix(in srgb,#06b6d4 18%,transparent);color:#0e7490}
.pae-wbModIcon.daily{background:color-mix(in srgb,#ec4899 18%,transparent);color:#be123c}
.pae-wbModBadge{flex:0 0 auto;margin:0;font-size:11px;color:var(--pae-text-3);font-weight:600;line-height:1}
.pae-wbModName{display:block;width:100%;margin:0 0 6px;font-size:16px;font-weight:700;line-height:1.3;color:var(--pae-text)}
.pae-wbModDesc{display:block;width:100%;margin:0;color:var(--pae-text-2);font-size:13px;line-height:1.6}
.pae-wbOpen{display:block;width:100%;margin-top:auto!important;margin-bottom:0;padding-top:14px;color:var(--pae-text-3);font-size:12px;font-weight:600}
/* 工作台弹窗 */
.pae-wbModal{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;padding:24px}
.pae-wbModal[hidden]{display:none}
.pae-wbModalBack{position:absolute;inset:0;background:color-mix(in srgb,var(--pae-text) 42%,transparent)}
.pae-wbModalBox{position:relative;z-index:1;width:min(560px,100%);background:var(--pae-layer-1);color:var(--pae-text);border:1px solid var(--pae-border-strong);border-radius:16px;padding:18px 18px 16px;box-shadow:0 16px 48px rgba(15,23,42,.24);max-height:86vh;overflow:auto}
.pae-wbModalBox h3{margin:0 0 12px;font-size:16px;font-weight:700;color:var(--pae-text)}
.pae-wbModalBox p{margin:0 0 12px;font-size:13px;color:var(--pae-text-2);line-height:1.55}
.pae-wbChoice{display:flex;flex-direction:column;gap:8px}
.pae-wbChoice>button{display:block;width:100%;text-align:left;border:1px solid var(--pae-border);background:var(--pae-bg);color:var(--pae-text);border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit}
.pae-wbChoice>button:hover{border-color:var(--pae-wb-blue)}
.pae-wbChoice>button:disabled{opacity:.5;cursor:not-allowed}
.pae-wbChoice b{display:block;font-size:15px;font-weight:700;line-height:1.3;color:var(--pae-text)}
.pae-wbChoice span{display:block;margin-top:6px;font-size:11px;font-weight:400;color:var(--pae-text-3);line-height:1.55}
.pae-wbActions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.pae-wbActions .pae-btn.danger{background:var(--pae-error);border-color:transparent;color:var(--pae-fg-on-brand)}
.pae-wbPick{display:flex;flex-direction:column;gap:12px}
.pae-wbSeg{display:flex;gap:8px;flex-wrap:wrap}
.pae-wbSeg label{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border:1px solid var(--pae-border);border-radius:10px;cursor:pointer;font-size:13px;color:var(--pae-text-2);background:var(--pae-bg)}
.pae-wbSeg label input{margin:0}
.pae-wbSeg label.on{border-color:var(--pae-wb-blue);color:var(--pae-text);background:var(--pae-wb-blue-soft)}
.pae-wbPickRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pae-wbPickName{flex:1;min-width:0;font-size:12.5px;color:var(--pae-text-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pae-wbErr{font-size:12px;color:var(--pae-error);line-height:1.5;word-break:break-word}
.pae-wbOk{font-size:12px;color:var(--pae-success);line-height:1.5}
.pae-wbManual{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap}
.pae-wbManual .pae-field{flex:1;min-width:220px;margin:0}
/* 模块内只读来源条 + 回工作台 */
.pae-srcBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px;border:1px solid var(--pae-border);border-radius:var(--pae-radius-md);background:var(--pae-layer-1)}
.pae-srcBarLabel{font-size:12px;color:var(--pae-text-2);white-space:nowrap}
.pae-srcChip{display:inline-flex;align-items:center;gap:6px;max-width:320px;padding:3px 10px;border-radius:999px;background:var(--pae-layer-2,var(--pae-bg));border:1px solid var(--pae-border);font-size:12px;color:var(--pae-text-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`

    // ---------------------------------------------------------------------
    // Utilities
    // ---------------------------------------------------------------------
    function cx(...parts) { return parts.filter(Boolean).join(' ') }
    function errorMessage(error) { return error instanceof Error ? error.message : String(error) }
    // 路径 → 基名（工作台只显示文件基名；原始路径仅保存在组内）
    function baseName(p) {
      const s = String(p == null ? '' : p)
      const parts = s.split(/[\\/]/)
      return parts[parts.length - 1] || s
    }
    function fmt(str, vars) {
      if (!vars) return str
      return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m))
    }

    const SERIES = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#06b6d4', '#a855f7', '#eab308', '#3b82f6', '#22c55e', '#e11d48']
    const MOD_COLORS = { SWA: '#f59e0b', C4A: '#3b82f6', C128A: '#6366f1', DSA: '#14b8a6', SFA: '#10b981', LA: '#eab308', FA: '#ef4444', SA: '#f97316', Dense: '#94a3b8', MoE: '#a855f7', FFN: '#84cc16', pre: '#94a3b8', post: '#64748b', gap: '#cbd5e1', 'attn?': '#8b5cf6' }
    const KIND_COLORS = { tensor: '#94a3b8', weight: '#f59e0b', op: '#3b82f6', fusion: '#8b5cf6', cache: '#10b981' }
    // 配色 1 = 网页五色（图节点走 --pae-struct-* 变量，随主题；此处值仅作路径视图色点）
    const KIND_PALETTES = [
      { tensor: '#2f6b45', weight: '#7a5a22', op: '#6a5a16', fusion: '#8a4548', cache: '#2a5278' },
      KIND_COLORS,
      { tensor: '#64748b', weight: '#b45309', op: '#1e40af', fusion: '#6d28d9', cache: '#065f46' },
    ]
    const KIND_LABEL = { tensor: '张量', weight: '权重', op: '算子', fusion: '融合', cache: 'KV Cache' }

    function fmtUs(v) {
      if (v == null || !(v >= 0)) return '—'
      if (v >= 1e6) return (v / 1e6).toFixed(2) + ' s'
      if (v >= 1e3) return (v / 1e3).toFixed(1) + ' ms'
      return Math.round(v) + ' µs'
    }
    function fmtGb(v, digits) {
      if (v == null || !isFinite(v)) return '—'
      const d = digits == null ? (Math.abs(v) < 10 ? 3 : 1) : digits
      return Number(v).toFixed(d) + ' GiB'
    }
    function fmtNum(v) {
      if (v == null) return '—'
      if (Number.isInteger(v)) return String(v)
      return Number(v).toFixed(2)
    }
    function fmtSecMs(v) {
      if (v == null || !isFinite(v)) return '—'
      return (v * 1000).toFixed(1) + ' ms'
    }
    // 相对秒（调度图表横轴，网页 fmtSec 同口径）
    function fmtT2(s) {
      if (s == null || !isFinite(s)) return '—'
      if (s >= 100) return Math.round(s).toLocaleString('en-US') + 's'
      if (s >= 10) return s.toFixed(0) + 's'
      return s.toFixed(1) + 's'
    }
    // 字节 → B / KiB / MiB（网页 Per Token Size 用 KiB 口径）
    function fmtBytes(v) {
      if (v == null || !isFinite(v)) return '—'
      const b = Number(v)
      if (b >= 1048576) return (b / 1048576).toFixed(2) + ' MiB'
      if (b >= 1024) return (b / 1024).toFixed(2) + ' KiB'
      return Math.round(b) + ' B'
    }
    // 千分位整数（网页 KV Cache Size / 模块权重 用 en-US 分组）
    function fmtInt(v) {
      if (v == null || !isFinite(v)) return '—'
      return Math.trunc(Number(v)).toLocaleString('en-US')
    }
    function gbNum(v, d) {
      if (v == null || !isFinite(v)) return '—'
      return Number(v).toFixed(d == null ? 2 : d)
    }
    function pctOf(v, total) {
      if (!(total > 0) || v == null || !isFinite(v)) return '0%'
      return (Number(v) / total * 100).toFixed(1) + '%'
    }
    // ---- Host 网页口径（frontend/host-analysis/js/format.js 同款）----
    function fmtDur(us) {
      let n = Number(us) || 0
      const sign = n < 0 ? '-' : ''
      n = Math.abs(n)
      if (n < 1000) return sign + (Math.round(n * 10) / 10) + ' µs'
      if (n < 1e6) return sign + (n / 1000).toFixed(n < 10000 ? 2 : 1) + ' ms'
      if (n < 1e9) return sign + (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + ' s'
      return sign + (n / 6e7).toFixed(2) + ' min'
    }
    function fmtPct(p) {
      const n = Number(p)
      if (!isFinite(n)) return '—'
      return n.toFixed(n >= 10 ? 1 : 2) + '%'
    }
    function round1(n) {
      return Math.round((Number(n) || 0) * 10) / 10
    }
    function usToMs(us) {
      return (Number(us) || 0) / 1000
    }
    // 模板字符串 → React 节点数组（{name} 占位符替换为节点）
    function tplNodes(tpl, vars) {
      const parts = String(tpl || '').split(/\{(\w+)\}/)
      const out = []
      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 0) { if (parts[i]) out.push(parts[i]) }
        else if (vars[parts[i]] != null) out.push(vars[parts[i]])
        else out.push('{' + parts[i] + '}')
      }
      return out
    }
    // 极简 Markdown 渲染（结论面板用）：## / ### / - 列表 / **粗体** / `行内码`
    function mdToHtml(text) {
      const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      const inline = (s) => esc(s).replace(/`([^`]+)`/g, (m, c) => '<code>' + c + '</code>').replace(/\*\*([^*]+)\*\*/g, (m, b) => '<strong>' + b + '</strong>')
      const lines = String(text || '').split('\n')
      const out = []
      let list = false
      const closeList = () => { if (list) { out.push('</ul>'); list = false } }
      for (const raw of lines) {
        const h = /^(#{1,6})\s+(.*)$/.exec(raw)
        if (h) { closeList(); const l = h[1].length; out.push('<h' + l + '>' + inline(h[2]) + '</h' + l + '>'); continue }
        const li = /^\s*[-*]\s+(.*)$/.exec(raw)
        if (li) { if (!list) { out.push('<ul>'); list = true } out.push('<li>' + inline(li[1]) + '</li>'); continue }
        if (raw.trim()) { closeList(); out.push('<p>' + inline(raw) + '</p>') }
        else closeList()
      }
      closeList()
      return out.join('')
    }

    // ---------------------------------------------------------------------
    // Fetch helpers（对齐 ssh-manage）
    // ---------------------------------------------------------------------
    async function requestJson(url, init) {
      let response
      try { response = await fetch(url, init) } catch (error) { throw new Error(errorMessage(error)) }
      let payload
      try { payload = await response.json() } catch { payload = undefined }
      if (!response.ok || !payload || payload.ok !== true) {
        throw new Error((payload && payload.error && payload.error.message) || ('HTTP ' + response.status))
      }
      return payload.value
    }
    function fetchState() { return requestJson(STATE_ROUTE, { headers: { accept: 'application/json' } }) }
    function callAction(action, params) {
      return requestJson(ACTION_ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.assign({ action }, params || {})),
      })
    }

    // ---------------------------------------------------------------------
    // Hooks
    // ---------------------------------------------------------------------
    function useT(ctx) {
      const [, force] = React.useReducer((v) => v + 1, 0)
      React.useEffect(() => ctx.locale.subscribe(() => force()), [ctx])
      return ctx.locale.bind(NS)
    }
    function useLoad(initial) {
      const [status, setStatus] = React.useState(initial || { loading: false, data: null, error: null })
      const mounted = React.useRef(true)
      // 连续调参的异步结果：只应用最新一次提交（旧请求不得覆盖新结果）
      const seq = React.useRef(0)
      React.useEffect(() => () => { mounted.current = false }, [])
      const run = React.useCallback((promise) => {
        const id = ++seq.current
        setStatus({ loading: true, data: null, error: null })
        Promise.resolve(promise).then(
          (data) => { if (mounted.current && id === seq.current) setStatus({ loading: false, data, error: null }) },
          (error) => { if (mounted.current && id === seq.current) setStatus({ loading: false, data: null, error: errorMessage(error) }) },
        )
      }, [])
      return [status, run]
    }

    // ---------------------------------------------------------------------
    // Icons（SVG，currentColor）
    // ---------------------------------------------------------------------
    function Svg({ size = 16, children, ...rest }) {
      return h('svg', Object.assign({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }, rest), children)
    }
    function IconPanel({ size }) { return h(Svg, { size: size || 18 }, h('path', { d: 'M4 5h16v14H4z' }), h('path', { d: 'M4 9h16' }), h('path', { d: 'M9 9v10' })) }
    function IconMemory({ size }) { return h(Svg, { size: size || 15 }, h('rect', { x: 3, y: 5, width: 18, height: 14, rx: 2 }), h('path', { d: 'M7 15v-4M12 15V9M17 15v-6' })) }
    function IconHost({ size }) { return h(Svg, { size: size || 15 }, h('rect', { x: 3, y: 4, width: 18, height: 7, rx: 2 }), h('rect', { x: 3, y: 14, width: 18, height: 6, rx: 2 }), h('path', { d: 'M7 7.5h.01M7 17.5h.01' })) }
    function IconSched({ size }) { return h(Svg, { size: size || 15 }, h('path', { d: 'M3 12h4l2-7 4 14 2-7h6' })) }
    function IconProf({ size }) { return h(Svg, { size: size || 15 }, h('path', { d: 'M4 20V10M10 20V4M16 20v-7M21 20H3' })) }
    function IconCommunity({ size }) { return h(Svg, { size: size || 15 }, h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }), h('path', { d: 'M3 9h18M9 21V9' })) }
    function IconStruct({ size }) { return h(Svg, { size: size || 15 }, h('path', { d: 'M12 3v6M12 15v6M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' }), h('path', { d: 'M5 7l7 5 7-5M5 17l7-5 7 5' })) }
    function IconRefresh({ size }) { return h(Svg, { size: size || 14 }, h('path', { d: 'M21 12a9 9 0 1 1-3-6.7' }), h('path', { d: 'M21 3v6h-6' })) }
    function IconAlert({ size }) { return h(Svg, { size: size || 16 }, h('path', { d: 'M12 3l9 16H3z' }), h('path', { d: 'M12 10v4M12 17h.01' })) }
    function IconBack({ size }) { return h(Svg, { size: size || 14 }, h('path', { d: 'M15 18l-6-6 6-6' })) }
    function IconWorkbench({ size }) { return h(Svg, { size: size || 15 }, h('rect', { x: 3, y: 3, width: 7, height: 7, rx: 1.5 }), h('rect', { x: 14, y: 3, width: 7, height: 7, rx: 1.5 }), h('rect', { x: 3, y: 14, width: 7, height: 7, rx: 1.5 }), h('rect', { x: 14, y: 14, width: 7, height: 7, rx: 1.5 })) }

    // ---------------------------------------------------------------------
    // Small UI components
    // ---------------------------------------------------------------------
    function Spin() { return h('span', { className: 'pae-spin' }) }
    function Empty({ text }) { return h('div', { className: 'pae-empty' }, text || '—') }
    function Err({ message, onRetry, retryLabel }) {
      return h('div', { className: 'pae-error' },
        h(IconAlert, { size: 22 }),
        h('div', null, message || '—'),
        onRetry ? h('button', { className: 'pae-btn', onClick: onRetry }, retryLabel || 'Retry') : null)
    }
    function Card({ title, right, children, bodyStyle }) {
      return h('div', { className: 'pae-card' },
        title ? h('div', { className: 'pae-cardHead' }, h('span', null, title), right) : null,
        h('div', { className: 'pae-cardBody', style: bodyStyle }, children))
    }
    function Group({ title, children }) {
      return h('div', { style: { border: '1px solid var(--pae-border)', borderRadius: 8, padding: '10px 12px', marginBottom: 12 } },
        h('div', { style: { fontSize: 12, fontWeight: 700, color: 'var(--pae-text-2)', marginBottom: 8 } }, title),
        children)
    }
    function Field({ label, children }) {
      return h('div', { className: 'pae-field' }, label ? h('label', { className: 'pae-label' }, label) : null, children)
    }
    function Select({ value, onChange, options, placeholder }) {
      return h('select', { className: 'pae-select', value: value == null ? '' : value, onChange: (e) => onChange && onChange(e.target.value) },
        placeholder ? h('option', { value: '' }, placeholder) : null,
        (options || []).map((o) => h('option', { key: o.value, value: o.value }, o.label)))
    }
    function TextInput({ value, onChange, placeholder }) {
      return h('input', { className: 'pae-input', value: value || '', placeholder, onChange: (e) => onChange && onChange(e.target.value) })
    }
    function NumInput({ value, onChange, placeholder }) {
      return h('input', { className: 'pae-input', type: 'number', value: value == null ? '' : value, placeholder, onChange: (e) => onChange && onChange(e.target.value === '' ? undefined : Number(e.target.value)) })
    }
    function Btn({ children, onClick, primary, ghost, disabled, title }) {
      return h('button', { className: cx('pae-btn', primary && 'primary', ghost && 'ghost'), onClick, disabled, title }, children)
    }
    function Slider({ value, min, max, step, onChange }) {
      return h('div', { className: 'pae-row', style: { alignItems: 'center', gap: 8 } },
        h('input', { type: 'range', className: 'pae-range', min, max, step: step || 1, value: value == null ? min : value, onChange: (e) => onChange && onChange(Number(e.target.value)) }),
        h('input', { className: 'pae-input', type: 'number', style: { width: 92 }, value: value == null ? '' : value, onChange: (e) => onChange && onChange(e.target.value === '' ? undefined : Number(e.target.value)) }))
    }
    function Legend({ items }) {
      return h('div', { className: 'pae-legend' },
        (items || []).map((it) => h('span', { key: it.label, className: 'pae-legendItem' }, h('span', { className: 'pae-sw', style: { background: it.color } }), it.label)))
    }

    // ---------------------------------------------------------------------
    // SVG chart components
    // ---------------------------------------------------------------------
    function StackBar({ segments, total, heightPx }) {
      const hh = heightPx || 24
      const sum = total || segments.reduce((a, s) => a + (s.value || 0), 0)
      if (sum <= 0) return h('div', { style: { height: hh } })
      return h('div', { style: { display: 'flex', width: '100%', height: hh, borderRadius: 4, overflow: 'hidden', background: 'var(--pae-layer-2)' } },
        segments.map((s, i) => {
          const w = Math.max(0, ((s.value || 0) / sum) * 100)
          return h('div', { key: i, title: (s.label || '') + ': ' + (s.value || 0).toFixed(2), style: { width: w + '%', background: s.color, minWidth: (s.value || 0) > 0 ? 2 : 0 } })
        }))
    }

    function Donut({ ratio, size, label, subLabel, color }) {
      const sz = size || 120
      const r = sz / 2
      const c = 2 * Math.PI * (r - 10)
      const frac = Math.min(1, Math.max(0, ratio || 0))
      return h('svg', { width: sz, height: sz, viewBox: '0 0 ' + sz + ' ' + sz },
        h('circle', { cx: r, cy: r, r: r - 10, fill: 'none', stroke: 'var(--pae-layer-2)', strokeWidth: 10 }),
        h('circle', { cx: r, cy: r, r: r - 10, fill: 'none', stroke: color || 'var(--pae-error)', strokeWidth: 10, strokeDasharray: c, strokeDashoffset: c * (1 - frac), transform: 'rotate(-90 ' + r + ' ' + r + ')', strokeLinecap: 'round' }),
        h('text', { x: r, y: r - 2, textAnchor: 'middle', fontSize: 18, fontWeight: 700, fill: 'var(--pae-text)' }, Math.round(frac * 100) + '%'),
        label ? h('text', { x: r, y: r + 16, textAnchor: 'middle', fontSize: 10, fill: 'var(--pae-text-2)' }, label) : null,
        subLabel ? h('text', { x: r, y: r + 29, textAnchor: 'middle', fontSize: 10, fill: 'var(--pae-dim)' }, subLabel) : null)
    }

    // 多段环形图（网页 KV CACHE 环形图：中心 = 每卡 HBM，扇区 = 各显存消费者 + 剩余未分配）
    function MultiDonut({ parts, centerVal, centerLabel, size }) {
      const sz = size || 210
      const cx = sz / 2, cy = sz / 2
      const rO = sz * 0.42, rI = sz * 0.26
      const nonzero = (parts || []).filter((p) => p.value > 0.001)
      const total = (parts || []).reduce((a, p) => a + (p.value || 0), 0) || 1
      const arcPath = (a0, a1) => {
        const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
        const large = (a1 - a0) > Math.PI ? 1 : 0
        const [x0, y0] = p(rO, a0), [x1, y1] = p(rO, a1)
        const [x2, y2] = p(rI, a1), [x3, y3] = p(rI, a0)
        return 'M' + x0.toFixed(2) + ',' + y0.toFixed(2) + ' A' + rO + ',' + rO + ' 0 ' + large + ' 1 ' + x1.toFixed(2) + ',' + y1.toFixed(2) +
          ' L' + x2.toFixed(2) + ',' + y2.toFixed(2) + ' A' + rI + ',' + rI + ' 0 ' + large + ' 0 ' + x3.toFixed(2) + ',' + y3.toFixed(2) + ' Z'
      }
      let angle = -Math.PI / 2
      const arcs = []
      const legend = []
      let idx = 0
      for (const p of (parts || [])) {
        if (p.value <= 0.001) continue
        const frac = (p.value || 0) / total
        const a1 = angle + frac * 2 * Math.PI
        arcs.push(h('path', { key: 'a' + idx, d: arcPath(angle, a1), fill: p.color, stroke: 'var(--pae-bg)', strokeWidth: 2 },
          h('title', null, p.label + ': ' + gbNum(p.value) + ' GiB (' + pctOf(p.value, total) + ')')))
        legend.push(h('div', { key: 'l' + idx, className: 'pae-lgRow' },
          h('span', { className: 'pae-sw', style: { background: p.color } }),
          h('span', { className: 'pae-lgName' }, p.label),
          h('span', { className: 'pae-lgVal' }, gbNum(p.value) + ' GiB'),
          h('span', { className: 'pae-lgPct' }, pctOf(p.value, total))))
        angle = a1
        idx++
      }
      return h('div', { className: 'pae-donutWrap' },
        h('svg', { width: sz, height: sz, viewBox: '0 0 ' + sz + ' ' + sz },
          arcs.length ? arcs : h('circle', { cx, cy, r: rO, fill: 'none', stroke: 'var(--pae-layer-2)', strokeWidth: rO - rI }),
          h('text', { x: cx, y: cy - 4, textAnchor: 'middle', fontSize: 24, fontWeight: 700, fill: 'var(--pae-text)' }, centerVal == null ? '—' : String(centerVal)),
          h('text', { x: cx, y: cy + 14, textAnchor: 'middle', fontSize: 10, fill: 'var(--pae-text-2)' }, centerLabel || 'GiB · 每卡 HBM')),
        h('div', { className: 'pae-donutLegend' }, legend))
    }

    function HBars({ items, max, colorBy }) {
      const mx = max || Math.max(1, ...(items || []).map((i) => i.value || 0))
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        (items || []).map((it, i) => h('div', { key: i, style: { display: 'flex', alignItems: 'center', gap: 8 } },
          h('div', { style: { width: 190, fontSize: 12, color: 'var(--pae-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: it.label }, it.label),
          h('div', { style: { flex: 1, height: 12, background: 'var(--pae-layer-2)', borderRadius: 3, overflow: 'hidden' } },
            h('div', { style: { width: Math.max(0, (it.value || 0) / mx * 100) + '%', height: '100%', background: it.color || (colorBy ? colorBy(it, i) : SERIES[i % SERIES.length]) } })),
          h('div', { style: { width: 120, textAlign: 'right', fontSize: 11, color: 'var(--pae-text-2)', fontVariantNumeric: 'tabular-nums' } }, fmtNum(it.value)))))
    }

    function VBars({ items, heightPx, color }) {
      const hh = heightPx || 180
      const mx = Math.max(1, ...(items || []).map((i) => i.value || 0))
      const n = (items || []).length
      if (!n) return h('div', { style: { height: hh } })
      const w = 560
      const pad = 22
      const bw = (w - pad * 2) / n
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        (items || []).map((it, i) => {
          const bh = (it.value || 0) / mx * (hh - 44)
          const x = pad + i * bw + bw * 0.15
          const y = hh - 24 - bh
          return h('g', { key: i },
            h('rect', { x, y, width: bw * 0.7, height: Math.max(1, bh), fill: color || '#2563eb', rx: 2 }),
            h('text', { x: x + bw * 0.35, y: hh - 8, textAnchor: 'middle', fontSize: 9, fill: 'var(--pae-text-2)' }, it.label),
            h('title', null, it.label + ': ' + fmtNum(it.value)))
        }))
    }

    function StackedVBars({ items, heightPx, aKey, bKey, aColor, bColor }) {
      const hh = heightPx || 180
      const mx = Math.max(1, ...(items || []).map((i) => (i[aKey] || 0) + (i[bKey] || 0)))
      const n = (items || []).length
      if (!n) return h('div', { style: { height: hh } })
      const w = 560
      const pad = 22
      const bw = (w - pad * 2) / n
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        (items || []).map((it, i) => {
          const a = it[aKey] || 0
          const b = it[bKey] || 0
          const ha = (a / mx) * (hh - 44)
          const hb = (b / mx) * (hh - 44)
          const x = pad + i * bw + bw * 0.15
          const top = hh - 24
          return h('g', { key: i },
            h('rect', { x, y: top - ha, width: bw * 0.7, height: Math.max(0, ha), fill: aColor, rx: 1 }, h('title', null, String(it.day || '').slice(5) + ' merged ' + a)),
            h('rect', { x, y: top - ha - hb, width: bw * 0.7, height: Math.max(0, hb), fill: bColor, rx: 1 }, h('title', null, String(it.day || '').slice(5) + ' open ' + b)),
            h('text', { x: x + bw * 0.35, y: hh - 8, textAnchor: 'middle', fontSize: 9, fill: 'var(--pae-text-2)' }, String(it.day || '').slice(5)))
        }))
    }

    function LineChart({ series, heightPx }) {
      const hh = heightPx || 160
      const w = 640
      const pad = 28
      const all = (series || []).reduce((a, s) => a.concat(s.values || []), [])
      const mx = Math.max(1, ...all)
      const n = series && series[0] ? series[0].values.length : 0
      if (!n) return h('div', { style: { height: hh } })
      const x = (i) => pad + (i / (n - 1)) * (w - pad * 2)
      const y = (v) => hh - 22 - (v / mx) * (hh - 46)
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        h('line', { x1: pad, y1: hh - 22, x2: w - pad, y2: hh - 22, stroke: 'var(--pae-border)' }),
        h('line', { x1: pad, y1: 8, x2: pad, y2: hh - 22, stroke: 'var(--pae-border)' }),
        (series || []).map((s, si) => h('polyline', { key: si, fill: 'none', stroke: s.color, strokeWidth: s.dash ? 1.2 : 1.6, strokeDasharray: s.dash ? '6 4' : undefined, opacity: s.dash ? 0.75 : 1, points: s.values.map((v, i) => x(i) + ',' + y(v)).join(' ') })),
        h('text', { x: pad, y: hh - 6, fontSize: 9, fill: 'var(--pae-text-2)' }, '0'),
        h('text', { x: w - pad, y: hh - 6, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, 't'))
    }

    function Histogram({ samples, bins, color, overlay, overlayColor, log }) {
      const hh = 150
      const w = 640
      const pad = 28
      // log=true：TTFT 用对数刻度分桶（网页 drawHist 同款）；lo/hi 取仿真+观测并集，
      // 任何有效样本（含等于最大值）只计一次，归约求值避免大数组展开栈溢出。
      const fv = (v) => (log ? Math.log10(Math.max(1e-9, v)) : v)
      const vals = (samples || []).filter((v) => isFinite(v) && v >= 0)
      const obsVals = (overlay || []).filter((v) => isFinite(v) && v >= 0)
      if (!vals.length && !obsVals.length) return h('div', { style: { height: hh } })
      const b = Math.min(bins || 20, 40)
      // 与网页 drawHist 同口径：共享 bin（lo/hi 由仿真+观测并集决定），观测描边空心、仿真实心
      let lo = Infinity, hi = -Infinity
      for (const v of vals.concat(obsVals)) { const x = fv(v); if (x < lo) lo = x; if (x > hi) hi = x; }
      const span = hi > lo ? hi - lo : 1
      const counts = new Array(b).fill(0)
      for (const v of vals) counts[Math.min(b - 1, Math.floor((fv(v) - lo) / span * b))]++
      const oCounts = new Array(b).fill(0)
      for (const v of obsVals) oCounts[Math.min(b - 1, Math.floor((fv(v) - lo) / span * b))]++
      let mx = 1
      for (const c of counts) if (c > mx) mx = c
      for (const c of oCounts) if (c > mx) mx = c
      const bw = (w - pad * 2) / b
      const unlog = (v) => (log ? Math.pow(10, v) : v)
      const fmtL = (v) => fmtSecMs(unlog(v))
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        oCounts.map((c, i) => {
          if (!c) return null
          const bh = (c / mx) * (hh - 40)
          return h('rect', { key: 'o' + i, x: pad + i * bw + 0.5, y: hh - 22 - bh, width: Math.max(1, bw - 1), height: Math.max(1, bh), fill: 'none', stroke: overlayColor || '#2e7d32', strokeWidth: 1.2, rx: 1 })
        }),
        counts.map((c, i) => {
          const bh = (c / mx) * (hh - 40)
          return h('rect', { key: i, x: pad + i * bw, y: hh - 22 - bh, width: Math.max(1, bw - 1), height: Math.max(1, bh), fill: color || 'var(--pae-brand)', rx: 1, opacity: 0.85 },
            h('title', null, fmtSecMs(unlog(lo + (i + 0.5) / b * span))))
        }),
        h('text', { x: pad, y: hh - 6, fontSize: 9, fill: 'var(--pae-text-2)' }, fmtL(lo)),
        h('text', { x: w - pad, y: hh - 6, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, fmtL(hi)))
    }

    // 调度专用：时间轴折线图（并发 / KV / token 构成用；X=相对秒，Y 自适应）。
    // series: [{label,color,dash,width,alpha,pts:[[t,v],...]}]；hlines: 常量线（如 mnbt 预算）；
    // marks: 顶部刻度（如抢占事件）；yFmt: 可选 Y 轴刻度格式化。
    function SchedTimeChart({ series, heightPx, hlines, marks, yFmt }) {
      const hh = heightPx || 160
      const w = 640
      const padL = 42, padR = 12, padT = 8, padB = 20
      const allT = [], allV = []
      ;(series || []).forEach((s) => (s.pts || []).forEach((p) => { allT.push(p[0]); allV.push(p[1]) }))
      ;(hlines || []).forEach((hl) => allV.push(hl.v))
      if (!allT.length) return h('div', { style: { height: hh } })
      // 归约求 min/max（长序列展开会栈溢出）；时间桶采样已在调用方完成
      let t0 = Infinity, t1 = -Infinity
      for (const t of allT) { if (t < t0) t0 = t; if (t > t1) t1 = t; }
      const span = t1 > t0 ? t1 - t0 : 1
      let yMax = 1
      for (const v of allV) if (v > yMax) yMax = v
      yMax = yMax * 1.08
      const x = (t) => padL + ((t - t0) / span) * (w - padL - padR)
      const y = (v) => padT + (hh - padT - padB) - (v / yMax) * (hh - padT - padB)
      const ticks = (max, n) => {
        const out = []
        const step0 = max / n
        const mag = Math.pow(10, Math.floor(Math.log(step0) / Math.LN10))
        let step = mag
        for (const m of [1, 2, 2.5, 5, 10]) if (step0 <= m * mag) { step = m * mag; break }
        for (let v = step; v < max - 1e-9; v += step) out.push(v)
        return out
      }
      const xt = ticks(span, 6).map((v) => t0 + v)
      const yt = ticks(yMax, 4)
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        yt.map((v) => h('line', { key: 'y' + v, x1: padL, y1: y(v), x2: w - padR, y2: y(v), stroke: 'var(--pae-border)', strokeWidth: 1 })),
        xt.map((v) => h('line', { key: 'x' + v, x1: x(v), y1: padT, x2: x(v), y2: hh - padB, stroke: 'var(--pae-border)', strokeWidth: 1 })),
        (marks || []).map((mk, i) => h('rect', { key: 'm' + i, x: x(mk.t) - 0.7, y: padT, width: 1.4, height: 6, fill: mk.color || '#a02c2e', opacity: 0.9 })),
        (series || []).map((s, si) => h('polyline', { key: si, fill: 'none', stroke: s.color, strokeWidth: s.width || (s.dash ? 1.4 : 1.8), strokeDasharray: s.dash ? '4 3' : undefined, opacity: s.alpha == null ? 1 : s.alpha, points: s.pts.map((p) => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ') })),
        (hlines || []).map((hl, i) => h('g', { key: 'h' + i },
          h('line', { x1: padL, y1: y(hl.v), x2: w - padR, y2: y(hl.v), stroke: hl.color || '#c2410c', strokeWidth: 1.4, strokeDasharray: '6 4' }),
          hl.label ? h('text', { x: w - padR - 4, y: y(hl.v) - 3, textAnchor: 'end', fontSize: 9, fill: hl.color || '#c2410c' }, hl.label) : null)),
        h('text', { x: padL, y: hh - 6, fontSize: 9, fill: 'var(--pae-text-2)' }, fmtT2(t0)),
        h('text', { x: w - padR, y: hh - 6, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, fmtT2(t1)),
        yt.length ? h('text', { x: padL - 5, y: y(yt[yt.length - 1]) + 3, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, yFmt ? yFmt(yt[yt.length - 1]) : Math.round(yt[yt.length - 1])) : null)
    }

    // 调度专用：时间轴堆叠柱（每步 token 构成：prefill 在下、decode 在上 + mnbt 预算虚线）
    function SchedBars({ pre, dec, budget, heightPx }) {
      const hh = heightPx || 140
      const w = 640
      const padL = 42, padR = 12, padT = 8, padB = 20
      const pts = pre || []
      if (!pts.length) return h('div', { style: { height: hh } })
      const dmap = new Map((dec || []).map((p) => [p[0], p[1]]))
      const totals = pts.map((p) => (p[1] || 0) + (dmap.get(p[0]) || 0))
      let t0 = Infinity, t1 = -Infinity
      for (const p of pts) { if (p[0] < t0) t0 = p[0]; if (p[0] > t1) t1 = p[0]; }
      const span = t1 > t0 ? t1 - t0 : 1
      let yMax = budget || 0
      for (const t of totals) if (t > yMax) yMax = t
      yMax = Math.max(1, yMax) * 1.05
      const x = (t) => padL + ((t - t0) / span) * (w - padL - padR)
      const y = (v) => padT + (hh - padT - padB) - (v / yMax) * (hh - padT - padB)
      const bw = Math.max(0.5, (w - padL - padR) / pts.length * 0.8)
      const xticks = (() => {
        const out = []
        const step0 = span / 6
        const mag = Math.pow(10, Math.floor(Math.log(step0) / Math.LN10))
        let step = mag
        for (const m of [1, 2, 2.5, 5, 10]) if (step0 <= m * mag) { step = m * mag; break }
        for (let v = Math.ceil(t0 / step) * step; v <= t1 + 1e-9; v += step) out.push(v)
        return out
      })()
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        xticks.map((tk) => h('line', { key: 'x' + tk, x1: x(tk), y1: padT, x2: x(tk), y2: hh - padB, stroke: 'var(--pae-border)', strokeWidth: 1 })),
        pts.map((p, i) => {
          const d = dmap.get(p[0]) || 0
          const xa = x(p[0]) - bw / 2
          return h('g', { key: i },
            h('rect', { x: xa, y: y(p[1] || 0), width: bw, height: Math.max(0, y(0) - y(p[1] || 0)), fill: '#e15759', opacity: 0.9 }),
            h('rect', { x: xa, y: y((p[1] || 0) + d), width: bw, height: Math.max(0, y(p[1] || 0) - y((p[1] || 0) + d)), fill: '#4e79a7', opacity: 0.9 }))
        }),
        budget != null ? h('g', null,
          h('line', { x1: padL, y1: y(budget), x2: w - padR, y2: y(budget), stroke: '#c2410c', strokeWidth: 1.4, strokeDasharray: '6 4' }),
          h('text', { x: w - padR - 4, y: y(budget) - 3, textAnchor: 'end', fontSize: 9, fill: '#c2410c' }, '预算 ' + fmtInt(budget))) : null,
        h('text', { x: padL, y: hh - 6, fontSize: 9, fill: 'var(--pae-text-2)' }, fmtT2(t0)),
        h('text', { x: w - padR, y: hh - 6, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, fmtT2(t1)))
    }

    function ArchRibbon({ types, boundaries, heightPx }) {
      const hh = heightPx || 44
      const n = (types || []).length
      if (!n) return h('div', { style: { height: hh } })
      return h('div', { style: { display: 'flex', width: '100%', height: hh, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--pae-border)' } },
        types.map((t, i) => h('div', { key: i, title: 'L' + (i + 1) + ': ' + (t || '?'), style: { flex: 1, background: MOD_COLORS[t] || '#64748b', boxShadow: (boundaries || []).includes(i + 1) ? 'inset 0 0 0 2px var(--pae-text)' : undefined } })))
    }

    function OpStrip({ instances, heightPx }) {
      const hh = heightPx || 180
      const w = 720
      const padL = 150
      const padR = 20
      const rows = instances || []
      if (!rows.length) return h('div', { style: { height: hh } })
      const t0 = Math.min(...rows.map((r) => r.startUs))
      const t1 = Math.max(...rows.map((r) => r.startUs + (r.durUs || 0)))
      const span = t1 > t0 ? t1 - t0 : 1
      const rowH = Math.max(6, (hh - 30) / rows.length)
      return h('svg', { width: '100%', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        h('line', { x1: padL, y1: hh - 18, x2: w - padR, y2: hh - 18, stroke: 'var(--pae-border)' }),
        rows.map((r, i) => {
          const x = padL + ((r.startUs - t0) / span) * (w - padL - padR)
          const width = Math.max(2, ((r.durUs || 0) / span) * (w - padL - padR))
          const y = 6 + i * rowH
          return h('g', { key: i },
            h('text', { x: padL - 6, y: y + rowH * 0.6, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, r.card || ('#' + (i + 1))),
            h('rect', { x, y, width, height: rowH - 3, fill: 'var(--pae-brand)', rx: 2, opacity: 0.85 },
              h('title', null, r.name + ' ' + fmtUs(r.startUs) + ' +' + fmtUs(r.durUs))))
        }),
        h('text', { x: padL, y: hh - 4, fontSize: 9, fill: 'var(--pae-text-2)' }, fmtUs(t0)),
        h('text', { x: w - padR, y: hh - 4, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, fmtUs(t1)))
    }

    // Gantt 契约（对齐网页）：X=Relative Time (s) · Y=Request Index（#0 底部向上）·
    // 等待(灰)/Prefill(红)/Decode(蓝) 分阶段 · 抢占深红刻度 · 观测首字包络绿线；
    // 滚轮缩放 · 拖拽平移 · 双击复位 · 悬停查看；请求多时按组聚合显示。
    function Gantt({ reqs, heightPx, obs, showObs }) {
      const hh = heightPx || 220
      const w = 760
      const padL = 44, padR = 16, padT = 8, padB = 24
      const rows = reqs || []
      const obsT = obs || []
      const C_WAIT = '#c8ccd4', C_PRE = '#e15759', C_DEC = '#4e79a7', C_PREM = '#a02c2e', C_OBS = '#2e7d32'
      const full = React.useMemo(() => {
        if (!rows.length) return { t0: 0, t1: 1 }
        // 归约求值 + 开放阶段在引擎结束时刻闭合：时轴终点 = 阶段末端（含未完成请求）
        let t0 = Infinity, t1 = 0
        for (const r of rows) {
          const a = r.a != null ? r.a : 0
          if (a < t0) t0 = a
          const end = r.e != null ? r.e : (r.f != null ? r.f : a)
          if (end > t1) t1 = end
          for (const p of (r.phases || [])) if (p.b != null && p.b > t1) t1 = p.b
        }
        t1 = t1 + 0.001
        return { t0, t1: t1 > t0 ? t1 : t0 + 1 }
      }, [rows])
      const [view, setView] = React.useState(null)
      const [hover, setHover] = React.useState(null)
      const [drag, setDrag] = React.useState(null)
      const wrapRef = React.useRef(null)
      React.useEffect(() => { setView(null) }, [rows])
      // Gantt 滚轮只缩放时间窗、不滚动右栏/整页：React 的 onWheel 以 passive 挂载导致
      // preventDefault 失效，这里改用挂在容器上的原生非 passive 监听，且只作用于本图。
      const vtRef = React.useRef(null)
      vtRef.current = view || full
      React.useEffect(() => {
        const el = wrapRef.current
        if (!el) return
        const onWheelNative = (e) => {
          e.preventDefault()
          const rect = el.getBoundingClientRect()
          if (!rect) return
          const cur = vtRef.current
          const sp = (cur && cur.t1 > cur.t0) ? cur.t1 - cur.t0 : 1
          const x = (e.clientX - rect.left) / rect.width * w
          const frac = Math.max(0, Math.min(1, (x - padL) / (w - padL - padR)))
          const mid = cur.t0 + sp * frac
          const half = sp / 2 * (e.deltaY > 0 ? 1.25 : 1 / 1.25)
          let t0 = mid - half, t1 = mid + half
          if (t1 - t0 < 1e-4) { const c = (t0 + t1) / 2; t0 = c - 5e-5; t1 = c + 5e-5 }
          setView({ t0, t1 })
        }
        el.addEventListener('wheel', onWheelNative, { passive: false })
        return () => el.removeEventListener('wheel', onWheelNative)
      }, [rows, full])

      if (!rows.length) return h('div', { style: { height: hh } })

      const vt = view || full
      const span = vt.t1 > vt.t0 ? vt.t1 - vt.t0 : 1
      const n = rows.length
      const plotH = hh - padT - padB
      const direct = n <= plotH
      const aggStep = direct ? 1 : Math.max(1, Math.ceil(n / 240))
      const shown = rows.map((r, i) => ({ r, i, k: (direct || i % aggStep === 0) ? 1 : 0 })).filter((x) => x.k)
      const rowBand = plotH / n
      const px = (v) => padL + ((v - vt.t0) / span) * (w - padL - padR)
      const yOf = (i) => padT + plotH - (i + 1) * rowBand
      const clampX = (v) => Math.max(padL, Math.min(padL + (w - padL - padR), px(v)))
      const local = (e) => {
        const rect = wrapRef.current && wrapRef.current.getBoundingClientRect()
        if (!rect) return null
        return { x: (e.clientX - rect.left) / rect.width * w, y: (e.clientY - rect.top) / rect.height * hh, mx: e.clientX - rect.left, my: e.clientY - rect.top }
      }
      const onDown = (e) => { setDrag({ x: e.clientX, view: vt }) }
      const onMove = (e) => {
        const l = local(e); if (!l) return
        if (drag) {
          const rect = wrapRef.current.getBoundingClientRect()
          const dfrac = (e.clientX - drag.x) / rect.width
          setView({ t0: drag.view.t0 - dfrac * span, t1: drag.view.t1 - dfrac * span })
        }
        const py = l.y - padT
        if (py < 0 || py > plotH) { setHover(null); return }
        const yy = plotH - py
        const i = Math.min(n - 1, Math.max(0, Math.floor(yy / plotH * n)))
        setHover(direct
          ? { i, i1: i, mx: l.mx, my: l.my }
          : { i, i1: Math.min(n - 1, Math.floor((yy + 1) / plotH * n)), mx: l.mx, my: l.my, agg: true })
      }
      const onLeave = () => { setDrag(null); setHover(null) }
      const hoverNode = hover && rows[hover.i] ? rows[hover.i] : null
      const phaseCol = (k) => (k === 0 ? C_WAIT : (k === 1 ? C_PRE : C_DEC))
      const obsPts = (showObs && obsT.length) ? obsT.map((tr, i) => ({ x: px(tr[1]), y: padT + plotH - (i + 0.5) * rowBand })).filter((p, i) => direct || i % aggStep === 0) : []
      const xticks = (() => {
        const out = []
        const step0 = span / 8
        const mag = Math.pow(10, Math.floor(Math.log(step0) / Math.LN10))
        let step = mag
        for (const m of [1, 2, 2.5, 5, 10]) if (step0 <= m * mag) { step = m * mag; break }
        for (let v = Math.ceil(vt.t0 / step) * step; v <= vt.t1 + 1e-9; v += step) out.push(v)
        return out
      })()

      return h('div', { ref: wrapRef, className: 'pae-gwrap', style: { height: hh + 8, cursor: drag ? 'grabbing' : 'grab' }, onMouseDown: onDown, onMouseMove: onMove, onMouseUp: () => setDrag(null), onMouseLeave: onLeave, onDoubleClick: () => setView(null) },
        h('svg', { width: '100%', height: hh, viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'none', style: { display: 'block' } },
          xticks.map((tk) => h('line', { key: 'x' + tk, x1: px(tk), y1: padT, x2: px(tk), y2: padT + plotH, stroke: 'var(--pae-border)', strokeWidth: 1 })),
          shown.map((x) => {
            const r = x.r
            const band = rowBand * aggStep
            const rh = Math.max(0.7, band - (band > 2.5 ? 1 : 0.2))
            const y = yOf(x.i)
            const phases = r.phases || []
            const fallback = []
            if (r.a != null) {
              fallback.push({ a: r.a, b: (r.f != null ? r.f : (r.e != null ? r.e : r.a)), k: 0 })
              if (r.f != null && r.e != null) fallback.push({ a: r.f, b: r.e, k: 2 })
            }
            const phs = (phases.length ? phases : fallback).filter((p) => p && isFinite(p.a) && isFinite(p.b) && p.b > p.a)
            return h('g', { key: x.i },
              phs.map((p, pi) => {
                const x0 = clampX(p.a), x1 = clampX(p.b)
                if (x1 <= padL + 0.5 || x0 >= padL + (w - padL - padR)) return null
                return h('rect', { key: pi, x: x0, y, width: Math.max(0.5, x1 - x0), height: rh, fill: phaseCol(p.k), rx: 0.5, opacity: 0.9 })
              }),
              (r.pt || []).map((tp, ti) => {
                const xp = px(tp)
                if (xp < padL || xp > padL + (w - padL - padR)) return null
                return h('rect', { key: 'p' + ti, x: xp - 0.6, y: y - 1, width: 1.4, height: rh + 2, fill: C_PREM })
              }))
          }),
          obsPts.length ? h('polyline', { fill: 'none', stroke: C_OBS, strokeWidth: 1.2, strokeDasharray: '2 2', opacity: 0.65, points: obsPts.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ') }) : null,
          xticks.map((tk) => h('text', { key: 'xt' + tk, x: px(tk), y: hh - 7, textAnchor: 'middle', fontSize: 9, fill: 'var(--pae-text-2)' }, fmtT2(tk))),
          [0, Math.round(n / 2), n].filter((v, idx, arr) => arr.indexOf(v) === idx).map((v) => {
            const yv = padT + plotH - v / n * plotH
            return h('g', { key: 'y' + v },
              h('line', { x1: padL, y1: yv, x2: padL + (w - padL - padR), y2: yv, stroke: 'var(--pae-border)', strokeWidth: 1 }),
              h('text', { x: padL - 4, y: yv + 3, textAnchor: 'end', fontSize: 9, fill: 'var(--pae-text-2)' }, String(v)))
          }),
          h('text', { x: padL + (w - padL - padR) / 2, y: hh - 1, textAnchor: 'middle', fontSize: 8.5, fill: 'var(--pae-text-3)' }, 'Relative Time (s)')),
        hover ? h('div', { className: 'pae-ghover', style: { left: Math.min(hover.mx + 12, w - 190), top: Math.max(4, hover.my - 10) } },
          hover.agg ? h('div', null, '请求 ' + hover.i + ' – ' + hover.i1 + '（聚合）')
            : h('div', null,
                h('div', null, '请求 #' + hover.i),
                h('div', null, '到达 ' + fmtT2(hoverNode.a) + (hoverNode.f != null ? ' · 首token ' + fmtT2(hoverNode.f) : '')),
                h('div', null, (hoverNode.phases || []).filter((p) => isFinite(p.a) && isFinite(p.b) && p.b > p.a).map((p) => ['等待', 'Prefill', 'Decode'][p.k] + ' ' + fmtT2(p.b - p.a)).join(' → ') || '未开始'),
                h('div', null, (hoverNode.fin ? '完成 ' + fmtT2(hoverNode.e) + ' · 输出 ' + (hoverNode.o || 0) + ' tok' : '未完成') + (hoverNode.pre ? ' · 抢占 ' + hoverNode.pre + ' 次' : '')))) : null)
    }

    function downloadCsv(filename, header, rows) {
      const esc = (v) => {
        const s = v == null ? '' : String(v)
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
      }
      const lines = [header.map(esc).join(','), ...(rows || []).map((r) => r.map(esc).join(','))]
      try {
        const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)
      } catch (e) { /* 下载失败不阻断 */ }
    }
    function crc32(buf) {
      const table = crc32.table || (crc32.table = (() => {
        const t = new Int32Array(256)
        for (let n = 0; n < 256; n++) {
          let c = n
          for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
          t[n] = c
        }
        return t
      })())
      let crc = 0xFFFFFFFF
      for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8)
      return (crc ^ 0xFFFFFFFF) >>> 0
    }
    function storeZip(files) {
      const enc = new TextEncoder()
      const parts = []
      const central = []
      let offset = 0
      for (const f of files) {
        const name = enc.encode(f.name)
        const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data
        const crc = crc32(data)
        const lh = new Uint8Array(30 + name.length)
        const dv = new DataView(lh.buffer)
        dv.setUint32(0, 0x04034b50, true)
        dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true)
        dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true)
        dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true)
        lh.set(name, 30)
        parts.push(lh, data)
        const ch = new Uint8Array(46 + name.length)
        const cd = new DataView(ch.buffer)
        cd.setUint32(0, 0x02014b50, true)
        cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true)
        cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true)
        cd.setUint16(28, name.length, true); cd.setUint32(42, offset, true)
        ch.set(name, 46)
        central.push(ch)
        offset += 30 + name.length + data.length
      }
      let cdSize = 0
      for (const c of central) cdSize += c.length
      const eocd = new Uint8Array(22)
      const ev = new DataView(eocd.buffer)
      ev.setUint32(0, 0x06054b50, true)
      ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true)
      ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true)
      const out = new Uint8Array(offset + cdSize + 22)
      let p = 0
      for (const part of parts) { out.set(part, p); p += part.length }
      for (const c of central) { out.set(c, p); p += c.length }
      out.set(eocd, p)
      return out
    }
    function downloadXlsx(filename, header, rows) {
      downloadXlsxSheets(filename, [{ name: 'host', header, rows }])
    }
    function downloadXlsxSheets(filename, sheets) {
      const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      const col = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26) } return s }
      const cell = (c, r, v) => `<c r="${c}${r}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
      const sheetXml = (s) => {
        let rowsXml = `<row r="1">${s.header.map((hn, ci) => cell(col(ci), 1, hn)).join('')}</row>`
        ;(s.rows || []).forEach((row, ri) => {
          rowsXml += `<row r="${ri + 2}">${row.map((v, ci) => cell(col(ci), ri + 2, v)).join('')}</row>`
        })
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`
      }
      const list = sheets || []
      const sheetsXml = list.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')
      const wbRelsXml = list.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      const ctypesOverrides = list.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      const files = [
        { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${ctypesOverrides}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>` },
        { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
        { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetsXml}</sheets></workbook>` },
        { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRelsXml}</Relationships>` },
        ...list.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) })),
      ]
      try {
        const bytes = storeZip(files)
        const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = filename; a.click()
        URL.revokeObjectURL(url)
      } catch (e) { /* 导出失败不阻断 */ }
    }

    // ---------------------------------------------------------------------
    // X6 全图（算子路径结构图：逐边箭头 + 模块虚线框 + 残差实线）
    // ---------------------------------------------------------------------
    const STRUCT_FILL = {
      tensor: { fill: '#e7f6df', stroke: '#c5e0b4', ink: '#2f6b45' },
      weight: { fill: '#f6ead2', stroke: '#e4cf9e', ink: '#7a5a22' },
      op: { fill: '#fff2ac', stroke: '#ead56a', ink: '#6a5a16' },
      fusion: { fill: '#fbe7e6', stroke: '#f0c9c7', ink: '#8a4548' },
      cache: { fill: '#e3eef8', stroke: '#b5cbe4', ink: '#2a5278' },
      plus: { fill: '#ffffff', stroke: '#d5ddd6', ink: '#8b948c' },
    }
    const STRUCT_KIND = { tensor: 'TENSOR', weight: 'WEIGHT', op: 'OP', fusion: 'FUSION', cache: 'CACHE' }
    const STRUCT_SEL = '#7c6bb5'
    const STRUCT_FLOW = '#3e6554'
    const STRUCT_WEIGHT_LINE = '#927042'
    function stLineBudget(w) { return Math.max(8, Math.floor((w - 20) / 5.8)) }
    function stTitleLines(text, w) {
      const s = text || ''
      const max = Math.max(8, Math.floor((w - 24) / 7.2))
      if (s.length <= max) return [s]
      let cut = s.lastIndexOf('_', max)
      if (cut < 4) cut = max; else cut += 1
      let rest = s.slice(cut)
      if (rest.length > max) rest = rest.slice(0, max - 1) + '…'
      return [s.slice(0, cut), rest]
    }
    function stShapeLines(text, w) {
      let rest = text || ''
      const max = stLineBudget(w)
      const lines = []
      while (rest.length > max) {
        let cut = rest.lastIndexOf(',', max)
        if (cut < 4) cut = rest.lastIndexOf(' ', max)
        if (cut < 4) cut = max
        const take = rest.charAt(cut) === ',' ? cut + 1 : cut
        lines.push(rest.slice(0, take).trim())
        rest = rest.slice(take).trim()
      }
      if (rest) lines.push(rest)
      return lines.length ? lines : ['']
    }
    function stFitLine(s, w) {
      const text = s || ''
      const max = stLineBudget(w)
      return text.length <= max ? text : text.slice(0, max - 1) + '…'
    }
    function X6Graph({ scene, scheme, onNode, selected, scrollRef }) {
      const nodes = (scene && scene.nodes) || []
      if (!nodes.length) return h(Empty)
      const W = scene.width || 1040
      const H = Math.max(220, scene.height || 420)
      const byId = {}
      nodes.forEach((n) => { byId[n.id] = n })
      const pal = KIND_PALETTES[scheme % KIND_PALETTES.length]
      const web = (scheme % KIND_PALETTES.length) === 0
      const flowVar = 'var(--pae-struct-flow)'
      const weightLineVar = 'var(--pae-struct-weight-line)'
      // 进入目标算子的 down 边里是否同时有张量与权重（对齐参考 draw() 的入边分离）
      const inWeight = {}
      const inTensor = {}
      ;(scene.edges || []).forEach((e) => {
        if ((e.route || 'down') !== 'down') return
        const k = (byId[e.a] || {}).kind
        if (k === 'weight') inWeight[e.b] = true
        else if (k === 'tensor') inTensor[e.b] = true
      })

      function edgePath(e) {
        const a = byId[e.a]; const b = byId[e.b]
        if (!a || !b) return null
        const route = e.route || 'down'
        const fromWeight = e.kind === 'weight'
        if (route === 'skirt') {
          const leaveDx = e.land === 'right' ? 40 : (e.land === 'out' ? -40 : 0)
          const sax = a.x + a.w / 2 + leaveDx
          const sbx = b.x + b.w / 2
          const yLeave = a.y + a.h + 16 + (e.sdy || 0)
          const yEnter = b.y - 16
          const channel = e.sdx ? e.sdx : (e.land === 'gutter' ? 14 : (e.land === 'right' ? a.x + a.w + 18 : (e.land === 'out' ? a.x - 42 : a.x - 18)))
          const eastHit = e.land === 'east-u' ? -14 : (e.land === 'east-d' ? 14 : 0)
          if (eastHit) {
            const yHit = b.y + b.h / 2 + eastHit
            return `M ${sax} ${yLeave} L ${channel} ${yLeave} L ${channel} ${yHit} L ${b.x + b.w} ${yHit}`
          }
          const enterX = e.land === 'gutter' ? sbx : (e.land === 'right' ? b.x + b.w - 48 : (e.land === 'out' ? b.x + 22 : b.x + 36))
          return `M ${sax} ${yLeave} L ${channel} ${yLeave} L ${channel} ${yEnter} L ${enterX} ${yEnter}`
        }
        if (route === 'left' || route === 'right') {
          const dy = e.sdx || 0
          const ay = a.y + a.h / 2 + dy
          const by = b.y + b.h / 2 + dy
          const x1 = route === 'right' ? a.x + a.w : a.x
          const x2 = route === 'right' ? b.x : b.x + b.w
          if (Math.abs(ay - by) < 1.5) return `M ${x1} ${ay} L ${x2} ${by}`
          const mid = (x1 + x2) / 2
          return `M ${x1} ${ay} L ${mid} ${ay} L ${mid} ${by} L ${x2} ${by}`
        }
        const ax = a.x + a.w / 2 + (e.sdx || 0)
        let dx = 0
        if (e.land === 'src') dx = ax - (b.x + b.w / 2)
        else if (e.tdx) dx = e.tdx
        else if (inWeight[e.b] && inTensor[e.b] && (b.kind === 'op' || b.kind === 'fusion')) dx = fromWeight ? 26 : -26
        const bx = b.x + b.w / 2 + dx
        const sy = a.y + a.h
        const ty = b.y
        if (Math.abs(ax - bx) < 1.5) return `M ${ax} ${sy} L ${bx} ${ty}`
        let bus = e.land === 'low' ? ty - 18 : sy + Math.max(18, (ty - sy) / 2)
        bus += e.sdy || 0
        return `M ${ax} ${sy} L ${ax} ${bus} L ${bx} ${bus} L ${bx} ${ty}`
      }

      function residualPath(r) {
        const a = byId[r.from]; const b = byId[r.to]
        if (!a || !b) return null
        const railX = 14
        const yLeave = a.y + a.h / 2
        const yEnter = r.into === 'left' ? b.y + b.h / 2 : b.y - 16
        const xEnter = r.into === 'left' ? b.x : b.x + b.w / 2
        const yTarget = r.into === 'left' ? yEnter : b.y
        const head = `M ${a.x} ${yLeave} L ${railX} ${yLeave} L ${railX} ${yEnter}`
        return r.into === 'left' ? `${head} L ${xEnter} ${yTarget}` : `${head} L ${xEnter} ${yEnter} L ${xEnter} ${yTarget}`
      }

      function frameBox(ids) {
        let box = null
        ids.forEach((id) => {
          const n = byId[id]
          if (!n) return
          if (!box) box = { x: n.x, y: n.y, r: n.x + n.w, b: n.y + n.h }
          else { box.x = Math.min(box.x, n.x); box.y = Math.min(box.y, n.y); box.r = Math.max(box.r, n.x + n.w); box.b = Math.max(box.b, n.y + n.h) }
        })
        return box
      }

      function renderNode(n) {
        if (n.kind === 'label') {
          const lines = String(n.name || '').split('\n')
          return h('g', { key: n.id, transform: 'translate(' + n.x + ',' + n.y + ')' },
            h('rect', { width: n.w, height: n.h, fill: 'transparent', stroke: 'transparent' }),
            lines.map((ln, i) => h('text', { key: i, x: 0, y: 14 + i * 16, fontSize: 13, fontWeight: 650, style: { fill: web ? 'var(--pae-struct-frame-text)' : '#5c6b63' } }, ln)))
        }
        if (n.kind === 'plus') {
          return h('g', { key: n.id, transform: 'translate(' + n.x + ',' + n.y + ')', onClick: () => onNode && onNode(n), style: { cursor: 'pointer' } },
            h('circle', { cx: n.w / 2, cy: n.h / 2, r: Math.min(n.w, n.h) / 2, fill: STRUCT_FILL.plus.fill, stroke: STRUCT_FILL.plus.stroke, strokeWidth: 1 }),
            h('text', { x: n.w / 2, y: n.h / 2 + 6, textAnchor: 'middle', fontSize: 16, fontWeight: 500, fill: STRUCT_FILL.plus.ink }, '+'))
        }
        const isSel = selected && selected === n.id
        const titles = n.lines && n.lines.length ? n.lines : stTitleLines(n.name, n.w)
        const two = titles.length > 1
        const shapeTwo = n.kind === 'tensor' || n.kind === 'weight'
        const shapes = shapeTwo ? stShapeLines(n.shape, n.w) : [stFitLine(n.shape, n.w)]
        const kind = n.kind || 'op'
        let rectFill, rectStroke, kickerFill, titleFill, subFill, sw, fillOpacity
        if (web) {
          rectFill = 'var(--pae-struct-' + kind + '-fill)'
          rectStroke = isSel ? 'var(--pae-struct-sel)' : 'var(--pae-struct-' + kind + '-stroke)'
          kickerFill = 'var(--pae-struct-' + kind + '-ink)'
          titleFill = 'var(--pae-struct-title)'
          subFill = 'var(--pae-struct-sub)'
          sw = isSel ? 2 : 1
        } else {
          const c = pal[kind] || '#94a3b8'
          const isFusion = kind === 'fusion' || n.inner
          rectFill = c
          rectStroke = c
          kickerFill = c
          titleFill = 'var(--pae-text)'
          subFill = 'var(--pae-text-2)'
          sw = isSel ? 2 : (isFusion ? 1.6 : 1)
          fillOpacity = 0.14
        }
        return h('g', { key: n.id, transform: 'translate(' + n.x + ',' + n.y + ')', onClick: () => onNode && onNode(n), style: { cursor: 'pointer' } },
          h('rect', { width: n.w, height: n.h, rx: 10, style: { fill: rectFill, fillOpacity, stroke: rectStroke, strokeWidth: sw } }),
          h('text', { x: 12, y: 16, fontSize: 10, fontWeight: 700, letterSpacing: 0.4, style: { fill: kickerFill }, pointerEvents: 'none' }, STRUCT_KIND[n.kind] || ''),
          h('text', { x: 12, y: 32, fontSize: two ? 12 : ((n.name || '').length > 26 ? 11 : 13), fontWeight: 650, style: { fill: titleFill }, pointerEvents: 'none' }, titles[0] || ''),
          two ? h('text', { x: 12, y: 46, fontSize: 12, fontWeight: 650, style: { fill: titleFill }, pointerEvents: 'none' }, titles[1] || '') : null,
          h('text', { x: 12, y: two ? 64 : 50, fontSize: 11, style: { fill: subFill }, pointerEvents: 'none' }, shapes[0] || ''),
          shapeTwo && shapes[1] ? h('text', { x: 12, y: two ? 80 : 66, fontSize: 11, style: { fill: subFill }, pointerEvents: 'none' }, shapes[1]) : null)
      }

      return h('div', { ref: scrollRef, className: 'pae-gwrap', style: { height: 'clamp(320px, calc(100vh - 340px), 760px)' } },
        h('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, style: { display: 'block' } },
          h('defs', null,
            h('marker', { id: 'pae-arr-solid', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' },
              h('path', { d: 'M 0 0 L 10 5 L 0 10 z', style: { fill: flowVar } })),
            h('marker', { id: 'pae-arr-weight', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' },
              h('path', { d: 'M 0 0 L 10 5 L 0 10 z', style: { fill: weightLineVar } }))),
          (scene.frames || []).map((f, i) => {
            const b = frameBox(f.ids)
            if (!b) return null
            return h('g', { key: 'f' + i },
              h('rect', { className: 'pae-gframe', x: b.x - 12, y: b.y - 32, width: b.r - b.x + 24, height: b.b - b.y + 44, rx: 14 }),
              h('text', { x: b.x, y: b.y - 14, fontSize: 13, fontWeight: 650, style: { fill: web ? 'var(--pae-struct-frame-text)' : '#5c6b63' } }, f.title))
          }),
          (scene.edges || []).map((e, i) => {
            const d = edgePath(e)
            if (!d) return null
            const weight = e.kind === 'weight'
            return h('path', { key: 'e' + i, d, className: 'pae-gedge' + (weight ? ' dash' : ''), style: { stroke: weight ? weightLineVar : flowVar }, markerEnd: weight ? 'url(#pae-arr-weight)' : 'url(#pae-arr-solid)' })
          }),
          (scene.residuals || []).map((r, i) => {
            const d = residualPath(r)
            if (!d) return null
            return h('path', { key: 'r' + i, d, className: 'pae-gedge', style: { stroke: flowVar }, markerEnd: 'url(#pae-arr-solid)' })
          }),
          nodes.map(renderNode)))
    }

    // 明细看板（网页 host_memory 的 mem-details：6 张公式拆解卡）
    function MemoryDetail({ detail, t }) {
      const list = (detail && detail.steps) || []
      const total = (detail && detail.total) || 1
      if (!list.length) return null
      return h('div', { className: 'pae-mdList' },
        list.map((d, i) => {
          const pct = total > 0 ? (d.value / total * 100).toFixed(1) + '% of total' : '0.0% of total'
          return h('div', { key: i, className: 'pae-mdCard' },
            h('div', { className: 'pae-mdHead' },
              h('span', { className: 'pae-mdLabel' }, h('span', { className: 'pae-dot', style: { background: d.color } }), d.label),
              h('span', { className: 'pae-mdValue' }, gbNum(d.value, 3) + ' GiB')),
            h('div', { className: 'pae-mdPct' }, pct),
            (d.steps || []).map((st, si) => h('div', { key: si, className: 'pae-mdStep' },
              h('span', { className: 'pae-mdStepK' }, st[0]),
              h('code', null, st[1]),
              h('span', { className: 'pae-mdStepV' }, st[2]))))
        }))
    }

    // ---------------------------------------------------------------------
    // Tab: Memory / KV
    // ---------------------------------------------------------------------
    function MemoryTab({ t, state }) {
      const catalog = state && state.memory
      const families = (catalog && catalog.families) || []
      const [family, setFamily] = React.useState('')
      const [model, setModel] = React.useState('')
      const [repo, setRepo] = React.useState('')
      const [variants, setVariants] = React.useState([])
      const [deviceTable, setDeviceTable] = React.useState([])
      const [form, setForm] = React.useState({})
      const [result, run] = useLoad()

      const models = React.useMemo(() => {
        const f = families.find((x) => x.name === family)
        return (f && f.models) || []
      }, [families, family])

      const PREFER = ['DeepSeek-V4-Flash-0731', 'DeepSeek-V4-Flash', 'DeepSeek-V4-Pro']
      React.useEffect(() => {
        if (!families.length || family) return
        let pickFam = families[0].name
        for (const pref of PREFER) {
          const hit = families.find((f) => f.models.some((x) => x.name === pref))
          if (hit) { pickFam = hit.name; break }
        }
        setFamily(pickFam)
      }, [families, family])
      React.useEffect(() => {
        if (!family || model || !models.length) return
        let pickModel = models[0].name
        for (const pref of PREFER) {
          if (models.some((x) => x.name === pref)) { pickModel = pref; break }
        }
        setModel(pickModel)
      }, [family, models, model])

      React.useEffect(() => {
        callAction('memory.devices', {}).then((ds) => setDeviceTable(ds || [])).catch(() => {})
      }, [])

      React.useEffect(() => {
        if (!model) return
        callAction('memory.variants', { model }).then((vs) => {
          setVariants(vs || [])
          const def = (vs || []).find((v) => v.isDefault) || (vs || [])[0]
          if (def) setRepo(def.label)
        }).catch(() => setVariants([]))
        callAction('memory.defaults', { model }).then((ds) => {
          if (!ds || ds.error) return
          const sv = ds.serving || {}
          const next = {}
          if (ds.device_type) next.device_type = ds.device_type
          if (ds.npu_hbm_gb != null) next.npu_hbm_gb = ds.npu_hbm_gb
          if (ds.input_len != null) next.input_len = ds.input_len
          if (ds.output_len != null) next.output_len = ds.output_len
          if (sv.tp != null) next.tp = sv.tp
          if (sv.dp != null) next.dp = sv.dp
          if (sv.ep != null) next.ep = sv.ep
          if (sv.max_model_len != null) next.max_model_len = sv.max_model_len
          if (sv.max_num_seqs != null) next.max_num_seqs = sv.max_num_seqs
          if (sv.max_num_batched_tokens != null) next.max_num_batched_tokens = sv.max_num_batched_tokens
          if (sv.block_size != null) next.block_size = sv.block_size
          if (sv.num_speculative_tokens != null) next.num_speculative_tokens = sv.num_speculative_tokens
          if (sv.gpu_memory_utilization != null) next.gpu_memory_utilization = sv.gpu_memory_utilization
          next.spec_type = ds.spec_type || 'none'
          next.kv_cache_dtype = ds.kv_cache_dtype || 'auto'
          next.enable_dsa_cp = ds.enable_dsa_cp !== false
          next.async_scheduling = ds.async_scheduling != null ? String(ds.async_scheduling) : '0'
          next.chat_mode = ds.chat_mode || 'chat'
          next.thinking_mode = ds.thinking_mode || 'on'
          next.kv_cache_memory_gb = ''
          next.aclgraph_count = ds.aclgraph_count != null ? ds.aclgraph_count : 5
          next.cann_gb = ds.cann_gb != null ? ds.cann_gb : 1
          setForm(next)
        }).catch(() => {})
      }, [model])

      const setF = (k, v) => setForm((p) => Object.assign({}, p, { [k]: v }))
      const onDeviceChange = (v) => {
        setF('device_type', v)
        const d = deviceTable.find((x) => x.device === v)
        if (d && d.hbm != null) setF('npu_hbm_gb', d.hbm)
      }

      const submit = () => {
        const v = variants.find((x) => x.label === repo)
        const chatMode = form.chat_mode || 'chat'
        const thinking = form.thinking_mode !== 'off'
        const chatTemplate = chatMode === 'none' ? 'none' : (thinking ? 'chat-thinking' : 'chat-no-thinking')
        const params = Object.assign({}, form, {
          model,
          owner: v ? v.owner : undefined,
          repo: v ? v.repo : undefined,
          quantization: (v && v.quant) || undefined,
          chat_template: chatTemplate,
          async_scheduling: form.async_scheduling != null && form.async_scheduling !== '' ? Number(form.async_scheduling) : undefined,
          enable_dsa_cp: form.enable_dsa_cp != null ? Boolean(form.enable_dsa_cp) : undefined,
        })
        delete params.chat_mode
        delete params.thinking_mode
        run(callAction('memory.estimate', params))
      }

      const gib = (result.data && result.data.gib) || {}
      const pool = (result.data && result.data.pool) || {}
      const conc = (result.data && result.data.concurrency) || {}
      const wm = result.data && result.data.weight_modules
      const assumptions = result.data && result.data.assumptions
      const mc = (result.data && result.data.mem_components) || {}
      const meta = (result.data && result.data.model_meta) || null
      const comb = (result.data && result.data.combo) || {}
      const hbm = Number(gib.npu_hbm) || 0
      const kvMem = Number(gib.available_kv) || 0
      const weightGb = Number(gib.weight_per_rank) || 0
      const actGb = Number(gib.peak_activation) || 0
      const ntGb = Number(gib.non_torch) || 0
      // NPU graph 用 mem_components.aclgraph 原始值（gib.npu_graph 是 4 位舍入值，
      // 直接 3 位显示会把 0.251457 进位成 0.252，与网页的 0.251 不一致）
      const graphGb = Number(mc.aclgraph != null ? mc.aclgraph : gib.npu_graph) || 0
      const osGb = Number(gib.os_reserved) || 0
      const hcclGb = Number(mc.hccl) || 0
      const cannGb = Number(mc.cann) || 0
      // 网页「of total」口径 = 单卡实际消费者合计（不含剩余未分配）
      const consumersTotal = weightGb + kvMem + actGb + ntGb + graphGb + osGb
      const restGb = Math.max(0, hbm - consumersTotal)
      const usedGb = consumersTotal
      const blocks = conc.blocks || {}
      const mnsTotal = Number(conc.max_num_seqs) || 0
      const blocksFit = Number(conc.memory_per_rank) || 0
      // CONCURRENCY 表公式精确化（只改式子/单位，不动布局与估算结果）：
      const dpEff = Math.max(1, Math.trunc(Number(comb.dp) || Number(form.dp) || 1))
      const bsB = Math.max(0, Math.trunc(Number(pool.block_size) || Number(form.block_size) || 0))
      // 实际终态上下文 / 实际 spec / 运行时额外块：一律取本次引擎结果（React 只显示）。
      // 结果页展示期间改表单不重算时，公式不得随可编辑表单漂移（chat 补偿已折算、
      // spec=none 实际为 0 都由引擎给出）；仅缺引擎值时回退表单显式值。
      const specTokM = Math.max(0, Math.trunc(Number(conc.actual_spec) || 0))
      const ctxFinal = Number(conc.final_context_tokens)
        || (Math.max(1, Math.trunc(Number(form.input_len) || 0)) + Math.max(0, Math.trunc(Number(form.output_len) || 0)))
      const ovhB = Math.max(0, Math.trunc(Number(pool.overhead_blocks) || 0))
      // ① KV 块池：GiB→B 单位换算 + SWA hybrid 的 V1 非共享预算缩放
      const swScaleM = (pool.kv_backing_mode === 'v1_per_layer_scaled' && pool.kv_budget_scale != null)
        ? pool.kv_budget_scale : null
      const kvBlockExpr = 'available_kv_gb(' + gbNum(kvMem, 2) + ' GiB) × 2^30 ÷ bytes_per_block('
        + fmtInt(pool.bytes_per_block || 0) + ' B)'
        + (swScaleM != null ? ' × kv_budget_scale(' + swScaleM + ')' : '')
      // ② 终态每请求 held 块：逐分支实际式子（与网页 host_memory 同口径），值取引擎 end_held
      let endHeldExpr
      if (pool.swa) {
        endHeldExpr = pool.swa.full_groups + ' × ⌈(final_context(' + fmtInt(ctxFinal) + ') + 2×spec(' + specTokM + ')) ÷ block_size(' + bsB + ')⌉'
          + ' + ' + pool.swa.sliding_groups + ' × SWA(win=' + pool.swa.window + ', held=' + fmtInt(pool.swa.swa_held_per_group) + ' 块)'
          + (ovhB > 0 ? ' + overhead_runtime(' + fmtInt(ovhB) + ')' : '')
      } else if (pool.v41) {
        const v41 = pool.v41
        const v41Ctx = v41.final_context_tokens || ctxFinal
        const v41Spec = v41.spec_tokens != null ? v41.spec_tokens : specTokM
        endHeldExpr = '⌈(final_context(' + fmtInt(v41Ctx) + ') + 2×spec(' + v41Spec + ')) ÷ block_size(' + bsB + ')⌉'
          + ' + state(' + fmtInt(v41.state_blocks_per_request) + ')'
          + ' + ' + fmtInt(v41.sliding_window_groups) + ' × [ ⌈(final_context(' + fmtInt(v41Ctx) + ') + 2×spec(' + v41Spec + ')) ÷ block_size(' + bsB + ')⌉'
          + ' − ⌊max(0, final_context − 2 − spec − window(' + fmtInt(v41.sliding_window) + ') + 1) ÷ block_size(' + bsB + ')⌋ ]'
      } else if (pool.v4) {
        const sd = pool.v4.steady_dims || {}
        const v4Spec = pool.v4.spec_tokens != null ? pool.v4.spec_tokens : specTokM
        endHeldExpr = 'Σ_kv_groups(6) ⌈(final_context(' + fmtInt(ctxFinal) + ') + 2×spec(' + v4Spec + ')) ÷ group_block_size_g⌉'
          + ' − Σ_windowed ⌊max(0, final_context(' + fmtInt(ctxFinal) + ') − in_flight(' + fmtInt(pool.v4.in_flight_tokens) + ') − window_g) ÷ group_block_size_g⌋'
          + (sd.mla_block ? '（g: MLA ' + sd.mla_block + ' / SWA ' + sd.swa_block + ' / c4 ' + sd.c4_block + ' / c128 ' + sd.c128_block + '）' : '')
      } else {
        endHeldExpr = '⌈(final_context(' + fmtInt(ctxFinal) + ') + 2×spec(' + specTokM + ')) ÷ block_size(' + bsB + ')⌉'
          + (ovhB > 0 ? ' + overhead_runtime(' + fmtInt(ovhB) + ')' : '')
      }
      // ③ 准入行：in-flight 设计口径 = max_concurrent_batches × mnbt（不是 max_num_seqs 槽位上限）
      const inFlightDesign = Number(conc.in_flight_tokens)
        || (Math.max(1, Number(conc.max_concurrent_batches) || 2) * Math.max(1, Number(conc.mnbt) || 0))
      const admExpr = 'max(gate(准入闸门), prefill_chunk, multi_chunk_peak)（in-flight = max_concurrent_batches('
        + fmtInt(conc.max_concurrent_batches || 2) + ') × mnbt(' + fmtInt(conc.mnbt || 0) + ') = '
        + fmtInt(inFlightDesign) + ' tokens）'
      // ④ 实际最大并发：min(每 rank 限制 × DP, 全局 max_num_seqs)（网页 capExpr 同口径）
      const capExpr = dpEff > 1
        ? 'min(blocks_fit_per_rank(' + fmtInt(blocksFit) + ') × DP(' + dpEff + '), max_num_seqs(' + fmtInt(mnsTotal) + '))'
        : 'min(blocks_fit_per_rank(' + fmtInt(blocksFit) + '), max_num_seqs(' + fmtInt(mnsTotal) + '))'

      // 显存构成（网页 MEMORY MAP 图例顺序：权重 / KV / act / HCCL / NPU graph / CANN / OS）
      const memSegs = [
        { label: t('mem.legend.weight'), value: weightGb, color: '#f59e0b' },
        { label: 'KV Cache Memory', value: kvMem, color: '#2563eb' },
        { label: 'peak activation', value: actGb, color: '#10b981' },
        { label: 'HCCL', value: hcclGb, color: '#eab308' },
        { label: 'NPU graph', value: graphGb, color: '#ec4899' },
        { label: 'CANN', value: cannGb, color: '#3b82f6' },
        { label: 'Device OS', value: osGb, color: '#94a3b8' },
      ]
      // 环形图（网页 KV CACHE：按值降序 + 剩余未分配）
      const donutParts = [
        { label: 'KV Cache Memory', value: kvMem, color: '#2563eb' },
        { label: t('mem.legend.weight'), value: weightGb, color: '#f59e0b' },
        { label: 'OS 预留', value: osGb, color: '#94a3b8' },
        { label: 'non-torch', value: ntGb, color: '#eab308' },
        { label: 'peak activation', value: actGb, color: '#10b981' },
        { label: 'NPU graph memory', value: graphGb, color: '#8b5cf6' },
        { label: '剩余未分配', value: restGb, color: '#cbd5e1' },
      ].sort((a, b) => b.value - a.value)

      // 权重分片：Main / Spec 两块
      const isSpecRow = (r) => r.category === 'MTP' || /^(MTP|DSpark)\b/i.test(String(r.module || ''))
      const wmMain = wm ? wm.filter((r) => !isSpecRow(r)) : []
      const wmSpec = wm ? wm.filter((r) => isSpecRow(r)) : []
      const sumOf = (rows, k) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0)
      const mainPer = sumOf(wmMain, 'per_bytes'), mainFull = sumOf(wmMain, 'full_bytes')
      const specPer = sumOf(wmSpec, 'per_bytes'), specFull = sumOf(wmSpec, 'full_bytes')
      const totalPer = mainPer + specPer
      const totalFull = mainFull + specFull

      const weightBlock = (title, rows, per, full, emptyText) => h('details', { className: 'pae-wblock' },
        h('summary', null,
          h('span', { className: 'pae-wbTitle' }, title),
          h('span', { className: 'pae-wbMeta' }, rows.length
            ? '每卡 ' + gbNum(per / 1073741824, 3) + ' GiB · 全模型 ' + gbNum(full / 1073741824, 3) + ' GiB'
            : '—')),
        rows.length
          ? h('div', { className: 'pae-tableScroll', style: { maxHeight: 320, border: 'none' } },
            h('table', { className: 'pae-table' },
              h('thead', null, h('tr', null,
                h('th', null, t('mem.wt.module')), h('th', null, t('mem.wt.formula')),
                h('th', { className: 'pae-num' }, t('mem.wt.full')), h('th', null, t('mem.wt.shard')),
                h('th', { className: 'pae-num' }, t('mem.wt.per')))),
              h('tbody', null, rows.map((r, i) => h('tr', { key: i },
                h('td', null, r.module),
                h('td', null, h('code', { style: { fontSize: 11, color: 'var(--pae-text-2)' } }, r.formula || '')),
                h('td', { className: 'pae-num' }, fmtInt(r.full_bytes)),
                h('td', null, r.shard || ''),
                h('td', { className: 'pae-num' }, fmtInt(r.per_bytes)))))))
          : h('div', { className: 'pae-empty', style: { padding: 16 } }, emptyText))

      const kpi = (color, label, value, tag) => h('div', { className: 'pae-kpi' },
        h('div', { className: 'pae-kpiLabel' }, h('span', { className: 'pae-dot', style: { background: color } }), label),
        h('div', { className: 'pae-kpiValue', style: { fontSize: 20 } }, value),
        tag ? h('div', { style: { fontSize: 11, color: 'var(--pae-dim)', marginTop: 2 } }, tag) : null)

      return h('div', { className: 'pae-page' },
        h('div', { className: 'pae-split' },
          h(Card, { title: t('mem.title') },
            h(Group, { title: t('mem.grp.model') },
              h(Field, { label: t('mem.family') }, h(Select, { value: family, onChange: setFamily, options: families.map((f) => ({ value: f.name, label: f.name })) })),
              h(Field, { label: t('mem.model') }, h(Select, { value: model, onChange: setModel, options: models.map((m) => ({ value: m.name, label: m.name })) })),
              h(Field, { label: t('mem.repo') }, h(Select, { value: repo, onChange: setRepo, options: variants.map((v) => ({ value: v.label, label: v.label + (v.quant ? ' (' + v.quant + ')' : '') })) }))),
            h(Group, { title: t('mem.grp.device') },
              h(Field, { label: t('mem.device') }, h(Select, { value: form.device_type, onChange: onDeviceChange, options: ['A2', 'A3', '950PR', '950DT'].map((x) => ({ value: x, label: x })), placeholder: '默认' })),
              h(Field, { label: t('mem.hbm') }, h(NumInput, { value: form.npu_hbm_gb, onChange: (v) => setF('npu_hbm_gb', v) }))),
            h(Group, { title: t('mem.grp.parallel') },
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.tp') }, h(NumInput, { value: form.tp, onChange: (v) => setF('tp', v) })),
                h(Field, { label: t('mem.ep') }, h(NumInput, { value: form.ep, onChange: (v) => setF('ep', v) })),
                h(Field, { label: t('mem.dp') }, h(NumInput, { value: form.dp, onChange: (v) => setF('dp', v) })))),
            h(Group, { title: t('mem.grp.serving') },
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.maxlen') }, h(NumInput, { value: form.max_model_len, onChange: (v) => setF('max_model_len', v) })),
                h(Field, { label: t('mem.mns') }, h(NumInput, { value: form.max_num_seqs, onChange: (v) => setF('max_num_seqs', v) }))),
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.mnbt') }, h(NumInput, { value: form.max_num_batched_tokens, onChange: (v) => setF('max_num_batched_tokens', v) })),
                h(Field, { label: t('mem.gpuutil') }, h(NumInput, { value: form.gpu_memory_utilization, onChange: (v) => setF('gpu_memory_utilization', v) }))),
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.specType') }, h(Select, { value: form.spec_type || 'none', onChange: (v) => setF('spec_type', v), options: [{ value: 'none', label: '不开 spec' }, { value: 'mtp', label: 'MTP' }] })),
                h(Field, { label: t('mem.spec') }, h(NumInput, { value: form.num_speculative_tokens, onChange: (v) => setF('num_speculative_tokens', v) })),
                h(Field, { label: t('mem.block') }, h(NumInput, { value: form.block_size, onChange: (v) => setF('block_size', v) }))),
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.kvDtype') }, h(Select, { value: form.kv_cache_dtype || 'auto', onChange: (v) => setF('kv_cache_dtype', v), options: ['auto', 'fp8', 'bf16'].map((x) => ({ value: x, label: x })) })),
                h(Field, { label: t('mem.dsaCp') }, h(Select, { value: form.enable_dsa_cp == null ? '' : (form.enable_dsa_cp ? 'on' : 'off'), onChange: (v) => setF('enable_dsa_cp', v === 'on'), options: [{ value: 'on', label: '开' }, { value: 'off', label: '关' }] })),
                h(Field, { label: t('mem.async') }, h(Select, { value: form.async_scheduling == null ? '0' : form.async_scheduling, onChange: (v) => setF('async_scheduling', v), options: [{ value: '0', label: '默认' }, { value: '1', label: '强制开' }, { value: '2', label: '强制关' }] })))),
            h(Group, { title: t('mem.grp.load') },
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.inlen') }, h(NumInput, { value: form.input_len, onChange: (v) => setF('input_len', v) })),
                h(Field, { label: t('mem.outlen') }, h(NumInput, { value: form.output_len, onChange: (v) => setF('output_len', v) }))),
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.chatMode') }, h(Select, { value: form.chat_mode || 'chat', onChange: (v) => setF('chat_mode', v), options: [{ value: 'chat', label: 'chat' }, { value: 'none', label: '非 chat' }] })),
                h(Field, { label: t('mem.thinking') }, h(Select, { value: form.thinking_mode || 'on', onChange: (v) => setF('thinking_mode', v), options: [{ value: 'on', label: '开' }, { value: 'off', label: '关' }] })))),
            h(Group, { title: t('mem.grp.runtime') },
              h(Field, { label: t('mem.kvMemGb') }, h(NumInput, { value: form.kv_cache_memory_gb, onChange: (v) => setF('kv_cache_memory_gb', v), placeholder: '留空 = 按预算链推导' })),
              h('div', { className: 'pae-row' },
                h(Field, { label: t('mem.aclgraph') }, h(NumInput, { value: form.aclgraph_count, onChange: (v) => setF('aclgraph_count', v) })),
                h(Field, { label: t('mem.cann') }, h(NumInput, { value: form.cann_gb, onChange: (v) => setF('cann_gb', v) })))),
            h(Btn, { primary: true, onClick: submit, disabled: !model || result.loading }, result.loading ? h(Spin) : t('common.run'))),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 } },
            result.error ? h(Err, { message: result.error, onRetry: submit, retryLabel: t('common.retry') })
              : result.data && result.data.error ? h('div', { className: 'pae-note error' }, fmt(t('common.error'), { message: result.data.error + (result.data.phase ? ' [' + result.data.phase + ']' : '') }))
                : result.loading ? h('div', { className: 'pae-empty' }, h(Spin))
                  : result.data ? h(React.Fragment, null,
                    result.data.weight_warning ? h('div', { className: 'pae-note warn' }, t('mem.weightWarn') + ' ' + result.data.weight_warning) : null,

                    // ① Hero：Estimated KV Cache Memory
                    h('div', { className: 'pae-hero' },
                      h('div', { className: 'pae-heroLabel' }, 'Estimated KV Cache Memory'),
                      h('div', null,
                        h('span', { className: 'pae-heroValue' }, gbNum(kvMem, 2)),
                        h('span', { className: 'pae-heroUnit' }, 'GiB'))),

                    // ② Active Model：仓库 + 模型结构参数
                    h('div', { className: 'pae-active' },
                      h('div', { className: 'pae-activeHead' }, 'ACTIVE MODEL'),
                      h('div', { className: 'pae-activeName' }, repo || (assumptions && assumptions.model) || '—'),
                      meta ? h('div', { className: 'pae-metaGrid' },
                        h('div', { className: 'pae-meta' }, h('span', null, 'Hidden size'), h('b', null, fmtInt(meta.hidden_size))),
                        h('div', { className: 'pae-meta' }, h('span', null, '层数'), h('b', null, fmtInt(meta.num_hidden_layers))),
                        h('div', { className: 'pae-meta' }, h('span', null, '专家总数'), h('b', null, fmtInt(meta.experts))),
                        h('div', { className: 'pae-meta' }, h('span', null, 'MoE'), h('b', null, meta.is_moe ? '是' : '否')),
                        h('div', { className: 'pae-meta' }, h('span', null, 'TopK 专家'), h('b', null, fmtInt(meta.topk))),
                        h('div', { className: 'pae-meta' }, h('span', null, 'EP size'), h('b', null, fmtInt(meta.ep_size))),
                        h('div', { className: 'pae-meta' }, h('span', null, '本地专家数'), h('b', null, fmtInt(meta.local_experts)))) : null),

                    // ③ KPI tiles（4 列，与网页一致）
                    h('div', { className: 'pae-kpis4' },
                      kpi('#2563eb', 'KV Cache Size', fmtInt(pool.tokens)),
                      kpi('#2563eb', 'Per Token Size', fmtBytes(pool.kv_bytes_per_token)),
                      kpi('#10b981', 'Max Concurrency', fmtInt(conc.effective)),
                      kpi('#f59e0b', t('mem.legend.weight'), gbNum(weightGb, 3) + ' GiB', pctOf(weightGb, consumersTotal) + ' of total'),
                      kpi('#2563eb', 'KV Cache Memory', gbNum(kvMem, 3) + ' GiB', pctOf(kvMem, consumersTotal) + ' of total'),
                      kpi('#10b981', 'peak activation', gbNum(actGb, 3) + ' GiB', pctOf(actGb, consumersTotal) + ' of total'),
                      kpi('#eab308', 'HCCL buffer', gbNum(hcclGb, 3) + ' GiB', pctOf(hcclGb, consumersTotal) + ' of total'),
                      kpi('#ec4899', 'NPU graph memory', gbNum(graphGb, 3) + ' GiB', pctOf(graphGb, consumersTotal) + ' of total'),
                      kpi('#3b82f6', 'CANN + PTA + 算子', gbNum(cannGb, 2) + ' GiB', pctOf(cannGb, consumersTotal) + ' of total'),
                      kpi('#94a3b8', 'Device OS', gbNum(osGb, 2) + ' GiB', pctOf(osGb, consumersTotal) + ' of total'),
                      kpi('#2563eb', '可容纳最长token', fmtInt(pool.single_max_tokens))),

                    // ④ 显存构成（MEMORY MAP）
                    h(Card, {
                      title: h('div', null,
                        h('div', { style: { fontSize: 11, letterSpacing: '.08em', color: 'var(--pae-text-3)', fontWeight: 700 } }, 'MEMORY MAP'),
                        h('div', null, '显存构成')),
                      right: h('span', { className: 'pae-pill' }, gbNum(usedGb, 3) + ' GiB · ' + pctOf(usedGb, hbm)),
                    },
                      h(StackBar, { segments: memSegs, total: hbm || usedGb, heightPx: 26 }),
                      h('div', { style: { marginTop: 10 } }, h(Legend, { items: memSegs.map((s) => ({ label: s.label + ' ' + gbNum(s.value, 3) + ' GiB', color: s.color })) }))),

                    // ⑤ 权重分片（Main / Spec）
                    h(Card, {
                      title: h('div', null,
                        h('div', { style: { fontSize: 11, letterSpacing: '.08em', color: 'var(--pae-text-3)', fontWeight: 700 } }, 'WEIGHT SHARD'),
                        h('div', null, t('mem.weight'))),
                      right: h('span', { className: 'pae-pill' }, gbNum(totalPer / 1073741824, 3) + ' GiB'),
                    },
                      wm ? h(React.Fragment, null,
                        weightBlock('Main weight', wmMain, mainPer, mainFull, '无主干权重'),
                        weightBlock('Spec weight', wmSpec, specPer, specFull, '当前未启用 spec（spec tokens = 0）或权重中不含 draft 张量'),
                        h('div', { style: { marginTop: 8, fontSize: 12, color: 'var(--pae-text-2)' } },
                          '合计 每卡 ' + gbNum(totalPer / 1073741824, 3) + ' GiB · 全模型 ' + gbNum(totalFull / 1073741824, 3) + ' GiB'))
                        : h('div', { className: 'pae-note' }, t('mem.weightFail'))),

                    // ⑥ 明细看板（网页 host_memory：KV Cache / peak activation / HCCL / NPU graph / CANN / Device OS 公式拆解）
                    result.data.memory_detail ? h(Card, {
                      title: h('div', null,
                        h('div', { style: { fontSize: 11, letterSpacing: '.08em', color: 'var(--pae-text-3)', fontWeight: 700 } }, 'HOST MEMORY'),
                        h('div', null, '显存明细')),
                      right: h('span', { className: 'pae-pill' }, gbNum(result.data.memory_detail.total, 3) + ' GiB'),
                    },
                      h(MemoryDetail, { detail: result.data.memory_detail, t })) : null,

                    // ⑦ KV Cache Memory 预估（环形 + 预算链公式）
                    h(Card, {
                      title: h('div', null,
                        h('div', { style: { fontSize: 11, letterSpacing: '.08em', color: 'var(--pae-text-3)', fontWeight: 700 } }, 'KV CACHE'),
                        h('div', null, 'KV Cache Memory 预估')),
                      right: h('span', { className: 'pae-pill' }, gbNum(kvMem, 3) + ' GiB · ' + pctOf(kvMem, consumersTotal)),
                    },
                      h(MultiDonut, { parts: donutParts, centerVal: hbm ? String(Math.round(hbm)) : '—', centerLabel: 'GiB · 每卡 HBM' }),
                      h('div', { className: 'pae-formula', style: { marginTop: 12 } },
                        h('div', { className: 'pae-formulaHead' }, 'KV Cache Memory'),
                        h('div', null, '= (hbm_memory(' + gbNum(hbm, 2) + ' GiB) − device_os_reserved(' + gbNum(osGb, 2) + ' GiB))'),
                        h('div', null, '　 × gpu_memory_utilization(' + gbNum(assumptions && assumptions.gpu_memory_utilization != null ? assumptions.gpu_memory_utilization : 0, 2) + ')'),
                        h('div', null, '　 − weight_per_npu(' + gbNum(weightGb, 2) + ' GiB)'),
                        h('div', null, '　 − peak_activation(' + gbNum(actGb, 2) + ' GiB)'),
                        h('div', null, '　 − non_torch(' + gbNum(ntGb, 2) + ' GiB)'),
                        h('div', { className: 'pae-formulaResult' }, '= ' + gbNum(kvMem, 3) + ' GiB'),
                        h('div', { style: { fontSize: 11, color: 'var(--pae-text-3)', marginTop: 6, lineHeight: 1.7 } },
                          '其中 non_torch(' + gbNum(ntGb, 2) + ' GiB) = hccl(' + gbNum(hcclGb, 2) + ' GiB) + cann(' + gbNum(cannGb, 2) + ' GiB)',
                          h('br'),
                          'NPU graph 是独立 HBM 消费者，不参与 KV 可用显存预算链。'))),

                    // ⑦ 最大并发预估（CONCURRENCY）
                    h(Card, {
                      title: h('div', null,
                        h('div', { style: { fontSize: 11, letterSpacing: '.08em', color: 'var(--pae-text-3)', fontWeight: 700 } }, 'CONCURRENCY'),
                        h('div', null, '最大并发预估')),
                    },
                      h('div', { className: 'pae-tableScroll', style: { maxHeight: 420 } },
                        h('table', { className: 'pae-table' },
                          h('thead', null, h('tr', null,
                            h('th', null, '参数'), h('th', null, '计算式'), h('th', { className: 'pae-num' }, '值'))),
                          h('tbody', null,
                            h('tr', null,
                              h('td', null, 'KV Cache block数'),
                              h('td', null, h('code', { style: { fontSize: 11 } }, kvBlockExpr)),
                              h('td', { className: 'pae-num' }, fmtInt(pool.num_blocks) + ' 块')),
                            h('tr', null,
                              h('td', null, '每请求decode占用块数(终态)'),
                              h('td', null, h('code', { style: { fontSize: 11 } }, endHeldExpr))
                              , h('td', { className: 'pae-num' }, fmtInt(blocks.end_held) + ' 块')),
                            h('tr', null,
                              h('td', null, '解码周期锯齿峰值(零抢占基准)'),
                              h('td', null, h('code', { style: { fontSize: 11 } }, 'held(L) 峰值 · 起始 ' + fmtInt(blocks.start_held) + ' / 终态 ' + fmtInt(blocks.end_held) + ' / 锯齿 +' + fmtInt(blocks.sawtooth_delta))),
                              h('td', { className: 'pae-num' }, fmtInt(blocks.peak_held) + ' 块')),
                            h('tr', null,
                              h('td', null, '每请求prefill占用块数'),
                              h('td', null, h('code', { style: { fontSize: 11 } }, admExpr)),
                              h('td', { className: 'pae-num' }, fmtInt(blocks.admission_required) + ' 块')),
                            h('tr', null,
                              h('td', null, 'KV Cache限制最大并发(锯齿安全)'),
                              h('td', null, h('code', { style: { fontSize: 11 } }, 'usable_blocks(' + fmtInt(pool.usable_blocks) + ') ÷ peak_held(' + fmtInt(blocks.peak_held) + ')')),
                              h('td', { className: 'pae-num' }, fmtInt(blocksFit) + ' 个')),
                            h('tr', null,
                              h('td', null, '实际最大并发(锯齿零抢占)'),
                              h('td', null, h('code', { style: { fontSize: 11 } }, capExpr)),
                              h('td', { className: 'pae-num' }, fmtInt(conc.effective) + ' 个'))))),
                      h('div', { className: 'pae-card', style: { marginTop: 12 } },
                        h('div', { className: 'pae-cardBody' },
                          h('div', { style: { fontSize: 12, color: 'var(--pae-text-2)' } }, '可容纳最长token'),
                          h('div', { style: { fontSize: 26, fontWeight: 700, marginTop: 2, fontVariantNumeric: 'tabular-nums' } }, fmtInt(pool.single_max_tokens)),
                          h('div', { style: { fontSize: 11, color: 'var(--pae-text-3)', marginTop: 4 } },
                            '单请求可用的最长上下文（受 max_model_len 与块池共同约束）')))))
                  : h(Empty, { text: t('common.empty') }))))
    }

    // ---------------------------------------------------------------------
    // Host PID 指标图（SVG 版，对齐原网页 charts.js pidMetrics 的 6 面板布局）
    // ---------------------------------------------------------------------
    function PidChartSvg({ labels, panels }) {
      const n = (labels || []).length
      const panels2 = panels || []
      const cssH = Math.max(180, 36 + panels2.length * 168)
      const w = 760
      const hh = cssH
      const titleH = 28
      const padL = 72
      const padR = 16
      const padT = 22
      const padB = 36
      const nPanel = Math.max(1, panels2.length)
      const slotH = (hh - titleH) / nPanel
      const innerW = Math.max(10, w - padL - padR)
      const fmtTick = (v) => {
        const x = Number(v) || 0
        if (Math.abs(x) >= 100) return String(Math.round(x))
        if (Math.abs(x - Math.round(x)) < 1e-6) return String(Math.round(x))
        return (Math.round(x * 10) / 10).toFixed(1)
      }
      const niceMax = (max) => {
        if (!(max > 0)) return 1
        const exp = Math.pow(10, Math.floor(Math.log10(max)))
        const m = max / exp
        const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10
        return nice * exp
      }
      const rows = panels2.map((panel, pi) => {
        const values = panel.values || []
        const top = titleH + slotH * pi
        const innerH = Math.max(10, slotH - padT - padB)
        const y0 = top + padT
        const max = niceMax(Math.max(1, ...values))
        const gap = n ? innerW / n : innerW
        const barW = Math.max(8, Math.min(28, gap * 0.55))
        const bars = values.map((v, i) => {
          const val = Number(v) || 0
          const bh = innerH * val / max
          const x = padL + gap * i + (gap - barW) / 2
          return { val, bh, x, yb: y0 + innerH - bh }
        })
        return { panel, top, innerH, y0, max, barW, bars }
      })
      return h('svg', { className: 'pae-chartSvg', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMid meet' },
        rows.map((r, pi) => h('g', { key: pi },
          h('text', { x: w / 2, y: r.top + 2, textAnchor: 'middle', fontSize: 12, fontWeight: 600, fill: 'var(--pae-text)' }, r.panel.title),
          h('line', { x1: padL, y1: r.y0, x2: padL, y2: r.y0 + r.innerH, stroke: 'var(--pae-border-strong)', strokeWidth: 1 }),
          h('line', { x1: padL, y1: r.y0 + r.innerH, x2: padL + innerW, y2: r.y0 + r.innerH, stroke: 'var(--pae-border-strong)', strokeWidth: 1 }),
          [0, 1, 2, 3, 4].map((t) => {
            const y = r.y0 + r.innerH - r.innerH * t / 4
            return h('g', { key: t },
              h('line', { x1: padL, y1: y, x2: padL + innerW, y2: y, stroke: 'var(--pae-border)', strokeWidth: 1, opacity: 0.5 }),
              h('text', { x: padL - 6, y: y, textAnchor: 'end', dominantBaseline: 'middle', fontSize: 10, fill: 'var(--pae-text-3)' }, fmtTick(r.max * t / 4)))
          }),
          h('text', { x: 12, y: r.y0 + r.innerH / 2, textAnchor: 'middle', transform: 'rotate(-90 12 ' + (r.y0 + r.innerH / 2) + ')', fontSize: 10, fill: 'var(--pae-text-3)' }, r.panel.ylabel),
          r.bars.map((b, i) => h('g', { key: i },
            b.bh > 0 ? h('rect', { x: b.x, y: b.yb, width: r.barW, height: Math.max(b.bh, 1), fill: 'var(--dsw-alias-brand-primary, #4c78f5)', rx: 1 }) : null,
            h('text', { x: b.x + r.barW / 2, y: b.yb - 2, textAnchor: 'middle', fontSize: 10, fill: 'var(--pae-text-2)' }, fmtTick(b.val)),
            h('text', { x: b.x + r.barW / 2, y: r.y0 + r.innerH + 14, textAnchor: 'middle', fontSize: 10, fill: 'var(--pae-text)' }, String((labels || [])[i] == null ? '' : (labels || [])[i]))))
        )))
    }

    // ---------------------------------------------------------------------
    // Tab: Host
    // ---------------------------------------------------------------------
    function HostTab({ t, state, onWorkbench }) {
      const active = state && state.group && state.group.groups.find((g) => g.id === state.group.activeId)
      const [file, setFile] = React.useState((active && active.sources && active.sources.hostFile) || '')
      const [topN, setTopN] = React.useState(50)
      const [listLimit, setListLimit] = React.useState('all')
      const [search, setSearch] = React.useState('')
      const [onlyVllm, setOnlyVllm] = React.useState(true)
      const [hiddenNoise, setHiddenNoise] = React.useState({})
      const [customExclude, setCustomExclude] = React.useState('')
      const [hiddenComms, setHiddenComms] = React.useState({})
      const [selected, setSelected] = React.useState(0)
      const [cpuFilter, setCpuFilter] = React.useState('all')
      const [sortKey, setSortKey] = React.useState('runningUs')
      const [visible, setVisible] = React.useState(() => {
        const v = {}
        ;['preemptUs', 'preemptCount', 'preemptPct', 'resourceUs', 'resourceCount', 'resourcePct', 'irqUs', 'irqCount', 'irqPct', 'runningUs', 'sleepingUs', 'runnableUs', 'switches', 'migrations'].forEach((id) => { v[id] = true })
        return v
      })
      const [showFields, setShowFields] = React.useState(false)
      const [showFilter, setShowFilter] = React.useState(false)
      const [showHelp, setShowHelp] = React.useState(false)
      const [chartPage, setChartPage] = React.useState(0)
      const [conclude, setConclude] = React.useState('')
      const [result, run] = useLoad()

      const FIELDS = [
        { id: 'preemptUs', cls: 'preempt', kind: 'dur', label: t('host.f.preemptUs'), help: t('host.fh.preemptUs') },
        { id: 'preemptCount', cls: 'preempt', kind: 'int', label: t('host.f.preemptCount'), help: t('host.fh.preemptCount') },
        { id: 'preemptPct', cls: 'preempt', kind: 'pct', label: t('host.f.preemptPct'), help: t('host.fh.preemptPct') },
        { id: 'resourceUs', cls: 'resource', kind: 'dur', label: t('host.f.resourceUs'), help: t('host.fh.resourceUs') },
        { id: 'resourceCount', cls: 'resource', kind: 'int', label: t('host.f.resourceCount'), help: t('host.fh.resourceCount') },
        { id: 'resourcePct', cls: 'resource', kind: 'pct', label: t('host.f.resourcePct'), help: t('host.fh.resourcePct') },
        { id: 'irqUs', cls: 'irq', kind: 'dur', label: t('host.f.irqUs'), help: t('host.fh.irqUs') },
        { id: 'irqCount', cls: 'irq', kind: 'int', label: t('host.f.irqCount'), help: t('host.fh.irqCount') },
        { id: 'irqPct', cls: 'irq', kind: 'pct', label: t('host.f.irqPct'), help: t('host.fh.irqPct') },
        { id: 'runningUs', cls: '', kind: 'dur', label: t('host.f.runningUs'), help: t('host.fh.runningUs') },
        { id: 'sleepingUs', cls: '', kind: 'dur', label: t('host.f.sleepingUs'), help: t('host.fh.sleepingUs') },
        { id: 'runnableUs', cls: '', kind: 'dur', label: t('host.f.runnableUs'), help: t('host.fh.runnableUs') },
        { id: 'switches', cls: '', kind: 'int', label: t('host.f.switches'), help: t('host.fh.switches') },
        { id: 'migrations', cls: '', kind: 'int', label: t('host.f.migrations'), help: t('host.fh.migrations') },
      ]
      const NOISE = [
        { id: 'kworker', label: 'kworker', re: /^kworker/i },
        { id: 'ksoftirqd', label: 'ksoftirqd', re: /^ksoftirqd/i },
        { id: 'migration', label: 'migration', re: /^migration(\/|$)/i },
        { id: 'irq', label: 'irq / sirq', re: /^(irq\/|sirq-|irq_)/i },
        { id: 'watchdog', label: 'watchdog', re: /^(nmi_)?watchdog(\/\d+|$)/i },
        { id: 'rcu', label: 'rcu', re: /^rcu_/i },
        { id: 'kmm', label: 'kswapd / kcompactd', re: /^(kswapd|kcompactd)/i },
        { id: 'jbd', label: 'jbd2 / ext4', re: /^(jbd2|ext4)/i },
      ]
      const CHART_PANELS = [
        { field: 'preemptCount', title: t('host.cp.preemptCount'), ylabel: t('host.cy.count'), ms: false },
        { field: 'preemptUs', title: t('host.cp.preemptUs'), ylabel: t('host.cy.ms'), ms: true },
        { field: 'resourceCount', title: t('host.cp.resourceCount'), ylabel: t('host.cy.count'), ms: false },
        { field: 'resourceUs', title: t('host.cp.resourceUs'), ylabel: t('host.cy.ms'), ms: true },
        { field: 'migrations', title: t('host.cp.migrations'), ylabel: t('host.cy.count'), ms: false },
        { field: 'irqUs', title: t('host.cp.irqUs'), ylabel: t('host.cy.ms'), ms: true },
      ]
      const VLLM_HELP = [
        ['含 vllm', 'vLLM 引擎、API、调度或 worker 线程，负责请求调度与推理主路径。'],
        ['ZMQbg', 'vLLM 进程之间用 ZeroMQ 传消息时的后台 IO 线程。'],
        ['python3', 'vLLM 所在 Python 进程的主线程，也可能是其它应用启动后的主线程。'],
        ['acl_thread', 'CANN ACL 运行时线程，向 NPU 下发任务并等待完成。分析瓶颈时优先看它。'],
        ['release_thread', 'ACL 运行时里释放已完成任务、流和事件的线程。分析瓶颈时优先看它。'],
        ['RT_RECYCLE', 'Runtime 回收线程，回收已经结束的 stream / task 资源。分析瓶颈时优先看它。'],
        ['dev 开头', '按设备编号的提交队列线程，如 dev0_sq_task～dev7_sq_task，把任务送进对应 NPU。它在设备上等待时的资源等待不作为性能瓶颈。'],
        ['含 hccl', 'HCCL 集合通信线程，做 AllReduce、AllGather 等多卡同步。'],
        ['含 hccp', 'HCCL 控制面通信线程，负责建链和通信控制，不是数据面搬运本身。'],
        ['含 hccn', 'NPU 互联（HCCS / RoCE）在主机侧的通信线程。'],
        ['含 npu', '与 NPU 设备交互的主机侧线程。'],
        ['CaffeTaskThread', 'CANN 图引擎执行 Host / AICPU 类任务的线程，名字来自早期图引擎。'],
        ['含 MONITOR', 'CANN 监控线程，例如 TS_MONITOR，观察设备任务调度是否正常。'],
        ['WatchdogMonitor', '进程和设备健康看门狗，超时或异常时上报。'],
        ['AtraceMonitor', 'Ascend trace 采集的监控线程，给性能打点用，平时不应占很多 CPU。'],
        ['含 Plog / PlogFlush', 'CANN plog 日志的写入和刷盘线程。'],
        ['adx_data_dump_t', 'ADX 算子数据导出线程。Linux 线程名最长 15 字，所以完整名被截成这样。'],
        ['TraceClientRecv', 'Profiling trace 客户端的接收线程，把采集数据收回主机。'],
        ['REPORT_RAS', '上报 RAS 硬件故障（可靠性、可用性、可服务性）的线程。'],
      ]
      const MIN_RUN_US = 10000
      const PAGE = 16
      const ZERO = { runningUs: 0, sleepingUs: 0, runnableUs: 0, preemptUs: 0, preemptCount: 0, preemptPct: 0, resourceUs: 0, resourceCount: 0, resourcePct: 0, irqUs: 0, irqCount: 0, irqPct: 0, switches: 0, migrations: 0 }

      // 本次提交的完整路径（供错误文案做字面替换，仅显示文件名）
      const lastSubmitRef = React.useRef('')
      const runAnalyze = (path) => {
        const fp = path || file
        if (!fp) return
        lastSubmitRef.current = fp
        // 来源由工作台统一管理，本模块只读分析，不再回写组关联。
        run(callAction('host.analyze', { filePath: fp, topN }))
      }
      const sanitizeHostErr = (msg, submittedPath) => {
        let s = String(msg || '')
        if (!s) return s
        const fp = String(submittedPath || '')
        // 只做字面替换：本次提交的完整路径（含空格）整体换成文件名，不宽泛匹配、不误伤其他文本
        if (fp && (fp.indexOf('\\') >= 0 || fp.indexOf('/') >= 0)) {
          const parts = fp.split(/[\\/]/)
          const base = parts[parts.length - 1]
          if (base) s = s.split(fp).join(base)
        }
        return s
      }
      const submit = () => runAnalyze(file)
      // 数据组已挂载 host_file 时进入本 Tab 自动重分析（网页「数据组挂载结果仍可打开」语义）。
      // 以数据组持久化结果为准恢复输入；空组/未挂载显示回工作台空态，不显示旧结果。
      const didAuto = React.useRef(false)
      React.useEffect(() => {
        if (didAuto.current) return
        didAuto.current = true
        callAction('group.list').then((s) => {
          const ag = s && s.activeId ? (s.groups || []).find((g) => g.id === s.activeId) : null
          const mounted = ag && ag.sources && ag.sources.hostFile
          if (mounted) { setFile(mounted); runAnalyze(mounted) }
        }).catch(() => {})
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [])

      const d = result.data
      const summary = (d && d.summary) || {}
      const allThreads = (d && d.threads) || []

      const isVllmComm = (comm) => {
        const s = String(comm || '')
        if (!s) return false
        if (/^dev/i.test(s)) return true
        return /vllm|zmqbg|hccl|hccn|npu|rt_recycle|monitor|plog|hccp/i.test(s) || /watchdogmonitor|atracemonitor|plogflush|python3|acl_thread|release_thread|caffetaskthread|adx_data_dump|traceclientrecv|report_ras/i.test(s)
      }
      const hasVllm = allThreads.some((x) => isVllmComm(x.comm))
      const vllmFocus = onlyVllm && hasVllm

      const threadVisible = (x) => {
        const comm = String((x && x.comm) || '')
        if (hiddenComms[comm]) return false
        if (vllmFocus && !isVllmComm(comm)) return false
        const q = search.trim().toLowerCase()
        if (q && comm.toLowerCase().indexOf(q) < 0) return false
        if (!isVllmComm(comm)) {
          for (let i = 0; i < NOISE.length; i++) {
            if (hiddenNoise[NOISE[i].id] && NOISE[i].re.test(comm)) return false
          }
        }
        const parts = String(customExclude || '').split(/[,，\s]+/).filter(Boolean)
        for (let i = 0; i < parts.length; i++) {
          if (comm.toLowerCase().indexOf(parts[i].toLowerCase()) >= 0) return false
        }
        return true
      }
      const listed = allThreads.map((x, i) => ({ x, i })).filter((r) => threadVisible(r.x))
      const shown = listLimit === 'all' ? listed : listed.slice(0, Math.max(1, Number(listLimit) || listed.length))
      const hiddenN = allThreads.length - listed.length
      const selIndex = (d && shown.length && !shown.some((r) => r.i === selected)) ? shown[0].i : selected
      const cur = (d && allThreads[selIndex]) || null

      React.useEffect(() => { setChartPage(0) }, [selIndex, cpuFilter])

      React.useEffect(() => {
        const onDocClick = (e) => {
          if (e.target && e.target.closest && e.target.closest('.pae-fieldWrap')) return
          setShowFilter(false)
          setShowFields(false)
        }
        document.addEventListener('click', onDocClick)
        return () => document.removeEventListener('click', onDocClick)
      }, [])

      const cpuList = (() => {
        const set = {}
        ;(cur && cur.pids ? cur.pids : []).forEach((p) => {
          ;(p.cpus || []).forEach((c) => { set[c] = 1 })
          Object.keys(p.byCpu || {}).forEach((c) => { set[c] = 1 })
        })
        return Object.keys(set).map(Number).filter((n) => isFinite(n)).sort((a, b) => a - b)
      })()
      const effCpu = (cpuFilter === 'all' || cpuList.indexOf(Number(cpuFilter)) >= 0) ? cpuFilter : 'all'

      const pidView = (p) => {
        if (!p) return Object.assign({ pid: 0, cpus: [] }, ZERO)
        if (effCpu === 'all') return p
        const b = (p.byCpu || {})[String(effCpu)]
        if (!b) return Object.assign({ pid: p.pid, tid: p.tid, comm: p.comm, cpus: p.cpus, preemptBy: p.preemptBy, irqBy: p.irqBy }, ZERO)
        return Object.assign({}, p, b)
      }
      const pidOnCpu = (p) => {
        if (effCpu === 'all') return true
        const b = (p && p.byCpu || {})[String(effCpu)]
        return !!(b && (Number(b.runningUs) || 0) > 0)
      }
      // 每 CPU 汇总已在引擎侧算好（host.js context full 的 byCpuTotals），客户端只取数呈现。
      const cpuTotalsOf = (x) => {
        if (effCpu === 'all') return x
        return (x && x.byCpuTotals || {})[String(effCpu)] || {}
      }
      const sortValue = (raw, key) => {
        if (key === 'pid') return Number(raw.pid) || 0
        if (key === 'comm') return String((raw && raw.comm) || pidView(raw).comm || '')
        const v = pidView(raw)
        return Number(v[key]) || 0
      }
      const sortedPids = (pids) => (pids || []).slice().sort((a, b) => {
        if (sortKey === 'comm') {
          const dd = String(sortValue(a, 'comm')).localeCompare(String(sortValue(b, 'comm')), 'en')
          if (dd) return dd
          return (Number(a.pid) || 0) - (Number(b.pid) || 0)
        }
        const dd = sortValue(b, sortKey) - sortValue(a, sortKey)
        if (dd) return dd
        return (Number(a.pid) || 0) - (Number(b.pid) || 0)
      })
      const isEligible = (p) => (Number(p && p.runningUs) || 0) >= MIN_RUN_US
      const pctHi = (nn, p) => {
        if (p && !isEligible(p)) return ''
        nn = Number(nn) || 0
        if (nn > 10) return ' hi-red'
        if (nn > 5) return ' hi-blue'
        return ''
      }
      const pctTitle = (nn, p) => {
        if (p && !isEligible(p)) return t('host.notEligible')
        nn = Number(nn) || 0
        if (nn > 10) return t('host.severe')
        if (nn > 5) return t('host.mild')
        return ''
      }
      const fmtField = (f, p) => {
        const v = p[f.id]
        if (f.kind === 'dur') return fmtDur(v)
        if (f.kind === 'pct') return fmtPct(v)
        return fmtInt(v)
      }
      const vfields = FIELDS.filter((f) => visible[f.id])
      const vcount = vfields.length
      const helpMark = (text) => h('span', { className: 'pae-q', title: text }, '?')
      const sortBtn = (id) => h('button', { className: cx('pae-sortBtn', sortKey === id && 'on'), onClick: () => { setSortKey(id); setChartPage(0) }, title: '按此字段从大到小排序' }, '↓')

      const toggleField = (id, on) => {
        setVisible((prev) => {
          const next = Object.assign({}, prev, { [id]: on })
          if (!FIELDS.some((f) => next[f.id])) { next.runningUs = true }
          return next
        })
      }

      const exportRows = () => {
        const KEYS = ['runningUs', 'sleepingUs', 'runnableUs', 'preemptUs', 'preemptCount', 'preemptPct', 'resourceUs', 'resourceCount', 'resourcePct', 'irqUs', 'irqCount', 'irqPct', 'switches', 'migrations']
        const encIrq = (list) => (list || []).slice(0, 8).map((x) => (String(x.name || 'irq').replace(/\|/g, ' ')) + ':' + (x.us || 0) + 'x' + (x.count || 0)).join(' | ')
        const encPreempt = (list) => (list || []).slice(0, 8).map((x) => (String(x.comm || '?').replace(/\|/g, ' ').replace(/@/g, ' ')) + '@' + (x.pid || 0) + ':' + (x.us || 0) + 'x' + (x.count || 0)).join(' | ')
        const rows = []
        allThreads.forEach((th) => {
          ;(th.pids || []).forEach((p) => {
            const base = { comm: th.comm, pid: p.pid, cpu: '' }
            KEYS.forEach((k) => { base[k] = p[k] })
            base.irqBy = encIrq(p.irqBy)
            base.preemptBy = encPreempt(p.preemptBy)
            rows.push(base)
            Object.entries(p.byCpu || {}).forEach(([cpu, b]) => {
              const extra = { comm: th.comm, pid: p.pid, cpu, irqBy: '', preemptBy: '' }
              KEYS.forEach((k) => { extra[k] = b[k] })
              rows.push(extra)
            })
          })
        })
        return rows
      }
      const exportCsv = () => {
        if (!d) return
        const COLS = ['comm', 'pid', 'cpu', 'runningUs', 'sleepingUs', 'runnableUs', 'preemptUs', 'preemptCount', 'preemptPct', 'resourceUs', 'resourceCount', 'resourcePct', 'irqUs', 'irqCount', 'irqPct', 'switches', 'migrations', 'irqBy', 'preemptBy']
        downloadCsv('host-analysis.csv', COLS, exportRows().map((r) => COLS.map((k) => r[k])))
      }
      const exportXlsx = () => {
        if (!d) return
        const COLS = ['comm', 'pid', 'cpu', 'runningUs', 'sleepingUs', 'runnableUs', 'preemptUs', 'preemptCount', 'preemptPct', 'resourceUs', 'resourceCount', 'resourcePct', 'irqUs', 'irqCount', 'irqPct', 'switches', 'migrations', 'irqBy', 'preemptBy']
        const irqRows = []
        allThreads.forEach((th) => {
          ;(th.pids || []).forEach((p) => {
            ;(p.irqBy || []).forEach((irq) => { irqRows.push({ comm: th.comm, pid: p.pid, irqName: irq.name || 'irq', irqUs: irq.us || 0, irqCount: irq.count || 0 }) })
          })
        })
        downloadXlsxSheets('host-analysis.xlsx', [
          { name: 'pids', header: COLS, rows: exportRows().map((r) => COLS.map((k) => r[k])) },
          { name: 'irqs', header: ['comm', 'pid', 'irqName', 'irqUs', 'irqCount'], rows: irqRows.map((r) => ['comm', 'pid', 'irqName', 'irqUs', 'irqCount'].map((k) => r[k])) },
        ])
      }

      // ---- 结论：规则扫描在引擎侧生成（engine/host.js conclusion，对齐原网页 scanBottlenecks），
      // 客户端只渲染；AI 助手不在 DSH 接入。----
      React.useEffect(() => { if (d) setConclude((d && d.conclusion) || '') }, [d])
      const rescan = () => setConclude((d && d.conclusion) || '')

      const listMeta = shown.length + ' / ' + allThreads.length + (hiddenN ? fmt(t('host.hiddenN'), { n: hiddenN }) : '') + (vllmFocus ? t('host.hiddenOther') : (onlyVllm && allThreads.length ? t('host.noVllmAll') : ''))

      const helpPanel = h('div', { className: 'pae-help' },
        h('div', { className: 'pae-helpHead' },
          h('b', null, t('host.helpTitle')),
          h(Btn, { ghost: true, onClick: () => setShowHelp(false) }, t('host.close'))),
        h('p', null, t('host.helpIntro')),
        h('dl', null, VLLM_HELP.map((row, i) => h('div', { key: i, style: { display: 'contents' } }, h('dt', null, row[0]), h('dd', null, row[1])))))

      const filterMenu = h('div', { className: 'pae-menu' },
        h('label', null, h('input', { type: 'checkbox', checked: onlyVllm, onChange: (e) => setOnlyVllm(e.target.checked) }), t('host.onlyVllm')),
        h('div', { className: 'pae-menuRow' },
          h(Btn, { ghost: true, onClick: () => { const all = {}; NOISE.forEach((n) => { all[n.id] = true }); setHiddenNoise(all) } }, t('host.hideNoise')),
          h(Btn, { ghost: true, onClick: () => { setHiddenNoise({}); setCustomExclude(''); setHiddenComms({}) } }, t('host.showAll'))),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
          h('span', { style: { color: 'var(--pae-text-2)' } }, t('host.customExclude')),
          h(TextInput, { value: customExclude, onChange: setCustomExclude, placeholder: '如 kworker,migration' })))

      const fieldsMenu = h('div', { className: 'pae-menu' },
        h('div', { className: 'pae-menuRow' },
          h(Btn, { ghost: true, onClick: () => setVisible((() => { const v = {}; FIELDS.forEach((f) => { v[f.id] = true }); return v })()) }, t('host.selectAll')),
          h(Btn, { ghost: true, onClick: () => setVisible((() => { const v = {}; FIELDS.forEach((f) => { v[f.id] = false }); v.runningUs = true; return v })()) }, t('host.clearAll'))),
        FIELDS.map((f) => h('label', { key: f.id },
          h('input', { type: 'checkbox', checked: !!visible[f.id], onChange: (e) => toggleField(f.id, e.target.checked) }), f.label)))

      const leftList = h('div', { className: 'pae-hostLeft' },
        h('div', { className: 'pae-listHead' },
          h('div', { className: 'pae-listTitle' }, vllmFocus ? t('host.vllmList') : t('host.listAll')),
          h('div', { className: 'pae-listMeta' }, listMeta)),
        h('div', { className: 'pae-listTools' },
          h(TextInput, { value: search, onChange: setSearch, placeholder: t('host.search') }),
          h('div', { className: 'pae-fieldWrap' },
            h(Btn, { ghost: true, onClick: () => { setShowFilter((x) => !x); setShowFields(false); setShowHelp(false) } }, t('host.filter')),
            showFilter ? filterMenu : null),
          h(Btn, { ghost: true, onClick: () => { setShowHelp((x) => !x); setShowFilter(false); setShowFields(false) } }, t('host.threadHelp'))),
        shown.length ? h('div', { className: 'pae-tItems' },
          shown.map(({ x, i }) => h('div', { key: i, className: cx('pae-tItem', selIndex === i && 'on'), onClick: () => { setSelected(i); setChartPage(0) }, title: x.comm },
            h('div', { className: 'pae-tName' }, x.comm),
            h('div', { className: 'pae-tMeta' }, '#' + (x.rank != null ? x.rank : (i + 1)) + ' · ' + fmtDur(x.runningUs) + ' · ' + fmt(t('host.threadN'), { n: x.pidCount })),
            h('button', { className: 'pae-tHide', title: t('host.tHide'), onClick: (e) => { e.stopPropagation(); setHiddenComms((p) => Object.assign({}, p, { [x.comm]: true })) } }, '×'))))
          : h('div', { className: 'pae-tItem' },
            h('div', { className: 'pae-tName' }, t('host.noMatch')),
            onlyVllm ? h('div', { className: 'pae-tMeta' }, t('host.cancelOnlyVllm')) : null))

      let rightDetail = null
      if (cur) {
        // 每 CPU 汇总来自引擎（cur.byCpuTotals 或线程级总量），客户端只呈现。
        const tot = cpuTotalsOf(cur)
        const cpuLab = effCpu === 'all' ? t('host.cpuAllLab') : fmt(t('host.cpuLab'), { n: effCpu })
        const threadSub = cpuLab + ' · ' + t('host.subRun') + fmtDur(tot.runningUs) + t('host.subSwitch') + fmtInt(tot.switches) + t('host.subMigrate') + fmtInt(tot.migrations)
        const pids = sortedPids((cur.pids || []).filter(pidOnCpu))
        const cpuHint = (raw) => (effCpu === 'all' ? ((raw.cpus && raw.cpus.length) ? fmt(t('host.pidCpuTitle'), { cpus: raw.cpus.join(',') }) : '') : fmt(t('host.pidCurCpu'), { cpu: effCpu }))
        const pages = Math.max(1, Math.ceil(pids.length / PAGE) || 1)
        const page = Math.min(chartPage, pages - 1)
        const slice = pids.slice(page * PAGE, (page + 1) * PAGE)
        const views = slice.map(pidView)
        const panels = CHART_PANELS.filter((cp) => visible[cp.field]).map((cp) => ({
          title: cp.title, ylabel: cp.ylabel,
          values: views.map((p) => (cp.ms ? usToMs(p[cp.field]) : (p[cp.field] || 0))),
        }))
        const warnings = (summary.warnings || []).length ? h('div', { className: 'pae-note warn', style: { marginBottom: 12 } }, '⚠ ' + summary.warnings.join('；')) : null
        const kvChip = (k, v) => h('span', { className: 'pae-kv' }, h('span', { className: 'k' }, k), h('span', { className: 'v' }, v))
        rightDetail = h('div', { className: 'pae-hostRight' },
          showHelp ? helpPanel : null,
          h('div', { className: 'pae-conclude' },
            h('div', { className: 'pae-concludeHead' },
              h('b', null, t('host.conclude')),
              h(Btn, { ghost: true, onClick: rescan, title: t('host.reanalyze') }, t('host.reanalyze'))),
            h('div', { className: 'pae-concludeBody' + (conclude ? '' : ' is-wait'), dangerouslySetInnerHTML: { __html: mdToHtml(conclude || t('host.noConclude')) } })),
          warnings,
          h('div', { className: 'pae-summar' },
            kvChip(t('host.summFormat'), d.format || '—'),
            kvChip(t('host.summDur'), fmtDur(summary.durationUs)),
            kvChip(t('host.summCpu'), String(summary.cpuCount || 0)),
            kvChip(t('host.summEvents'), fmtInt(summary.parsedEvents || summary.eventCount)),
            kvChip(t('host.summThreads'), String(summary.threadCount || 0))),
          h('div', { className: 'pae-jump' },
            h('span', { className: 'pae-jumpTitle' }, cur.comm + '（详细信息）'),
            h('div', { className: 'pae-fieldWrap' },
              h(Btn, { ghost: true, onClick: () => { setShowFields((x) => !x); setShowFilter(false); setShowHelp(false) } }, t('host.fields')),
              showFields ? fieldsMenu : null),
            h('span', { className: 'pae-fieldHint' }, fmt(t('host.fieldN'), { n: vcount, total: FIELDS.length })),
            h('span', { className: 'pae-jumpSub' }, threadSub),
            h('label', { className: 'pae-cpuPick' }, 'CPU', h(Select, { value: effCpu, onChange: (v) => { setCpuFilter(v); setChartPage(0) }, options: [{ value: 'all', label: t('host.cpuAll') }].concat(cpuList.map((c) => ({ value: String(c), label: fmt(t('host.cpuLab'), { n: c }) }))) }))),
          h('p', { className: 'pae-pctNote' }, tplNodes(t('host.pctNote'), {
            b1: h('b', null, t('host.pctB1')),
            b2: h('b', null, '5%'),
            b3: h('b', null, '10%'),
            b4: h('b', null, t('host.pctB4')),
            sw1: h('span', { className: 'pae-swatch blue' }, t('host.pctSw1')),
            sw2: h('span', { className: 'pae-swatch red' }, t('host.pctSw2')),
          })),
          h('div', { className: 'pae-pidWrap' },
            h('div', { className: 'pae-pidGrid', style: { '--pae-pid-cols': String(vcount) } },
              h('div', { className: 'pae-pidHead' },
                h('div', { className: 'pae-pidCell pid' }, h('span', null, t('host.pid')), helpMark(t('host.pidHelp')), sortBtn('pid')),
                h('div', { className: 'pae-pidCell comm' }, h('span', null, t('host.threadName')), helpMark(t('host.commHelp')), sortBtn('comm')),
                vfields.map((f) => h('div', { key: f.id, className: 'pae-pidCell ' + f.cls }, h('span', null, f.label), helpMark(f.help), sortBtn(f.id)))),
              pids.length ? pids.map((p) => h('div', { key: p.pid, className: 'pae-pidRow' },
                h('div', { key: 'pid', className: 'pae-pidCell pid', title: cpuHint(p) }, h('span', { className: 'pae-v' }, p.pid)),
                h('div', { key: 'comm', className: 'pae-pidCell comm', title: p.comm || cur.comm || '' }, h('span', { className: 'pae-v' }, p.comm || cur.comm || '')),
                vfields.map((f) => {
                  const pv = pidView(p)
                  const hi = f.kind === 'pct' ? pctHi(pv[f.id], pv) : ''
                  const tip = f.kind === 'pct' ? pctTitle(pv[f.id], pv) : ''
                  return h('div', { key: f.id, className: 'pae-pidCell ' + f.cls }, h('span', { className: 'pae-v' + hi, title: tip || undefined }, fmtField(f, pv)))
                })))
                : h('div', { className: 'pae-empty', style: { gridColumn: '1 / -1', padding: 20 } }, t('common.empty')))),
          h('div', { className: 'pae-chartBox' },
            h('div', { className: 'pae-chartHead' },
              h('span', { className: 'pae-chartTitle' }, fmt(t('host.chartPid'), { comm: cur.comm, page: page + 1, pages })),
              pages > 1 ? h('div', { className: 'pae-chartPager' },
                h(Btn, { ghost: true, onClick: () => setChartPage(Math.max(0, page - 1)), disabled: page <= 0 }, '‹'),
                h('span', null, fmt(t('host.pagerPage'), { page: page + 1, pages })),
                h(Btn, { ghost: true, onClick: () => setChartPage(Math.min(pages - 1, page + 1)), disabled: page >= pages - 1 }, '›')) : null),
            panels.length ? h(PidChartSvg, { labels: views.map((p) => p.pid), panels }) : h('div', { className: 'pae-empty', style: { padding: 20 } }, t('common.empty'))))
      }

      const emptyState = h('div', { className: 'pae-empty' },
        h('h3', { style: { fontSize: 14, margin: 0 } }, t('host.noSourceTitle')),
        h('div', { style: { fontSize: 12, color: 'var(--pae-text-3)' } }, t('host.noSourceHint')),
        h(Btn, { onClick: onWorkbench }, t('common.workbench')))

      return h('div', { className: cx('pae-page', d && 'pae-hostPage') },
        h('div', { className: 'pae-hostTop' },
          h('div', { className: 'pae-brand' }, h('span', { className: 'pae-brandMark' }), t('host.brand')),
          file ? h('span', { className: 'pae-srcChip' }, baseName(file)) : h('span', { className: 'pae-srcChip' }, t('wb.noSource')),
          h('div', { className: 'pae-topSpacer' }),
          h('label', { className: 'pae-hostLimit' }, t('host.list'), h(Select, { value: listLimit, onChange: setListLimit, options: [{ value: 'all', label: t('host.listAll') }, { value: '10', label: t('host.list10') }, { value: '20', label: t('host.list20') }, { value: '50', label: t('host.list50') }] })),
          d && !d.error ? h(Btn, { ghost: true, onClick: exportCsv, title: t('host.exportCsv') }, t('host.exportCsv')) : null,
          d && !d.error ? h(Btn, { ghost: true, onClick: exportXlsx, title: t('host.exportXlsx') }, t('host.exportXlsx')) : null,
          h(Btn, { ghost: true, onClick: onWorkbench, title: t('common.workbench') }, t('common.workbench')),
          h(Btn, { primary: true, onClick: submit, disabled: !file || result.loading, title: t('host.reanalyze') }, result.loading ? h(Spin) : t('host.reanalyze'))),
        result.error ? h(Err, { message: sanitizeHostErr(result.error, lastSubmitRef.current), onRetry: submit, retryLabel: t('common.retry') })
          : d && d.error ? h('div', { className: 'pae-note error' },
              h('div', null, fmt(t('common.error'), { message: sanitizeHostErr(d.error, lastSubmitRef.current) })),
              h('div', { className: 'pae-row', style: { marginTop: 8 } },
                h(Btn, { primary: true, onClick: submit, disabled: !file || result.loading }, result.loading ? h(Spin) : t('common.retry'))))
            : result.loading ? h('div', { className: 'pae-empty' }, h(Spin), ' ', t('common.loading'))
              : d ? h('div', { className: 'pae-hostSplit' }, leftList,
                  shown.length ? rightDetail : h('div', { className: 'pae-empty', style: { padding: 28 } },
                    t('host.noThreads'),
                    h('div', { style: { fontSize: 12, color: 'var(--pae-text-3)' } }, t('host.noThreadsSub'))))
                : emptyState)
    }

    // ---------------------------------------------------------------------
    // Tab: Scheduler
    // ---------------------------------------------------------------------
    function SchedulerTab({ t, state, onWorkbench }) {
      const active = state && state.group && state.group.groups.find((g) => g.id === state.group.activeId)
      // 来源只在工作台维护：进入时以数据组持久化的当前组来源为准自动加载（App state 可能早于落盘）
      const [srcState, setSrcState] = React.useState((active && active.sources) || {})
      React.useEffect(() => {
        if (!active) return
        let live = true
        callAction('group.list').then((s) => {
          if (!live) return
          const ag = s && s.activeId ? (s.groups || []).find((g) => g.id === s.activeId) : null
          if (ag && ag.id === active.id) setSrcState(ag.sources || {})
        }).catch(() => {})
        return () => { live = false }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [])
      const src = srcState || {}
      const plot = src.schedPlot || ''
      const log = src.schedLog || ''
      const stats = src.schedStats || ''
      const pd = src.pdMode === 'disagg'
      const logP = src.schedLogP || ''
      const logD = src.schedLogD || ''
      const [overrides, setOverrides] = React.useState({})
      const [result, run] = useLoad()
      const [savedBaseline, setSavedBaseline] = React.useState(null)
      const [showBaseline, setShowBaseline] = React.useState(true)
      const [showObs, setShowObs] = React.useState(true)
      // 并行策略（DP/TP/PP/EP）：显示/编辑用，只随参数传递，不参与仿真公式；null = 未覆盖（回日志基准/默认 1）
      const [parOver, setParOver] = React.useState({ p: null, d: null })

      const setO = (k, v) => setOverrides((p) => Object.assign({}, p, { [k]: v }))
      const resetO = (keys) => setOverrides((p) => { const n = Object.assign({}, p); (keys || []).forEach((k) => delete n[k]); return n })
      const resetAllO = () => setOverrides({})
      // 自动重仿真（对齐网页 scheduleSim 400ms 防抖）：挂载即跑一次（有分布图），
      // 此后任何参数覆盖变化自动重跑；数据源路径变化由「分析」按钮手动触发
      const parRef = React.useRef(null)
      const submitRef = React.useRef(null)
      submitRef.current = () => run(callAction('scheduler.simulate', { plotPath: plot, logPath: log, logPathP: pd ? logP : undefined, logPathD: pd ? logD : undefined, statsPath: stats, pdMode: pd ? 'disagg' : 'colocated', overrides, parallel: parRef.current || null }))
      const submit = () => submitRef.current()
      const didInit = React.useRef(false)
      React.useEffect(() => {
        if (!plot) return
        const timer = setTimeout(() => { didInit.current = true; submitRef.current() }, didInit.current ? 400 : 80)
        return () => clearTimeout(timer)
      }, [overrides, plot])

      const d = result.data
      const m = d && d.metrics
      const steps = (d && d.steps) || []
      const kvTotal = d && d.params && d.params.kvTotalBlocks
      const sg = (d && d.suggest) || {}
      const asm = (d && d.assumptions) || {}
      const obsD = (d && d.obs) || {}
      const srcOf = (d && d.source) || {}
      const baseline = srcOf.baseline
      const stO = srcOf.obs
      const ganttReq = (d && d.reqs) || []
      const curVal = (k) => (overrides[k] != null ? overrides[k] : (d && d.params ? d.params[k] : undefined))
      const calVal = (k, fb) => (overrides[k] != null ? overrides[k] : fb)
      const lb = baseline && !baseline.disagg ? baseline : null
      // 并行策略基准（engine 输出 source.parallel：P/D 分列、混部同源、无日志默认 1）
      const parBase = srcOf.parallel || null
      const parSides = (side) => {
        const b = parBase && parBase[side]
        const o = parOver[side]
        return {
          dp: (o && o.dp != null) ? o.dp : (b && b.dp != null ? b.dp : 1),
          tp: (o && o.tp != null) ? o.tp : (b && b.tp != null ? b.tp : 1),
          pp: (o && o.pp != null) ? o.pp : (b && b.pp != null ? b.pp : 1),
          ep: (o && o.ep != null) ? o.ep : (b && b.ep != null ? b.ep : 1),
        }
      }
      const hasParOverride = !!(parOver.p || parOver.d)
      const setPar = (side, key, v) => setParOver((prev) => {
        const n = Math.max(1, Math.round(Number(v) || 1))
        const next = Object.assign({}, prev)
        next[side] = Object.assign({}, prev[side] || {}, { [key]: n })
        return next
      })
      const parReset = () => setParOver({ p: null, d: null })
      parRef.current = { p: parSides('p'), d: pd ? parSides('d') : parSides('p') }
      const parBadge = (side, key) => {
        const fromLog = parBase && (side === 'p' ? parBase.pFromLog : parBase.dFromLog)
        const base = fromLog && parBase[side] && parBase[side][key] != null ? parBase[side][key] : null
        const cur = parSides(side)[key]
        if (base == null) return h('span', { className: 'pae-pbase' }, '基准 未导入')
        if (base === cur) return h('span', { className: 'pae-pbase' }, '基准 ' + base)
        return h('span', { className: 'pae-pbase diff' }, '基准 ' + base + ' · 当前 ' + cur)
      }
      const parGroup = (side, label) => h('div', { className: 'pae-parGroup' },
        h('div', { className: 'pae-parHead' }, label),
        h('div', { className: 'pae-parGrid' },
          ['dp', 'tp', 'pp', 'ep'].map((k) => h('div', { key: k, className: 'pae-parField' },
            h('div', { className: 'pae-parLabel' }, h('code', null, k.toUpperCase()), parBadge(side, k)),
            h(NumInput, { value: parSides(side)[k], onChange: (v) => setPar(side, k, v) })))))
      // 已运行页面：数据源区只读条固定在顶部，不遮住首屏并行与服务参数
      const testBase = (k) => {
        if (!stO) return null
        if (k === 'isl' && stO.isl && stO.isl.mean != null) return Math.max(16, Math.round(stO.isl.mean))
        if (k === 'osl' && stO.osl && stO.osl.mean != null) return Math.max(1, Math.round(stO.osl.mean))
        if (k === 'rate' && stO.requestRate != null && isFinite(stO.requestRate) && stO.requestRate >= 0) return stO.requestRate
        if (k === 'clientC' && stO.common && stO.common.maxConc != null && stO.common.maxConc > 0) return Math.round(stO.common.maxConc)
        if (k === 'reqNum' && stO.common && stO.common.n != null) return Math.round(stO.common.n)
        return null
      }
      const baseOf = (k, fallback) => {
        const tb = testBase(k)
        return (lb && lb[k] != null ? lb[k] : (sg[k] != null ? sg[k] : (tb != null ? tb : fallback)))
      }
      const baseTag = (k) => (lb && lb[k] != null ? '基准' : (sg[k] != null ? '建议' : (testBase(k) != null ? '实测' : '默认')))
      const f2 = (v) => (v == null || !isFinite(v) ? '—' : Number(v).toFixed(2))
      function PBadge({ k, fallback, fmt }) {
        const cur = curVal(k)
        const base = baseOf(k, fallback)
        const f = fmt || fmtInt
        if (base == null) return h('span', { className: 'pae-pbase' }, '—')
        const diff = cur != null && cur !== base
        return h('span', { className: cx('pae-pbase', diff && 'diff') }, baseTag(k) + ' ' + f(base) + (diff ? ' · 当前 ' + f(cur) : ''))
      }
      function SvcRow({ name, badge, hint, children }) {
        return h('div', { className: 'pae-schedRow' },
          h('div', { className: 'pae-schedRowHead' }, h('code', { className: 'pae-schedCode' }, name), badge),
          children,
          hint ? h('div', { className: 'pae-fieldHint' }, hint) : null)
      }
      const blMap = savedBaseline && savedBaseline.metrics ? { TTFT: savedBaseline.metrics.ttftMean, TPOT: savedBaseline.metrics.tpotMean, E2EL: savedBaseline.metrics.e2eMean } : null
      // 网页 bucketize 同口径：长时序按时间桶聚合（max 保峰值、free 取 min），
      // 渲染点数 ≈900 上限，避免巨数组展开/海量 polyline；桶尾补引擎终点保留时轴。
      const bucketizeSteps = (arr, maxN) => {
        if (!arr || arr.length <= maxN) return (arr || []).slice()
        const k = Math.ceil(arr.length / maxN), out = []
        for (let i = 0; i < arr.length; i += k) {
          const e = { t: arr[i].t, nPre: 0, nDec: 0, run: 0, wait: 0, inflight: 0, free: Infinity, preempt: 0 }
          for (let j = i; j < Math.min(i + k, arr.length); j++) {
            const s = arr[j]
            if ((s.nPre || 0) > e.nPre) e.nPre = s.nPre || 0
            if ((s.nDec || 0) > e.nDec) e.nDec = s.nDec || 0
            if ((s.run || 0) > e.run) e.run = s.run || 0
            if ((s.wait || 0) > e.wait) e.wait = s.wait || 0
            if ((s.inflight || 0) > e.inflight) e.inflight = s.inflight || 0
            if (s.free != null && s.free < e.free) e.free = s.free
            if (s.preempt) e.preempt = 1
          }
          if (!isFinite(e.free)) e.free = 0
          out.push(e)
        }
        const simEndV = (m && m.simDur != null) ? m.simDur : (out.length ? out[out.length - 1].t : 0)
        if (out.length && simEndV > out[out.length - 1].t) {
          out.push(Object.assign({}, out[out.length - 1], { t: simEndV }))
        }
        return out
      }
      const stepView = bucketizeSteps(steps, 900)
      // 时间轴系列（X=相对秒，对齐网页：在途/运行/等待 + 观测 + 基线）
      const concSeries = stepView.length ? [
        { label: 'inflight', color: '#4e79a7', width: 2, pts: stepView.map((s) => [s.t, s.inflight != null ? s.inflight : 0]) },
        { label: 'run', color: '#9dc3e6', pts: stepView.map((s) => [s.t, s.run]) },
        { label: 'wait', color: '#b8bdc4', pts: stepView.map((s) => [s.t, s.wait]) },
      ] : []
      const obsConcSeries = (showObs && d && d.obsConc && d.obsConc.length) ? [
        { label: 'obs', color: '#2e7d32', dash: true, alpha: 0.8, pts: d.obsConc },
      ] : []
      const blConc = savedBaseline && showBaseline && savedBaseline.steps ? [
        { label: '基线在途', color: '#4a4d52', dash: true, alpha: 0.8, pts: bucketizeSteps(savedBaseline.steps, 900).map((s) => [s.t, s.inflight != null ? s.inflight : 0]) },
      ] : []
      const kvSeries = kvTotal ? [{ label: 'kv used', color: '#7b5cb8', pts: stepView.map((s) => [s.t, 1 - (s.free || 0) / kvTotal]) }] : []
      const blKv = savedBaseline && showBaseline && savedBaseline.steps && savedBaseline.params ? [
        { label: '基线 kv', color: '#c4b5fd', dash: true, pts: bucketizeSteps(savedBaseline.steps, 900).map((s) => [s.t, 1 - (s.free || 0) / savedBaseline.params.kvTotalBlocks]) },
      ] : []
      const preemptMarks = stepView.filter((s) => s.preempt).map((s) => ({ t: s.t }))
      const tokSeries = stepView.length ? [
        { label: 'nPre', color: '#e15759', pts: stepView.map((s) => [s.t, s.nPre]) },
        { label: 'nDec', color: '#4e79a7', pts: stepView.map((s) => [s.t, s.nDec]) },
      ] : []
      const mnbtBudget = d && d.params ? d.params.mnbt : null
      const baseLabel = (b) => 'mnbt=' + (b && b.mnbt != null ? b.mnbt : '—') + ' · mns=' + (b && b.mns != null ? b.mns : '—') + ' · mml=' + (b && b.mml != null ? b.mml : '—')
      const fmtDelta = (cur, base) => {
        if (base == null || !isFinite(base) || base === 0 || cur == null || !isFinite(cur)) return '—'
        const pct = ((cur - base) / base) * 100
        return (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%'
      }
      const setBaseline = () => { if (d) setSavedBaseline({ metrics: d.metrics, steps: d.steps, ttfts: d.ttfts, tpots: d.tpots, params: d.params }) }
      const clearBaseline = () => setSavedBaseline(null)
      const applySuggest = () => {
        const n = {}
        if (sg.mnbt != null) n.mnbt = sg.mnbt
        if (asm.C0 != null) n.mns = asm.C0
        if (sg.mml != null) n.mml = sg.mml
        if (sg.kvTokens != null) n.kvTokens = sg.kvTokens
        setOverrides((p) => Object.assign({}, p, n))
      }
      const stTtft = stO && stO.ttft && stO.ttft.mean != null ? stO.ttft.mean * (stO.ttft.unit === 's' ? 1 : 0.001) : null
      const stTpotMs = stO && stO.tpot && stO.tpot.mean != null ? stO.tpot.mean * (stO.tpot.unit === 's' ? 1000 : 1) : null
      const stE2e = stO && stO.e2e && stO.e2e.mean != null ? stO.e2e.mean * (stO.e2e.unit === 's' ? 1 : 0.001) : null
      const stOutTput = stO ? (stO.common && stO.common.outTput != null ? stO.common.outTput : stO.throughput) : null
      // 实测总时长：优先引擎规范秒字段 durS（保留原始单位 ms/s），无单位时回退旧口径猜测
      const cCommon0 = (stO && stO.common) || {}
      const stDur = stO
        ? (cCommon0.durS != null && isFinite(cCommon0.durS) ? cCommon0.durS
          : (cCommon0.dur == null ? null
            : (cCommon0.durUnit === 'ms' ? cCommon0.dur / 1000
              : cCommon0.durUnit === 's' ? cCommon0.dur
                : (cCommon0.dur > 10000 ? cCommon0.dur / 1000 : cCommon0.dur))))
        : null
      // 观测输出吞吐：引擎按「输出 token ÷ 观测跨度」推导（只含输出，不把输入 ISL 加进来）
      const obsOutTput = (obsD.outTput != null && isFinite(obsD.outTput)) ? obsD.outTput : null
      // 卡片右上角「实测 ±%」徽章（对齐网页 renderCards.vsObs：红=增长 ▲ / 绿=降低 ▼）
      const vsObs = (simV, obsV) => {
        if (obsV == null || !isFinite(obsV) || obsV === 0 || !isFinite(simV)) return null
        const pct = (simV - obsV) / Math.abs(obsV) * 100
        if (Math.abs(pct) < 0.5) return h('span', { className: 'pae-cd flat' }, '≈ 实测')
        const up = simV > obsV
        return h('span', { className: 'pae-cd ' + (up ? 'up' : 'down') }, (up ? '▲' : '▼') + ' ' + Math.abs(pct).toFixed(0) + '% 实测')
      }
      const metricCards = m ? [
        { l: 'TTFT 均值', v: f2(m.ttftMean) + 's', s: (stTtft != null ? '实测 ' + f2(stTtft) + 's' : '观测 ' + f2(obsD.ttft && obsD.ttft.mean) + 's'), b: vsObs(m.ttftMean, stTtft), key: true },
        { l: 'TPOT 均值', v: Math.round(m.tpotMean * 1000) + 'ms', s: (stTpotMs != null ? '实测 ' + f2(stTpotMs) + 'ms' : '锚 ' + Math.round(asm.tpotMs || 0) + 'ms'), b: vsObs(m.tpotMean * 1000, stTpotMs), key: true },
        { l: 'E2EL 均值', v: f2(m.e2eMean) + 's', s: (stE2e != null ? '实测 ' + f2(stE2e) + 's' : '观测 ' + f2(obsD.e2e && obsD.e2e.mean) + 's'), b: vsObs(m.e2eMean, stE2e), key: true },
        { l: '输出吞吐', v: f2(m.throughput) + ' tok/s', s: (stOutTput != null ? '实测 ' + f2(stOutTput) + ' tok/s' : (obsOutTput != null ? '估算 ' + f2(obsOutTput) + ' tok/s' : '—')), b: vsObs(m.throughput, stOutTput), key: true },
        { l: '总时长', v: f2(m.simDur) + 's', s: (stDur != null ? '实测 ' + f2(stDur) + 's' : '观测 ' + f2(obsD.obsSpan) + 's'), b: vsObs(m.simDur, stDur) },
        { l: '完成', v: m.done + ' / ' + m.n, s: m.capped ? '截断 ' + m.capped : '' },
        { l: '抢占', v: m.preempts, s: '' },
        { l: '仿真耗时', v: m.wallMs + 'ms', s: '' },
      ] : []
      const obsRow = (name, obj) => h('tr', { key: name },
        h('td', null, name),
        ['mean', 'p25', 'p50', 'p75', 'p90', 'p99'].map((k, i) => h('td', { key: k, className: 'pae-num', style: i === 0 ? { fontWeight: 700, color: 'var(--pae-brand)' } : undefined }, f2(obj && obj[k]))))
      const STAT_DEF = { e2e: 'E2E', ttft: 'TTFT', tpot: 'TPOT', itl: 'ITL', decode: 'Decode', isl: '输入 Tokens', osl: '输出 Tokens', reqTput: '每请求输出吞吐' }
      const STAT_ORDER = ['e2e', 'ttft', 'tpot', 'itl', 'decode', 'isl', 'osl', 'reqTput']
      const STAT_COLS = [['mean', 'Average'], ['min', 'Min'], ['max', 'Max'], ['p50', 'Median'], ['p75', 'P75'], ['p90', 'P90'], ['p99', 'P99'], ['n', 'N']]
      const stRows = STAT_ORDER.filter((k) => stO && stO[k] && Object.keys(stO[k]).some((x) => x !== 'unit' && x !== 'label'))
      const stFmt = (x) => x == null ? '—' : (Math.abs(x) >= 10000 ? fmtInt(Math.round(x)) : String(+(+x).toFixed(2)))
      const stAnchors = []
      if (stO) {
        if (stO.isl && stO.isl.mean != null) stAnchors.push('ISL=' + fmtInt(Math.round(stO.isl.mean)))
        if (stO.osl && stO.osl.mean != null) stAnchors.push('OSL=' + fmtInt(Math.round(stO.osl.mean)))
        if (stO.tpot && stO.tpot.mean != null) stAnchors.push('TPOT=' + fmtInt(Math.round(stO.tpot.mean * (stO.tpot.unit === 's' ? 1000 : 1))) + 'ms')
        if (stO.requestRate != null) stAnchors.push('Rate=' + stO.requestRate + ' req/s')
      }
      const cCommon = (stO && stO.common) || {}
      const commonItems = []
      // Benchmark Duration：引擎已按原始单位给规范秒字段 durS（1000 ms→1.00 s、120 s→120.00 s、
      // 763364.5529 ms→763.36 s）；无单位才回退旧的大小猜测（兼容旧共享解析）。
      if (cCommon.dur != null) {
        const durTxt = stDur != null
          ? f2(stDur) + ' s'
          : (cCommon.dur >= 600 ? f2(cCommon.dur) + ' s' : f2(cCommon.dur) + ' ms')
        commonItems.push(['Benchmark Duration', durTxt])
      }
      const nTotal = cCommon.n != null ? cCommon.n : (stO && stO.n)
      if (nTotal != null) commonItems.push(['Total Requests', fmtInt(nTotal)])
      if (cCommon.nFailed != null || cCommon.nSuccess != null)
        commonItems.push(['Failed / Success', fmtInt(cCommon.nFailed || 0) + ' / ' + fmtInt(cCommon.nSuccess != null ? cCommon.nSuccess : nTotal)])
      if (cCommon.concAvg != null || cCommon.maxConc != null) commonItems.push(['Concurrency / Max', (cCommon.concAvg != null ? f2(cCommon.concAvg) : '—') + ' / ' + (cCommon.maxConc != null ? fmtInt(cCommon.maxConc) : '—')])
      if (cCommon.reqTput != null) commonItems.push(['Request Throughput', f2(cCommon.reqTput) + ' req/s'])
      if (cCommon.totIn != null) commonItems.push(['Total Input Tokens', fmtInt(cCommon.totIn)])
      if (cCommon.preTput != null) commonItems.push(['Prefill Token Throughput', fmtInt(cCommon.preTput) + ' tok/s'])
      if (cCommon.inTput != null) commonItems.push(['Input Token Throughput', fmtInt(cCommon.inTput) + ' tok/s'])
      if (cCommon.totOut != null) commonItems.push(['Total Generated Tokens', fmtInt(cCommon.totOut)])
      if (cCommon.outTput != null) commonItems.push(['Output Token Throughput', fmtInt(cCommon.outTput) + ' tok/s'])
      else if (stO && stO.throughput != null) commonItems.push(['Output Token Throughput', f2(stO.throughput) + ' tok/s'])
      if (cCommon.totTput != null) commonItems.push(['Total Token Throughput', fmtInt(cCommon.totTput) + ' tok/s'])

      const svcResetKeys = ['mnbt', 'mns', 'mml', 'kvTokens', 'blockSize', 'chunked', 'longTh', 'policy', 'srfTh', 'longMaxWaitMs', 'prefixCache', 'prefixHit', 'maxPP']
      const advResetKeys = ['kvTokens', 'blockSize', 'chunked', 'longTh', 'policy', 'srfTh', 'longMaxWaitMs', 'prefixCache', 'prefixHit', 'maxPP']
      const testResetKeys = ['mode', 'rate', 'clientC', 'reqNum', 'isl', 'osl']
      const wlResetKeys = ['islCv', 'tpot', 'fixedRatio']
      const hasAnyOverride = Object.keys(overrides).length > 0
      const policy = curVal('policy') || 'fcfs'

      // 数据源由工作台统一管理：只读展示当前组来源文件名 + 回工作台入口（本模块不再有导入/改路径）
      const srcBar = h('div', { className: 'pae-srcBar' },
        h('span', { className: 'pae-srcBarLabel' }, t('wb.dataset')),
        h('span', { className: 'pae-srcChip' }, active && active.name ? active.name : t('wb.none')),
        h('span', { className: 'pae-srcBarLabel' }, t('sched.plot')),
        h('span', { className: 'pae-srcChip' }, plot ? baseName(plot) : t('wb.noSource')),
        h('span', { className: 'pae-srcBarLabel' }, t('sched.log')),
        h('span', { className: 'pae-srcChip' }, pd
          ? (logP ? baseName(logP) : t('wb.noSource')) + ' / ' + (logD ? baseName(logD) : t('wb.noSource'))
          : (log ? baseName(log) : t('wb.noSource'))),
        h('span', { className: 'pae-srcBarLabel' }, t('sched.stats')),
        h('span', { className: 'pae-srcChip' }, stats ? baseName(stats) : t('wb.noSource')),
        h('div', { className: 'pae-topSpacer' }),
        plot ? h(Btn, { ghost: true, onClick: submit, disabled: result.loading, title: t('common.run') }, result.loading ? h(Spin) : t('common.run')) : null,
        h(Btn, { ghost: true, onClick: onWorkbench, title: t('common.workbench') }, t('common.workbench')))

      const left = h('div', { className: 'pae-schedLeft' },
        h(Card, { title: t('sched.parTitle') + ' · ' + (pd ? t('sched.parDisagg') : t('sched.parColocated')), right: h(Btn, { ghost: true, onClick: parReset, disabled: !hasParOverride }, t('common.reset')) },
          parGroup('p', pd ? t('sched.parP') : t('sched.parTitle')),
          pd ? parGroup('d', t('sched.parD')) : null),
        h(Card, { title: t('sched.svc'), right: h(Btn, { ghost: true, onClick: () => { resetO(svcResetKeys); parReset() }, disabled: !hasAnyOverride && !hasParOverride }, t('common.reset')) },
          h(SvcRow, { name: 'max-num-batched-tokens', badge: h(PBadge, { k: 'mnbt', fallback: sg.mnbt }), hint: '每步 token 预算（prefill + decode 共享）' },
            h(Slider, { value: curVal('mnbt'), min: 1024, max: 65536, step: 256, onChange: (v) => setO('mnbt', v) })),
          h(SvcRow, { name: 'max-num-seqs', badge: h(PBadge, { k: 'mns', fallback: asm.C0 }), hint: 'RUNNING 队列上限 · 压低 → TTFT 恶化 / TPOT 改善' },
            h(Slider, { value: curVal('mns'), min: 8, max: 2048, step: 8, onChange: (v) => setO('mns', v) })),
          h(SvcRow, { name: 'max-model-len', badge: h(PBadge, { k: 'mml', fallback: sg.mml }), hint: 'ISL + OSL 上限 · 超出部分被截断' },
            h(Slider, { value: curVal('mml'), min: 1024, max: 16384, step: 256, onChange: (v) => setO('mml', v) }))),
        h(Card, { title: t('sched.adv'), right: h(Btn, { ghost: true, onClick: () => resetO(advResetKeys), disabled: !advResetKeys.some((k) => overrides[k] != null) }, t('common.reset')) },
          h(SvcRow, { name: 'kv-cache (tokens)', badge: h(PBadge, { k: 'kvTokens', fallback: sg.kvTokens }), hint: 'KV cache 容量 · 不足时触发抢占重算' },
            h(NumInput, { value: curVal('kvTokens'), onChange: (v) => setO('kvTokens', v) })),
          h(SvcRow, { name: 'block-size', badge: h(PBadge, { k: 'blockSize', fallback: 16 }), hint: 'KV 块粒度（vllm 默认 16 · 昇腾常见 128）' },
            h(NumInput, { value: curVal('blockSize'), onChange: (v) => setO('blockSize', v) })),
          h('label', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, margin: '4px 0 10px' } },
            h('input', { type: 'checkbox', checked: curVal('chunked') !== false, onChange: (e) => setO('chunked', e.target.checked) }), 'chunked prefill'),
          h(SvcRow, { name: 'long-prefill-token-threshold', hint: '0 = 不限制 · 单请求单步最多喂入的 token 数' },
            h(NumInput, { value: curVal('longTh'), onChange: (v) => setO('longTh', v) })),
          h(SvcRow, { name: 'policy' },
            h(Select, { value: policy, onChange: (v) => setO('policy', v), options: [{ value: 'fcfs', label: 'FCFS（vLLM 默认）' }, { value: 'srf', label: '短请求优先 SRF' }] })),
          policy === 'srf' ? h(SvcRow, { name: '短请求 ISL 阈值', hint: 'ISL ≤ 阈值视为短请求优先调度' },
            h(NumInput, { value: curVal('srfTh'), onChange: (v) => setO('srfTh', v) })) : null,
          h(SvcRow, { name: '长请求最大等待 (ms)', hint: '0 = 不限 · 超时后长请求可插队（防饿死）' },
            h(NumInput, { value: curVal('longMaxWaitMs'), onChange: (v) => setO('longMaxWaitMs', v) })),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 2px', fontSize: 12 } },
            h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
              h('input', { type: 'checkbox', checked: curVal('prefixCache') !== false, onChange: (e) => setO('prefixCache', e.target.checked) }), '前缀缓存'),
            h(NumInput, { value: curVal('prefixHit'), onChange: (v) => setO('prefixHit', v) })),
          h('div', { className: 'pae-fieldHint', style: { marginBottom: 8 } }, '命中比例（仅作用于抢占恢复的重算起点）'),
          h(SvcRow, { name: 'max-num-partial-prefills（昇腾固定 1）' },
            h(NumInput, { value: 1, onChange: () => {} }))),
        h(Card, { title: t('sched.test'), right: h(Btn, { ghost: true, onClick: () => resetO(testResetKeys), disabled: !testResetKeys.some((k) => overrides[k] != null) }, t('common.reset')) },
          h(SvcRow, { name: 'ISL · 输入序列长度', badge: h(PBadge, { k: 'isl', fallback: asm.isl, fmt: fmtInt }), hint: '平均输入 token 数 · 修改后重新标定' },
            h(NumInput, { value: curVal('isl'), onChange: (v) => setO('isl', v) })),
          h(SvcRow, { name: 'OSL · 输出序列长度', badge: h(PBadge, { k: 'osl', fallback: null, fmt: fmtInt }), hint: '空 = 自动（按观测 Decode ÷ TPOT 逐请求推导）· 设定后输出等长' },
            h(NumInput, { value: curVal('osl'), onChange: (v) => setO('osl', v), placeholder: '自动' })),
          h(SvcRow, { name: 'Request Rate (req/s)', badge: h(PBadge, { k: 'rate', fallback: asm.lam, fmt: (v) => Number(v).toFixed(2) }), hint: '到达速率 · 编辑自动切换「速率驱动」到达' },
            h(Slider, { value: curVal('rate') != null ? Math.round(curVal('rate') * 100) / 100 : undefined, min: 0.1, max: Math.max(10, Math.ceil((asm.lam || 1) * 4 * 10) / 10), step: 0.1, onChange: (v) => { setO('rate', v); setO('mode', 'rate') } })),
          h(SvcRow, { name: 'Max Concurrency', badge: h(PBadge, { k: 'clientC', fallback: asm.C0 }), hint: '压测客户端最大并发（aisbench -c）· 闭环模式生效' },
            h(NumInput, { value: curVal('clientC'), onChange: (v) => { setO('clientC', v); setO('mode', 'closed') } })),
          h(SvcRow, { name: 'Request Num', badge: h(PBadge, { k: 'reqNum', fallback: null, fmt: fmtInt }), hint: '空 = 数据集全部 · 填 N 截断数据集前 N 个请求' },
            h(NumInput, { value: curVal('reqNum'), onChange: (v) => setO('reqNum', v), placeholder: '全部' })),
          h(SvcRow, { name: 'Arrival Mode', hint: 'closed = 闭环静态并发（默认）· open = 回放观测到达 · rate = 速率驱动' },
            h(Select, { value: curVal('mode') || 'closed', onChange: (v) => setO('mode', v), options: [{ value: 'closed', label: 'closed · 闭环静态并发（默认）' }, { value: 'open', label: 'open · 回放观测到达时刻' }, { value: 'rate', label: 'rate · 速率驱动（按 Request Rate）' }] }))),
        h(Card, { title: t('sched.wl'), right: h(Btn, { ghost: true, onClick: () => resetO(wlResetKeys), disabled: !wlResetKeys.some((k) => overrides[k] != null) }, t('common.reset')) },
          h(SvcRow, { name: 'ISL 变异系数', hint: '长短请求混合程度（0 = 全部等长）· 修改后重新标定' },
            h(NumInput, { value: calVal('islCv', asm.islCv != null ? asm.islCv : 0.2), onChange: (v) => setO('islCv', v) })),
          h(SvcRow, { name: t('sched.autoTpot'), hint: '步时模型自由度 · 空 = 自动（TTFT P50 × 0.5 / 排队数据集 OSL≈256）' },
            h('div', { className: 'pae-row' },
              h(NumInput, { value: overrides.tpot != null ? Math.round(overrides.tpot * 1000) : (asm.tpotMs != null ? Math.round(asm.tpotMs) : undefined), onChange: (v) => (v == null ? resetO(['tpot']) : setO('tpot', v / 1000)), placeholder: '自动' }),
              h(Btn, { ghost: true, onClick: () => resetO(['tpot']) }, t('sched.auto')))),
          h(SvcRow, { name: '步时固定开销占比', hint: '每步通信/调度开销占步时比例（0.05–0.95）' },
            h(NumInput, { value: calVal('fixedRatio', asm.fixedRatio != null ? asm.fixedRatio : 0.5), onChange: (v) => setO('fixedRatio', v) })),
          h('div', { className: 'pae-row', style: { marginTop: 4 } },
            h(Btn, { onClick: () => resetO(['isl', 'osl', 'islCv', 'tpot', 'fixedRatio']) }, t('sched.recal')),
            h(Btn, { primary: true, onClick: applySuggest, disabled: !d }, t('sched.suggest')))),
        h(Card, { title: t('sched.base'), right: h('div', { className: 'pae-row', style: { alignItems: 'center' } },
          h(Btn, { ghost: true, onClick: setBaseline, disabled: !m, title: t('sched.setBaseline') }, t('sched.setBaseline')),
          savedBaseline ? h(Btn, { ghost: true, onClick: () => setShowBaseline((x) => !x), title: t('sched.overlay') }, showBaseline ? '✓' : '') : null,
          savedBaseline ? h(Btn, { ghost: true, onClick: clearBaseline }, t('sched.clearBaseline')) : null) },
          d && d.params ? h('div', { className: 'pae-fieldHint' }, '当前: ' + baseLabel(d.params)) : null,
          savedBaseline && showBaseline && blMap ? h('div', { className: 'pae-note', style: { marginTop: 6 } },
            t('sched.delta') + ': TTFT ' + fmtDelta(m && m.ttftMean, blMap.TTFT) + ' / TPOT ' + fmtDelta(m && m.tpotMean, blMap.TPOT) + ' / E2EL ' + fmtDelta(m && m.e2eMean, blMap.E2EL)) : null,
          h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, marginTop: 8 } },
            h('input', { type: 'checkbox', checked: showObs, onChange: (e) => setShowObs(e.target.checked) }), '叠加观测数据（Gantt 首字包络 + 并发曲线 + TTFT 分布）'),
          h('div', { className: 'pae-row', style: { marginTop: 8 } },
            h(Btn, { onClick: () => { resetAllO(); clearBaseline() }, disabled: !hasAnyOverride && !savedBaseline }, '↺ 恢复初始状态'))))

      const right = h('div', { className: 'pae-schedRight' },
        !plot ? h('div', { className: 'pae-schedHint' },
          h('h3', null, t('sched.emptyTitle')),
          h('p', null, t('sched.emptySub')))
          : result.error ? h(Err, { message: result.error, onRetry: submit, retryLabel: t('common.retry') })
            : d && d.error ? h('div', { className: 'pae-note error' }, fmt(t('common.error'), { message: d.error }))
              : d ? h(React.Fragment, null,
                  h('div', { className: 'pae-note' },
                    fmtInt(obsD.nReqs) + ' 请求 · 跨度 ' + f2(obsD.obsSpan) + 's · 观测 TTFT P50/P90/P99 = ' + f2(obsD.ttft && obsD.ttft.p50) + ' / ' + f2(obsD.ttft && obsD.ttft.p90) + ' / ' + f2(obsD.ttft && obsD.ttft.p99) + 's · 峰值并发 C0=' + fmtInt(obsD.C0) + ' · ' + (obsD.isClosed ? '闭环压测' : '开环')),
                  (d.scope && d.scope.notes) ? h('div', { className: 'pae-note', style: { fontSize: 11, lineHeight: 1.7 } },
                    d.scope.notes.map((nn, ni) => h('div', { key: ni }, nn))) : null,
                  h('div', { className: 'pae-schedCards' },
                    metricCards.map((c) => h('div', { key: c.l, className: cx('pae-schedCard', c.key && 'key') },
                      h('div', { className: 'cl' }, h('span', { className: 'clt' }, c.l), c.b ? h('span', { className: 'clb' }, c.b) : null),
                      h('div', { className: 'cv' }, c.v),
                      h('div', { className: 'cs' }, c.s)))),
                  (baseline || stO || srcOf.speedCalib) ? h('div', { className: 'pae-note' },
                    baseline ? (baseline.disagg
                      ? h('span', null, 'P 节点: ' + baseLabel(baseline.p) + '　D 节点: ' + baseLabel(baseline.d))
                      : h('span', null, t('common.baseline') + ': ' + baseLabel(baseline))) : null,
                    baseline && stO ? h('span', null, '　') : null,
                    stO ? h('span', null, '实测锚定: TTFT mean ' + (stO.ttft && stO.ttft.mean != null ? stO.ttft.mean : '—') + (stO.ttft && stO.ttft.unit ? stO.ttft.unit : '') + ' · TPOT mean ' + (stO.tpot && stO.tpot.mean != null ? stO.tpot.mean : '—') + (stO.tpot && stO.tpot.unit ? stO.tpot.unit : '')) : null,
                    srcOf.speedCalib ? h('span', null, ' · 速度模型已校准') : null) : null,
                  h('div', { className: 'pae-schedPair' },
                    h(Card, { title: t('sched.obs') },
                      h('div', { className: 'pae-schedStats' },
                        h('div', { className: 'pae-schedStat' }, h('i', null, '请求总数'), h('b', null, fmtInt(obsD.nReqs))),
                        h('div', { className: 'pae-schedStat' }, h('i', null, '最大并发 C0'), h('b', null, fmtInt(obsD.C0) + ' · 均 ' + f2(obsD.Cbar))),
                        h('div', { className: 'pae-schedStat' }, h('i', null, t('sched.obsSpan')), h('b', null, f2(obsD.obsSpan) + 's')),
                        h('div', { className: 'pae-schedStat' }, h('i', null, '到达速率 λ'), h('b', null, f2(obsD.lam) + ' req/s')),
                        h('div', { className: 'pae-schedStat' }, h('i', null, t('sched.obsMode')), h('b', null, obsD.isClosed ? t('sched.obsClosed') : t('sched.obsOpen')))),
                      h('div', { className: 'pae-schedSec' }, '指标（实测）'),
                      h('div', { className: 'pae-tableScroll' },
                        h('table', { className: 'pae-table' },
                          h('thead', null, h('tr', null, h('th', null, '指标'), ['均值', 'P25', 'P50', 'P75', 'P90', 'P99'].map((x) => h('th', { key: x, className: 'pae-num' }, x)))),
                          h('tbody', null,
                            obsRow('TTFT 首字延迟 (s)', obsD.ttft),
                            obsRow('Decode 生成段 (s)·= E2EL − TTFT', obsD.dd),
                            obsRow('E2EL 单请求总耗时 (s)', obsD.e2e))))),
                    h(Card, { title: t('sched.statsPanel') },
                      stO ? h(React.Fragment, null,
                        stAnchors.length ? h('div', { className: 'pae-schedAnchor' }, '已按实测锚定：' + stAnchors.join(' · ')) : null,
                        stRows.length ? h(React.Fragment, null,
                          h('div', { className: 'pae-schedSec' }, 'Performance Parameters（每请求分布）'),
                          h('div', { className: 'pae-tableScroll' },
                            h('table', { className: 'pae-table' },
                              h('thead', null, h('tr', null, h('th', null), STAT_COLS.map((c) => h('th', { key: c[0], className: 'pae-num' }, c[1])))),
                              h('tbody', null, stRows.map((k) => {
                                const s = stO[k], unit = s.unit || (k === 'reqTput' ? 'token/s' : '')
                                return h('tr', { key: k },
                                  h('td', null, (s.label || STAT_DEF[k] || k) + (unit ? ' (' + unit + ')' : '')),
                                  STAT_COLS.map((c) => h('td', { key: c[0], className: 'pae-num', style: c[0] === 'mean' ? { fontWeight: 700, color: 'var(--pae-brand)' } : undefined }, s[c[0]] != null ? stFmt(s[c[0]]) : '—')))
                              }))))) : null,
                        commonItems.length ? h(React.Fragment, null,
                          h('div', { className: 'pae-schedSec' }, 'Common Metrics（总体）'),
                          h('div', { className: 'pae-schedStats' }, commonItems.map((x) => h('div', { key: x[0], className: 'pae-schedStat' }, h('i', null, x[0]), h('b', null, x[1]))))) : null)
                        : h('div', { className: 'pae-schedHint', style: { padding: '18px 12px' } }, '尚未在工作台挂载 aisbench 实测结果。导入后这里显示与 aisbench.log 打屏同构的 Performance Parameters 表与 Common Metrics。'))),
                  ganttReq.length ? h(Card, { title: '请求时间线 Gantt (' + ganttReq.length + (ganttReq.length > 220 ? ' · 聚合显示' : '') + ')', right: h(Legend, { items: [{ label: '等待', color: '#c8ccd4' }, { label: 'Prefill', color: '#e15759' }, { label: 'Decode', color: '#4e79a7' }, { label: '抢占', color: '#a02c2e' }].concat(showObs && d.obsTriple ? [{ label: '观测首字包络', color: '#2e7d32' }] : []) }) },
                    h(Gantt, { reqs: ganttReq, obs: d.obsTriple, showObs, heightPx: 220 }),
                    h('div', { style: { marginTop: 6, fontSize: 11, color: 'var(--pae-text-3)' } }, t('sched.ganttHint'))) : null,
                  h(Card, { title: t('sched.concurrent'), right: h(Legend, { items: [{ label: '在途·客户端', color: '#4e79a7' }, { label: '运行·服务端', color: '#9dc3e6' }, { label: '等待队列', color: '#b8bdc4' }].concat(obsConcSeries.length ? [{ label: '观测并发', color: '#2e7d32' }] : []).concat(blConc.length ? [{ label: '基线在途', color: '#4a4d52' }] : []) }) },
                    h(SchedTimeChart, { series: concSeries.concat(obsConcSeries, blConc), heightPx: 160 })),
                  h('div', { className: 'pae-schedCharts' },
                    h(Card, { title: t('sched.tokens'), right: h(Legend, { items: [{ label: 'Prefill tokens', color: '#e15759' }, { label: 'Decode tokens', color: '#4e79a7' }, { label: 'mnbt 预算', color: '#c2410c' }] }) },
                      h(SchedBars, { pre: tokSeries.length ? tokSeries[0].pts : [], dec: tokSeries.length > 1 ? tokSeries[1].pts : [], budget: mnbtBudget, heightPx: 140 })),
                    h(Card, { title: t('sched.kv'), right: h(Legend, { items: [{ label: 'KV 使用率', color: '#7b5cb8' }, { label: '抢占事件', color: '#a02c2e' }].concat(blKv.length ? [{ label: '基线 kv', color: '#c4b5fd' }] : []) }) },
                      h(SchedTimeChart, { series: kvSeries.concat(blKv), marks: preemptMarks, heightPx: 140, yFmt: (v) => Math.round(v * 100) + '%' }))),
                  h('div', { className: 'pae-schedCharts' },
                    h(Card, { title: t('sched.ttft'), right: showObs && d.obsTtfts ? h(Legend, { items: [{ label: '仿真', color: '#2563eb' }, { label: '观测', color: '#2e7d32' }] }) : null },
                      h(Histogram, { samples: d.ttfts, color: '#2563eb', bins: 36, log: true, overlay: showObs ? d.obsTtfts : null })),
                    h(Card, { title: t('sched.tpot') }, h(Histogram, { samples: d.tpots, color: '#8b5cf6', bins: 36 }))))
                  : result.loading ? h('div', { className: 'pae-empty' }, h(Spin)) : null)

      // 从其他已下滚的 Tab 进入时，自身内容从顶开始（只重置本模块所在的滚动容器）
      const rootRef = React.useRef(null)
      React.useLayoutEffect(() => {
        const el = rootRef.current
        if (!el) return
        let p = el.parentElement
        while (p && !(p.classList && p.classList.contains('pae-body'))) p = p.parentElement
        if (p) p.scrollTop = 0
      }, [])

      return h('div', { ref: rootRef, className: 'pae-schedPage' }, srcBar, h('div', { className: 'pae-schedSplit' }, left, right))
    }

    // ---------------------------------------------------------------------
    // Tab: Profiling
    // ---------------------------------------------------------------------
    const PROF_QUERIES = [
      { value: 'get_hot_ops', label: 'get_hot_ops' },
      { value: 'get_module_breakdown', label: 'get_module_breakdown' },
      { value: 'get_phase_timings', label: 'get_phase_timings' },
      { value: 'get_comm', label: 'get_comm' },
      { value: 'compare_cards', label: 'compare_cards' },
      { value: 'compare_card_chunks', label: 'compare_card_chunks' },
      { value: 'compare_chunks', label: 'compare_chunks' },
      { value: 'search_ops', label: 'search_ops' },
      { value: 'get_op_instances', label: 'get_op_instances' },
      { value: 'align_op', label: 'align_op' },
      { value: 'list_cards', label: 'list_cards' },
      { value: 'get_host_apis', label: 'get_host_apis (Host 接口)' },
      { value: 'search_host_apis', label: 'search_host_apis (Host 接口)' },
      { value: 'compare_host_apis', label: 'compare_host_apis (Host 接口)' },
    ]

    // ---------------------------------------------------------------------
    // Profiling 专属工具（数值口径对齐网页 workload-analysis）
    // ---------------------------------------------------------------------
    const PROF_CAT_COLORS = {
      SWA: '#2563eb', C4A: '#059669', C128A: '#db2777', Dense: '#65a30d', DSA: '#0891b2',
      SFA: '#4f46e5', LA: '#c026d3', FA: '#ca8a04', SA: '#c2410c', MoE: '#d97706',
      comm: '#7c3aed', cast: '#ea580c', argmax: '#e11d48', marker: '#64748b', other: '#64748b',
      moe: '#d97706', ffn: '#84cc16', util: '#0d9488', file: '#8b949e',
    }
    function profCatColor(cat) { return PROF_CAT_COLORS[cat] || PROF_CAT_COLORS.other }
    function profUs(v) {
      if (v == null || !isFinite(v)) return '-'
      const ax = Math.abs(v)
      if (ax >= 1e6) return (v / 1e6).toFixed(2) + ' s'
      if (ax >= 1000) return (v / 1000).toFixed(2) + ' ms'
      if (ax >= 1) return v.toFixed(1) + ' µs'
      return v.toFixed(3) + ' µs'
    }
    function profNum(v, digits) {
      if (v == null || !isFinite(v)) return '-'
      return Number(Number(v).toFixed(digits == null ? 2 : digits)).toLocaleString('en-US')
    }
    function profRatio(v) {
      if (v == null || !isFinite(v)) return '-'
      const n = Math.abs(v) > 2 ? v : v * 100
      return Math.min(100, Math.max(0, n)).toFixed(1) + '%'
    }
    function profRatioHue(key) { return key.indexOf('aiv_') === 0 ? 195 : key.indexOf('aic_') === 0 ? 10 : 300 }
    function profRatioNorm(v) { return v > 1 ? v / 100 : v }
    function profSelParams(sel) {
      const p = {}
      if (!sel) return p
      if (sel.rk != null) p.rk = sel.rk
      if (sel.kind) p.kind = sel.kind
      if (sel.passIdx != null) p.passIdx = sel.passIdx
      if (sel.w0 != null) p.w0 = sel.w0
      if (sel.w1 != null) p.w1 = sel.w1
      if (sel.layerJ != null) p.layerJ = sel.layerJ
      if (sel.st != null) p.st = sel.st
      if (sel.chunkK != null) p.chunkK = sel.chunkK
      if (sel.spec) p.spec = sel.spec
      if (sel.specStep != null) p.specStep = sel.specStep
      if (sel.t0 != null) p.t0 = sel.t0
      if (sel.t1 != null) p.t1 = sel.t1
      if (sel.phase) p.phase = 1
      return p
    }
    // 统计请求条件（选择 + 作用域 + 筛选 + 排序）→ 请求参数 / 结果标识：
    // 同一份条件只认最新响应；条件一变，旧结果立即失效（不可导出/展示），直至新条件返回
    function profStatsParams(cond) {
      const p = profSelParams(cond.sel)
      p.scope = cond.scope
      p.filter = cond.filter
      p.sort = cond.sort
      return p
    }
    function profStatsKey(p) {
      return [
        p.rk == null ? '' : p.rk, p.kind || '', p.passIdx == null ? '' : p.passIdx,
        p.w0 == null ? '' : p.w0, p.w1 == null ? '' : p.w1, p.layerJ == null ? '' : p.layerJ,
        p.st == null ? '' : p.st, p.chunkK == null ? '' : p.chunkK,
        p.spec || '', p.specStep == null ? '' : p.specStep,
        p.t0 == null ? '' : p.t0, p.t1 == null ? '' : p.t1, p.phase ? 1 : 0,
        p.scope || '', p.filter || '',
        (p.sort && p.sort.key) ? (p.sort.key + ':' + p.sort.dir) : '',
      ].join('\u0001')
    }
    function profSameSel(a, b) {
      if (!a || !b) return !a === !b
      // 与引擎 sameSelViz 同口径：忽略 chunkK/st/src（chunk 号与 stage 由 rk+passIdx 决定）
      return a.kind === b.kind && a.rk === b.rk && a.passIdx === b.passIdx
        && a.w0 === b.w0 && a.w1 === b.w1 && a.t0 === b.t0 && a.t1 === b.t1
        && a.spec === b.spec && a.specStep === b.specStep
        && !a.phase === !b.phase && a.layerJ === b.layerJ
    }
    function profTruncate(s, n) { s = s || ''; return s.length > n ? s.slice(0, n - 1) + '…' : s }
    // 架构网格行数（网页 ui.js archRowCount 同款：左列内容宽约 272px）
    function profArchGap(a, b) {
      if (!a || !b || a === b) return 0
      if ((a === 'C4A' && b === 'C128A') || (a === 'C128A' && b === 'C4A')) return 0
      return 3
    }
    function profArchSpan(cells, lo, hi) {
      const n = hi - lo
      if (n <= 0) return 0
      let w = n * 2 + (n - 1) * 3
      for (let i = lo + 1; i < hi; i++) w += profArchGap(cells[i - 1].ty, cells[i].ty)
      return w
    }
    function profArchRows(cells) {
      const n = cells.length
      if (!n) return 1
      const budget = 272
      if (profArchSpan(cells, 0, n) <= budget) return 1
      for (let rows = 2; rows <= 4; rows++) {
        const cols = Math.ceil(n / rows)
        let ok = true
        for (let r = 0; r < rows; r++) {
          const lo = r * cols
          if (lo >= n) break
          const hi = Math.min(n, lo + cols)
          if (profArchSpan(cells, lo, hi) > budget) { ok = false; break }
        }
        if (ok) return rows
      }
      return 4
    }
    function profArchTip(c, arch) {
      let tip = '层 ' + c.g
      const ty = c.ty
      if (ty === 'Dense') tip += ' · Dense 稠密层（整层单窗）'
      else if (ty === 'LA') tip += ' · LA 线性注意（GDN）'
      else if (ty === 'FA') tip += ' · FA 全注意（GQA）'
      else if (ty === 'SA') tip += ' · SA 稀疏注意（MoE 层，SparseAttention）'
      else if (ty === 'SFA' && arch.model === 'A5-Step') tip += ' · SFA 稀疏注意+MoE（sparse_attn_prefill + indexer）'
      else if (ty === 'DSA' && arch.model === 'A5-Step') tip += ' · DSA 全注意+FFN（FusedInferAttentionScore）'
      else if (ty === 'SFA') tip += ' · SFA 稀疏闪注（无 Indexer）'
      else if (ty === 'DSA' && arch.model === 'GLM5.2') tip += c.g <= 3 ? ' · DSA+FFN（LightningIndexer + SparseFlashAttention）' : ' · Indexer+SFA+MoE'
      else if (ty) tip += ' · ' + ty + ' 注意'
      else tip += ' · 注意(未知)'
      if (arch.perLayer && arch.perLayer[c.g]) tip += ' · 算子繁忙 ' + profUs(arch.perLayer[c.g])
      return tip + (c.tgt ? '（点击定位）' : '（本卡未覆盖：单卡 PP 分片）')
    }
    function profModColor(key) {
      if (key === 'MoE' || key === 'FFN') return PROF_CAT_COLORS.moe
      if (key === 'pre') return PROF_CAT_COLORS.cast
      if (key === 'post') return PROF_CAT_COLORS.argmax
      if (key === 'gap') return PROF_CAT_COLORS.other
      return PROF_CAT_COLORS[key] || PROF_CAT_COLORS.other
    }
    function profCopyText(text) {
      function legacy() {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        try { document.execCommand('copy') } catch (e) { /* 忽略 */ }
        ta.remove()
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(legacy, legacy)
      } else legacy()
    }
    function profExport(kind, data) {
      if (!data || !data.ok) return
      const head = ['Name', 'Input Shapes', 'Count', 'Duration(us)(总)', 'Duration(us)(平均)'].concat((data.cols || []).map((c) => c.label))
      const sep = kind === 'csv' ? ',' : '\t'
      const lines = [head.join(sep)]
      ;(data.groups || []).forEach((grp) => {
        const cells = [grp.name, grp.shapes, grp.count, grp.durTotal, (grp.avg && grp.avg.v != null) ? grp.avg.v : '']
        ;(data.cols || []).forEach((c) => {
          const cell = (grp.util && grp.util[c.key]) || {}
          cells.push(cell.v == null ? '' : cell.v)
        })
        lines.push(cells.join(sep))
      })
      const text = lines.join('\n')
      if (kind === 'tsv') { profCopyText(text); return }
      const name = kind === 'csv' ? 'pa-stats.csv' : 'pa-stats.json'
      const blob = kind === 'csv'
        ? new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' })
        : new Blob([JSON.stringify({ label: data.label, scope: data.scope, cols: head, groups: data.groups }, null, 1)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      document.body.appendChild(a)
      a.click()
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 800)
    }
    function ProfTreeNode({ node, sel, onSelect, path }) {
      const hasKids = !!(node.children && node.children.length)
      const isSel = !!node.sel && profSameSel(node.sel, sel)
      const [open, setOpen] = React.useState(!node.closed || isSel)
      React.useEffect(() => { setOpen(!node.closed || isSel) }, [node.closed, isSel])
      return h('div', { className: 'pae-tn' },
        h('div', {
            className: cx('pae-tRow', node.rowCls === 't1' && 'pae-t1', isSel && 'sel'),
            title: node.title || undefined,
            onClick: (ev) => {
              if (ev && ev.target && ev.target.classList && ev.target.classList.contains('pae-tAr')) { setOpen(!open); return }
              if (node.sel && !isSel) { onSelect && onSelect(node.sel); return }
              if (hasKids) setOpen(!open)
            },
          },
          h('span', { className: 'pae-tAr' }, hasKids ? (open ? '▾' : '▸') : ''),
          node.bw ? h('span', { className: 'pae-tBw', style: { background: node.bw2 ? 'linear-gradient(90deg,' + node.bw + ' 50%,' + node.bw2 + ' 50%)' : node.bw } }) : null,
          h('span', { className: 'pae-tLb' }, node.label || ''),
          node.tag ? h('span', { className: 'pae-tTag' }, node.tag) : null,
          node.sub ? h('span', { className: cx('pae-tSub', node.subWarn && 'warn') }, node.sub) : null),
        hasKids && open ? h('div', { className: 'pae-tKids' },
          node.children.map((c, i) => h(ProfTreeNode, { key: path + '/' + i, path: path + '/' + i, node: c, sel: sel, onSelect: onSelect }))) : null)
    }
    function ProfArch({ arch, sel, onSelect }) {
      if (!arch || !arch.types || !arch.types.length) return null
      const cells = arch.types.map((ty, i) => ({ g: i + 1, ty: ty, tgt: arch.targets ? arch.targets[i] : null }))
      const selG = (sel && sel.kind === 'layer' && sel.layerJ > 0) ? sel.layerJ : 0
      const rows = profArchRows(cells)
      const cols = Math.ceil(cells.length / rows)
      return h('div', null,
        h('div', { className: 'pae-archMeta' }, arch.meta || ''),
        h('div', { className: cx('pae-arch', rows > 1 && 'multi'), style: rows > 1 ? { gridTemplateColumns: 'repeat(' + cols + ',1fr)' } : undefined },
          cells.map((c, i) => {
            const prev = i > 0 ? cells[i - 1].ty : null
            const style = { background: profCatColor(c.ty) }
            if (prev && c.ty && prev !== c.ty && !((c.ty === 'C4A' && prev === 'C128A') || (c.ty === 'C128A' && prev === 'C4A'))) {
              style.marginLeft = '3px'
            }
            const nac = !c.tgt
            return h('div', {
              key: i,
              className: cx('pae-archCell', c.g === selG && 'on', nac && 'na'),
              style: style,
              title: profArchTip(c, arch),
              onClick: () => { if (c.tgt && onSelect) onSelect(c.tgt) },
            })
          })),
        h('div', { className: 'pae-archNote' }, arch.note || ''))
    }
    function ProfPhaseBlocks({ data, sel, onSelect, open, onToggle, t }) {
      if (!data || !data.ok || !data.items || !data.items.length) return null
      const sum = []
      if (data.nPre) sum.push('Prefill ×' + data.nPre)
      if (data.nDec) sum.push('Decode ×' + data.nDec)
      return h('div', null,
        h('div', { className: 'pae-phaseBar' },
          h('span', { className: 'tt' }, t('prof.phaseNav')),
          h('span', { className: 'sum' }, sum.join(' · ')),
          h('button', { className: 'pae-phaseToggle', onClick: onToggle }, open ? t('prof.phaseCollapse') : t('prof.phaseExpand'))),
        open ? h('div', { className: 'pae-phaseTiles' },
          data.items.map((it, i) => h('div', {
              key: i,
              className: cx('pae-ph', it.phase === 'prefill' ? 'pre' : it.phase === 'decode' ? 'dec' : '', profSameSel(sel, it.sel) && 'on'),
              title: t('prof.phaseLocate', { label: it.label }),
              onClick: () => onSelect && onSelect(it.sel),
            },
            h('span', { className: 'nm' }, it.label),
            it.d != null && it.d > 0 ? h('span', { className: 'du' }, profUs(it.d)) : null))) : null)
    }
    function ProfBand({ band, onPick }) {
      if (!band) return null
      const W = 880, rowH = 13, utilH = 7
      const lanes = Math.max(1, band.lanes || 1)
      const Hpx = Math.max(30, lanes * rowH + 6 + (band.hasUtil ? utilH + 3 : 0)) + 16
      const t0 = band.t0 || 0, span = band.span || 1
      const x0 = (s) => ((s - t0) / span) * (W - 10)
      const wOf = (d) => Math.max(1.4, ((d || 0) / span) * (W - 10))
      const nTick = Math.max(2, Math.floor(W / 130))
      const ticks = []
      for (let ti = 0; ti <= nTick; ti++) {
        const f = ti / nTick
        ticks.push({ f: f, v: t0 + f * span, x: f * W })
      }
      const rects = band.aggregated
        ? (band.buckets || []).map((b, i) => ({ key: 'b' + i, x: x0(b.s0), w: Math.max(2, x0(b.s1) - x0(b.s0)), y: 1, h: rowH - 2, cat: b.cat, title: '合并 ' + b.n + ' 个算子', agg: true }))
        : (band.rows || []).map((r, i) => r.s === null ? null : { key: 'r' + i, x: x0(r.s), w: wOf(r.dur), y: ((r.lane || 0) * rowH) + 1, h: rowH - 2, cat: r.cat, i: r.i, nm: r.nm, s: r.s, dur: r.dur, ur: r.ur }).filter(Boolean)
      const utilY = lanes * rowH + 2
      return h('div', { className: 'pae-bandWrap' },
        h('div', { className: 'pae-band' },
          h('svg', { viewBox: '0 0 ' + W + ' ' + Hpx, preserveAspectRatio: 'xMidYMid meet' },
            (band.mtpSegs || []).map((m, i) => h('g', { key: 'm' + i },
              h('rect', { x: x0(m.s0), y: 0, width: Math.max(2, x0(m.s1) - x0(m.s0)), height: Hpx - 16, fill: profCatColor('argmax'), opacity: 0.12 }),
              h('rect', { x: x0(m.s0), y: 0, width: Math.max(2, x0(m.s1) - x0(m.s0)), height: Hpx - 16, fill: 'none', stroke: profCatColor('argmax'), strokeWidth: 1 }),
              h('text', { x: x0(m.s0) + 3, y: 11, fontSize: 10, fill: profCatColor('argmax') }, 'MTP ' + m.step))),
            rects.map((it) => h('rect', {
                key: it.key,
                x: it.x, y: it.y, width: it.w, height: it.h,
                fill: profCatColor(it.cat), opacity: 0.85,
                style: { cursor: it.agg ? 'default' : 'pointer' },
                onClick: () => { if (!it.agg && onPick) onPick(it.i, it.nm) },
              },
              h('title', null, it.title || (it.nm + ' 起 ' + profUs(it.s) + ' · 长 ' + profUs(it.dur))))),
            !band.aggregated && band.hasUtil ? (band.rows || []).map((r, i) => {
              if (r.s === null || !r.ur) return null
              return h('rect', { key: 'u' + i, x: x0(r.s), y: utilY, width: wOf(r.dur), height: utilH, fill: PROF_CAT_COLORS.util, opacity: 0.28 + 0.72 * Math.min(1, Math.max(0, profRatioNorm(r.ur.v))) },
                h('title', null, r.ur.key + ' = ' + profRatio(r.ur.v)))
            }) : null,
            h('line', { x1: 0, y1: Hpx - 16, x2: W, y2: Hpx - 16, stroke: 'var(--pae-border)' }),
            ticks.map((tk, i) => h('g', { key: 't' + i },
              h('line', { x1: tk.x, y1: Hpx - 16, x2: tk.x, y2: Hpx - 12, stroke: 'var(--pae-border)' }),
              h('text', { x: tk.x + 3, y: Hpx - 4, fontSize: 9, fill: 'var(--pae-text-2)' }, profUs(tk.v)))))))
    }
    function ProfStatsTable({ data, scope, onScope, filter, sort, onSort, t }) {
      if (!data) return null
      const lead = ['Name', 'Input Shapes', 'Count', 'Duration(us)(总)', 'Duration(us)(平均)']
      const leadKeys = ['name', 'shapes', 'count', 'durTotal', 'durAvg']
      const cols = data.cols || []
      // 引擎已按当前 sort 对全量组排序并截 400，直接渲染引擎顺序（不再对残集二次排序）
      const groups = data.groups || []
      const scopes = data.scopes || {}
      const sameAB = !!scopes.sameAB
      const aLabel = scopes.A && scopes.A.label ? profTruncate(scopes.A.label, 26) : t('prof.scopeA')
      const bLabel = scopes.B && scopes.B.label ? profTruncate(scopes.B.label, 26) : t('prof.scopeB')
      const header = h('tr', null,
        leadKeys.map((k, i) => h('th', { key: k, className: i < 3 ? 'l' : undefined, onClick: () => onSort(k) },
          h('span', null, lead[i]),
          sort && sort.key === k ? h('span', { className: 'arr' }, sort.dir > 0 ? '▲' : '▼') : null)),
        cols.map((c) => h('th', {
            key: c.key,
            onClick: () => onSort(c.key),
            style: c.kind === 'ratio' ? { background: 'hsla(' + profRatioHue(c.key) + ',85%,60%,.15)', borderBottomColor: 'hsla(' + profRatioHue(c.key) + ',85%,65%,.5)' } : undefined,
          },
          h('span', null, c.label),
          sort && sort.key === c.key ? h('span', { className: 'arr' }, sort.dir > 0 ? '▲' : '▼') : null)))
      const body = groups.map((grp, gi) => {
        let maxV = null, maxKey = null
        cols.forEach((c) => {
          if (c.kind !== 'ratio') return
          const cv = grp.util && grp.util[c.key]
          if (cv && cv.v !== null && (maxV === null || cv.v > maxV)) { maxV = cv.v; maxKey = c.key }
        })
        return h('tr', { key: gi },
          h('td', { className: 'l', title: grp.name }, grp.name),
          h('td', { className: 'l', title: grp.shapes || '' }, grp.shapes || ''),
          h('td', null, String(grp.count)),
          h('td', null, profNum(grp.durTotal) + (grp.missDur ? ' ' + grp.missDur + ' 缺' : '')),
          h('td', null, grp.avg && grp.avg.v !== null ? profNum(grp.avg.v) : '—'),
          cols.map((c) => {
            const cell = (grp.util && grp.util[c.key]) || { v: null }
            let tv
            if (cell.v === null) tv = '—'
            else if (c.kind === 'ratio') tv = profRatio(cell.v)
            else tv = profNum(cell.v, 3)
            const isTop = c.kind === 'ratio' && cell.v !== null && c.key === maxKey
            const style = {}
            if (cell.v !== null && c.kind === 'ratio') {
              if (isTop) {
                style.background = 'hsla(' + profRatioHue(c.key) + ',90%,58%,.95)'
                style.color = '#fff'
              } else {
                style.background = 'hsla(' + profRatioHue(c.key) + ',80%,62%,' + (0.07 + 0.55 * Math.min(1, Math.max(0, profRatioNorm(cell.v)))).toFixed(3) + ')'
              }
            }
            return h('td', { key: c.key, className: cx(c.kind === 'ratio' && cell.v !== null && 'pae-ut', isTop && 'top'), style, title: isTop ? '本行占比最高：' + tv : undefined }, tv)
          }))
      })
      const totals = data.totals || {}
      let tMaxV = null, tMaxKey = null
      cols.forEach((c) => {
        if (c.kind !== 'ratio') return
        const cv = totals.util && totals.util[c.key]
        if (cv && cv.v !== null && (tMaxV === null || cv.v > tMaxV)) { tMaxV = cv.v; tMaxKey = c.key }
      })
      const totalRow = h('tr', null,
        h('td', null, t('prof.totalRow', { n: data.nRows || 0 })),
        h('td', null, ''),
        h('td', null, String(totals.count || 0)),
        h('td', null, profNum(totals.durTotal) + (totals.missDur ? '（' + totals.missDur + ' 行缺）' : '')),
        h('td', null, totals.avg && totals.avg.v !== null ? profNum(totals.avg.v) : '—'),
        cols.map((c) => {
          const cell = (totals.util && totals.util[c.key]) || { v: null }
          const tv = cell.v === null ? '—' : (c.kind === 'ratio' ? profRatio(cell.v) : profNum(cell.v, 3))
          const isTop = c.kind === 'ratio' && cell.v !== null && c.key === tMaxKey
          const style = {}
          if (cell.v !== null && c.kind === 'ratio') {
            if (isTop) {
              style.background = 'hsla(' + profRatioHue(c.key) + ',90%,58%,.95)'
              style.color = '#fff'
            } else {
              style.background = 'hsla(' + profRatioHue(c.key) + ',80%,62%,' + (0.07 + 0.55 * Math.min(1, Math.max(0, profRatioNorm(cell.v)))).toFixed(3) + ')'
            }
          }
          return h('td', { key: c.key, className: cx(c.kind === 'ratio' && cell.v !== null && 'pae-ut', isTop && 'top'), style }, tv)
        }))
      const scopeBtn = (key, label, disabled) => h('button', {
        key: key,
        className: cx('pae-scopeBtn', scope === key && 'on'),
        disabled: disabled,
        title: disabled ? t('prof.sameAB') : undefined,
        onClick: () => onScope(key),
      }, label)
      return h('div', null,
        h('div', { className: 'pae-scopeSeg', style: { marginBottom: 8 } },
          scopeBtn('A', aLabel),
          scopeBtn('B', bLabel, sameAB),
          scopeBtn('C', t('prof.scopeC'))),
        data.noUtil ? h('div', { className: 'pae-noutil' }, t('prof.noUtil')) : null,
        cols.some((c) => c.kind === 'ratio') ? h('div', { className: 'pae-tblLegend' }, '暖橙 = aic（cube 核） · 冷青 = aiv（vector 核）') : null,
        groups.length ? h('div', { className: 'pae-stWrap' },
          h('table', { className: 'pae-stTbl' },
            h('thead', null, header),
            h('tbody', null, body),
            h('tfoot', null, totalRow)))
          : h('div', { className: 'pae-note', style: { marginTop: 8 } },
            filter ? t('prof.noMatchFilt', { f: filter }) : t('prof.noRows2')))
    }

    function ProfilingTab({ t, state, onWorkbench }) {
      const [mounted, setMounted] = React.useState(null)
      const [sel, setSelState] = React.useState(null)
      const [arch, setArch] = React.useState(null)
      const [summary, setSummary] = React.useState(null)
      const [profile, setProfile] = React.useState(null)
      const [phaseBlocks, setPhaseBlocks] = React.useState(null)
      const [legend, setLegend] = React.useState(null)
      const [tree, setTree] = React.useState(null)
      const [band, setBand] = React.useState(null)
      const [statsD, setStatsD] = React.useState(null)
      const [detail, setDetail] = React.useState(null)
      const [showWarn, setShowWarn] = React.useState(false)
      const [phaseNavOpen, setPhaseNavOpen] = React.useState(true)
      const [scopeChoice, setScopeChoice] = React.useState('A')
      const [filt, setFilt] = React.useState('')
      const [sort, setSort] = React.useState({ key: null, dir: 0 })
      const [loading, setLoading] = React.useState(false)
      const [viewErr, setViewErr] = React.useState(null)
      const lastStats = React.useRef(null)
      const statsKeyRef = React.useRef(null) // 当前已回填统计结果的条件标识（profStatsKey）
      const filtTimer = React.useRef(null)
      const [query, setQuery] = React.useState('get_hot_ops')
      const [card, setCard] = React.useState('')
      const [topN, setTopN] = React.useState(10)
      const [op, setOp] = React.useState('')
      const [level, setLevel] = React.useState('')
      const [ab, setAb] = React.useState({ a: 1, b: 2 })
      const [qResult, qRun] = useLoad()
      const [mountStatus, mountRun] = useLoad()

      const cards = (mounted && mounted.overview && mounted.overview.cards) || []
      const HOST_API_QUERIES = ['get_host_apis', 'search_host_apis', 'compare_host_apis']
      const isHostApi = HOST_API_QUERIES.indexOf(query) >= 0
      const group = (state && state.group) || {}
      const activeGroup = group.activeId ? (group.groups || []).find((g) => g.id === group.activeId) || null : null
      // 切组隔离：记录当前渲染的 active group id，迟到挂载/恢复结果按请求时的组收口，不污染新组
      const groupRef = React.useRef(activeGroup ? activeGroup.id : null)
      groupRef.current = activeGroup ? activeGroup.id : null

      // 统计请求携带当前条件（选择 + 作用域 + 筛选 + 排序），并把请求条件作为结果标识：
      // 条件改变立即让旧结果失效（不可导出/展示），旧响应不能覆盖，直至最新条件返回
      const statsSeq = React.useRef(0)
      const statsCondRef = React.useRef(null)
      statsCondRef.current = { sel: sel, scope: scopeChoice, filter: filt, sort: sort }
      const applyStats = React.useCallback((params) => {
        const key = profStatsKey(params)
        const seq = ++statsSeq.current
        return Promise.resolve(callAction('profiling.stats', params)).then((d) => {
          // 迟到（已有更新的请求）或已不是当前条件的响应一律丢弃，旧请求不能覆盖新结果
          if (seq !== statsSeq.current) return d
          if (key !== profStatsKey(profStatsParams(statsCondRef.current))) return d
          setStatsD(d); statsKeyRef.current = key; lastStats.current = d
          return d
        })
      }, [])
      const loadStats = React.useCallback(() => applyStats(profStatsParams(statsCondRef.current)), [applyStats])
      // 当前条件标识 vs 已回填结果标识：不一致即旧结果不可使用（显示加载态，导出按钮禁用）
      const statsCurrentKey = profStatsKey(profStatsParams(statsCondRef.current))
      const statsMatched = !!(statsD && statsKeyRef.current === statsCurrentKey)
      const statsReady = !!(statsMatched && statsD && statsD.ok)

      // 挂载成功 / 外部已挂载 → 拉取全部视图（首次用引擎默认选中：whole=主 chunk / run=首 stage 首 chunk）
      React.useEffect(() => {
        if (!mounted) return
        setLoading(true); setViewErr(null)
        Promise.all([
          callAction('profiling.summary', {}).then(setSummary),
          callAction('profiling.profile', {}).then(setProfile),
          callAction('profiling.phaseblocks', {}).then(setPhaseBlocks),
          callAction('profiling.legend', {}).then(setLegend),
          callAction('profiling.arch', {}).then(setArch),
          callAction('profiling.tree', {}).then((r) => {
            setTree(r)
            // 采纳引擎默认选中（whole=主 chunk / run=首 stage 首 chunk），使方块与树行高亮一致
            if (r && r.ok && r.sel) setSelState((prev) => prev || r.sel)
          }),
          callAction('profiling.band', {}).then(setBand),
          applyStats(profStatsParams(statsCondRef.current)),
        ]).catch((e) => setViewErr(errorMessage(e)))
          .then(() => setLoading(false))
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [mounted])

      // 选中变化 → 重拉树 / 条带 / 统计（选择属于统计请求条件的一部分）
      React.useEffect(() => {
        if (!mounted || !sel) return
        setLoading(true)
        const sp = profSelParams(sel)
        Promise.all([
          callAction('profiling.tree', Object.assign({}, sp)).then(setTree),
          callAction('profiling.band', Object.assign({}, sp)).then(setBand),
          applyStats(profStatsParams(statsCondRef.current)),
        ]).catch((e) => setViewErr(errorMessage(e)))
          .then(() => setLoading(false))
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [mounted, sel])

      // 作用域 / 筛选 / 排序变化 → 只重拉统计（筛选防抖；排序由引擎对全量组执行，须重拉）
      React.useEffect(() => {
        if (!mounted) return
        if (filtTimer.current) clearTimeout(filtTimer.current)
        filtTimer.current = setTimeout(() => {
          loadStats().catch((e) => setViewErr(errorMessage(e)))
        }, 300)
        return () => { if (filtTimer.current) clearTimeout(filtTimer.current) }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [scopeChoice, filt, sort, mounted])

      // 恢复/自动挂载都只认「当前 active group」：同一组已挂载 → 直接恢复视图；
      // 组有 profilingDir 来源 → 只挂该组源；空组 → 空态（不显示上一组数据）。
      // App 的 state 可能早于挂载落盘，因此以 profiling.status / group.list 为准。
      const restoreMount = React.useCallback(() => {
        const reqGroup = groupRef.current
        // 恢复条件：有组时挂载态必须属于该组；无组会话接受无组的最近挂载
        const okGroup = (st) => st && st.mounted && (reqGroup ? (st.group && st.group.id === reqGroup) : !st.group)
        const ps = state && state.profiling
        if (okGroup(ps)) {
          setMounted({ ok: true, dir: ps.dir, form: ps.form, overview: { model: ps.model, layers: ps.layers }, cards: ps.cards || [] })
          return
        }
        callAction('profiling.status', {}).then((st) => {
          if (reqGroup !== groupRef.current) return
          if (okGroup(st)) {
            setMounted({ ok: true, dir: st.dir, form: st.form, overview: { model: st.model, layers: st.layers }, cards: st.cards || [] })
            return
          }
          return callAction('group.list').then((s) => {
            if (reqGroup !== groupRef.current) return
            const ag = s && s.activeId ? (s.groups || []).find((g) => g.id === s.activeId) : null
            const src = ag && ag.sources ? ag.sources.profilingDir : null
            if (!src) return
            mountRun(callAction('profiling.mount', { dir: src }).then((r) => {
              if (r && r.error) return r
              if (reqGroup !== groupRef.current) return r // 切组后的迟到结果丢弃
              setMounted(r)
              setSelState(null); setDetail(null); setShowWarn(false)
              return r
            }))
          })
        }).catch(() => {})
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [])
      React.useEffect(() => { if (mounted) return; restoreMount() }, [mounted, restoreMount])

      const doQuery = () => {
        const params = Object.assign({ query, topN }, profSelParams(sel))
        if (card) params.card = card
        if (op) params.q = op
        if (level) params.level = level
        if (query === 'compare_chunks') { params.a = ab.a; params.b = ab.b }
        qRun(callAction('profiling.query', params))
      }
      const onSelect = (s) => { setSelState(s); setScopeChoice('A'); setDetail(null) }
      const onBandPick = (i) => {
        const rk = band ? band.rk : (sel ? sel.rk : null)
        callAction('profiling.opdetail', { rk: rk, i: i }).then(setDetail).catch(() => {})
      }
      const cycleSort = (key) => {
        setSort((s) => s.key !== key ? { key: key, dir: 1 } : (s.dir === 1 ? { key: key, dir: -1 } : { key: null, dir: 0 }))
      }
      const doExport = (kind) => {
        const d = lastStats.current
        if (!d || !d.ok) return
        // 结果标识与当前条件不一致（刚改筛选/作用域/排序）→ 拒绝导出旧数据
        if (statsKeyRef.current !== profStatsKey(profStatsParams(statsCondRef.current))) return
        // 引擎已按当前排序对全量组排序并截 400，导出沿用同一顺序与上限（与网页 LAST_AG 同口径）
        profExport(kind, d)
      }

      const q = qResult.data
      const hasHostApiList = isHostApi && q && q.ops
      const hasHostCompare = isHostApi && q && q.cards && q.cards.some((c) => c.top || c.error)
      const hasComm = q && q.ops && q.scope === '通信'
      const hasHot = q && q.ops && !hasComm && !hasHostApiList
      const hasMod = q && q.items && q.totalUs != null
      const hasChunks = q && q.delta
      const hasPhases = q && (q.prefill || q.decode)
      const hasSlow = q && q.ranks
      const hasInst = q && q.cards && q.cards.some((c) => c.instances)
      const hasAlign = q && q.groups
      const hasCompare = q && q.cards && !hasInst && q.cards.some((c) => c.commDur != null || c.totalDur != null || c.top)
      const hasListCards = q && q.cards && !hasInst && !hasCompare

      const modItems = hasMod ? (q.items || []).map((o) => ({ label: o.label + ' (' + o.pct + '%)', value: o.us, color: MOD_COLORS[o.key] || SERIES[(q.items || []).indexOf(o) % SERIES.length] })) : []

      function renderResult() {
        if (qResult.error) return h(Err, { message: qResult.error, onRetry: doQuery, retryLabel: t('common.retry') })
        if (q && q.error) return h('div', { className: 'pae-note warn' }, q.error)
        if (qResult.loading) return h('div', { className: 'pae-empty' }, h(Spin))
        if (hasHostCompare) return h(Card, { title: 'compare_host_apis' + (q.q ? ' · q=' + q.q : '') + (q.level ? ' · level=' + q.level : '') },
          h('div', { className: 'pae-tableScroll' },
            h('table', { className: 'pae-table' },
              h('thead', null, h('tr', null, h('th', null, 'card'), h('th', { className: 'pae-num' }, 'total'), h('th', { className: 'pae-num' }, 'n'), h('th', null, 'top 接口'))),
              h('tbody', null, (q.cards || []).map((c, i) => h('tr', { key: i },
                h('td', null, c.card),
                h('td', { className: 'pae-num' }, c.error ? '—' : c.totalDur),
                h('td', { className: 'pae-num' }, c.error ? '—' : c.n),
                h('td', null, c.error ? c.error : (c.top || []).map((x) => x.name + ' ' + x.durTotal).join('、'))))))))
        if (hasHostApiList) return h(Card, { title: (query === 'search_host_apis' ? 'search_host_apis' : 'get_host_apis') + ' · ' + (q.card || '') + (q.level ? ' · level=' + q.level : '') },
          h(HBars, { items: (q.ops || []).map((o) => ({ label: o.level ? o.name + ' [' + o.level + ']' : o.name, value: o.durUs })), colorBy: (it, i) => SERIES[i % SERIES.length] }),
          h('div', { style: { marginTop: 8, fontSize: 12, color: 'var(--pae-text-2)' } }, 'n ' + q.n + ' · total ' + q.totalDur))
        if (hasComm) return h(Card, { title: t('prof.comm') }, h(HBars, { items: (q.ops || []).map((o) => ({ label: o.name, value: o.durUs })), colorBy: (it, i) => SERIES[i % SERIES.length] }), h('div', { style: { marginTop: 8, fontSize: 12, color: 'var(--pae-text-2)' } }, 'total ' + q.totalDur))
        if (hasMod) return h(Card, { title: t('prof.modules') + (q.scope ? ' · ' + q.scope : '') },
          h(HBars, { items: modItems }),
          h('div', { style: { marginTop: 8, fontSize: 12, color: 'var(--pae-text-2)' } }, 'total ' + q.total))
        if (hasChunks) return h(Card, { title: 'compare_chunks · ' + q.a + ' vs ' + q.b },
          h('div', { className: 'pae-row', style: { marginBottom: 8, fontSize: 12, color: 'var(--pae-text-2)' } },
            h('span', null, 'chunk ' + q.a + ': ' + q.aTotal), h('span', null, '·'), h('span', null, 'chunk ' + q.b + ': ' + q.bTotal)),
          h('div', { className: 'pae-tableScroll' },
            h('table', { className: 'pae-table' },
              h('thead', null, h('tr', null, h('th', null, 'module'), h('th', { className: 'pae-num' }, 'A'), h('th', { className: 'pae-num' }, 'B'), h('th', { className: 'pae-num' }, 'Δ'))),
              h('tbody', null, (q.delta || []).map((d, i) => h('tr', { key: i },
                h('td', null, d.label),
                h('td', { className: 'pae-num' }, d.a),
                h('td', { className: 'pae-num' }, d.b),
                h('td', { className: 'pae-num', style: { color: d.sign > 0 ? '#ef4444' : d.sign < 0 ? '#10b981' : undefined } }, d.diff)))))))
        if (hasPhases) return h(Card, { title: 'phase_timings' },
          h('div', { style: { fontSize: 12, color: 'var(--pae-text-2)', marginBottom: 8 } }, q.note),
          h('div', { style: { display: 'flex', gap: 24 } },
            h('div', null, h('div', null, 'prefill mean ' + (q.prefill && q.prefill.mean)), h('div', null, 'median ' + (q.prefill && q.prefill.median)), h('div', null, 'n ' + (q.prefill && q.prefill.n))),
            h('div', null, h('div', null, 'decode mean ' + (q.decode && q.decode.mean)), h('div', null, 'median ' + (q.decode && q.decode.median)), h('div', null, 'n ' + (q.decode && q.decode.n)))))
        if (hasCompare) return h(Card, { title: t('prof.compare') },
          h('div', { className: 'pae-tableScroll' },
            h('table', { className: 'pae-table' },
              h('thead', null, h('tr', null, h('th', null, 'card'), h('th', { className: 'pae-num' }, 'pp'), h('th', { className: 'pae-num' }, 'tp'), h('th', { className: 'pae-num' }, 'ep'), h('th', { className: 'pae-num' }, 'total'), h('th', { className: 'pae-num' }, 'comm'), h('th', null, 'top'))),
              h('tbody', null, (q.cards || []).map((c, i) => h('tr', { key: i },
                h('td', null, c.card),
                h('td', { className: 'pae-num' }, fmtNum(c.pp)),
                h('td', { className: 'pae-num' }, fmtNum(c.tp)),
                h('td', { className: 'pae-num' }, fmtNum(c.ep)),
                h('td', { className: 'pae-num' }, c.error ? '—' : c.totalDur),
                h('td', { className: 'pae-num' }, c.error ? '—' : c.commDur),
                h('td', null, c.error ? c.error : (c.top || []).map((x) => x.name).join(', '))))))))
        if (hasSlow) return h(Card, { title: t('prof.slow') + ' · cause=' + (q.cause || '—') },
          h('div', { style: { fontSize: 12, color: 'var(--pae-text-2)', marginBottom: 8 } }, 'nCompared ' + q.nCompared + ' · imbalanced ' + q.nImbalanced + ' · balanced ' + q.nBalanced + (q.worstDrag ? ' · worst ' + q.worstDrag.card : '')),
          h('div', { className: 'pae-tableScroll' },
            h('table', { className: 'pae-table' },
              h('thead', null, h('tr', null, h('th', null, 'card'), h('th', { className: 'pae-num' }, 'slowN'), h('th', { className: 'pae-num' }, 'drag'), h('th', { className: 'pae-num' }, 'hostGap'), h('th', { className: 'pae-num' }, 'compute'), h('th', { className: 'pae-num' }, 'wait'))),
              h('tbody', null, (q.ranks || []).map((r, i) => h('tr', { key: i },
                h('td', null, r.card),
                h('td', { className: 'pae-num' }, fmtNum(r.slowN)),
                h('td', { className: 'pae-num' }, r.dragDur),
                h('td', { className: 'pae-num' }, fmtNum(r.hostGapN)),
                h('td', { className: 'pae-num' }, fmtNum(r.computeN)),
                h('td', { className: 'pae-num' }, fmtNum(r.waitN))))))))
        if (hasInst) return h(Card, { title: t('prof.opstrip') },
          h(OpStrip, { instances: (q.cards || []).filter((c) => c.instances).flatMap((c) => c.instances.map((it) => ({ card: c.card, name: it.name, startUs: it.startUs, durUs: it.durUs }))).slice(0, 80) }))
        if (hasAlign) return h(Card, { title: 'align_op · q=' + q.q },
          (q.groups || []).slice(0, 40).map((g, i) => h('div', { key: i, style: { fontSize: 12, marginBottom: 4 } },
            '#' + g.index + ': ' + g.cards.map((c) => c.card + ' ' + fmtUs(c.startUs) + '+' + fmtUs(c.durUs)).join('  |  '))))
        if (hasListCards) return h(Card, { title: 'list_cards' },
          h('div', { className: 'pae-tableScroll' },
            h('table', { className: 'pae-table' },
              h('thead', null, h('tr', null, h('th', null, 'card'), h('th', { className: 'pae-num' }, 'pp'), h('th', { className: 'pae-num' }, 'tp'), h('th', { className: 'pae-num' }, 'ep'), h('th', null, 'representative'))),
              h('tbody', null, (q.cards || []).map((c, i) => h('tr', { key: i },
                h('td', null, c.label || c.card),
                h('td', { className: 'pae-num' }, fmtNum(c.pp)),
                h('td', { className: 'pae-num' }, fmtNum(c.tp)),
                h('td', { className: 'pae-num' }, fmtNum(c.ep)),
                h('td', null, c.representative ? '✓' : '')))))))
        if (hasHot) return h(Card, { title: t('prof.hotops') + (q.scope && q.scope !== 'current' ? ' · ' + q.scope : '') },
          h(HBars, { items: (q.ops || []).map((o) => ({ label: o.name, value: o.durUs })), colorBy: (it, i) => SERIES[i % SERIES.length] }),
          h('div', { style: { marginTop: 8, fontSize: 12, color: 'var(--pae-text-2)' } }, 'nGroups ' + q.nGroups + ' · total ' + q.totalDur))
        return h(Empty, { text: t('common.empty') })
      }

      const heroEmpty = h('div', { className: 'pae-profHero' },
        h('h3', null, t('prof.noSourceTitle')),
        h('p', null, t('prof.noSourceHint')),
        h(Btn, { onClick: onWorkbench }, t('common.workbench')))

      // 来源由工作台统一管理：只读展示当前组与已挂载目录基名，提供回工作台入口
      const srcBar = h('div', { className: 'pae-srcBar' },
        h('span', { className: 'pae-srcBarLabel' }, t('wb.dataset')),
        h('span', { className: 'pae-srcChip' }, activeGroup ? activeGroup.name : t('wb.none')),
        h('span', { className: 'pae-srcBarLabel' }, t('prof.dir')),
        h('span', { className: 'pae-srcChip' }, mounted && mounted.ok ? baseName(mounted.dir || '') : t('wb.noSource')),
        h('div', { className: 'pae-topSpacer' }),
        mountStatus.loading ? h('span', { className: 'pae-srcChip' }, h(Spin), ' ', t('prof.mounting')) : null,
        h(Btn, { ghost: true, onClick: onWorkbench, title: t('common.workbench') }, t('common.workbench')))

      const summaryBar = summary && summary.ok ? h('div', { className: 'pae-profSum' },
        (summary.kvs || []).map((kv, i) => h('span', { key: i, className: 'pae-profKv' },
          h('span', { className: 'k' }, kv.k), h('span', { className: 'v' }, kv.v))),
        summary.warnings && summary.warnings.length ? h('button', { className: 'pae-btn', style: { fontSize: 11, padding: '1px 8px' }, onClick: () => setShowWarn(!showWarn) }, t('prof.warnings', { n: summary.warnings.length })) : null,
        summary.runSource ? h('span', { className: 'pae-profSrc' }, summary.runSource) : null) : null

      const warnBox = showWarn && summary && summary.warnings && summary.warnings.length ? h('div', { className: 'pae-note warn' },
        summary.warnings.map((w, i) => h('div', { key: i }, w))) : null

      const modBar = h(Card, { title: t('prof.modTitle') },
        h(ProfPhaseBlocks, { data: phaseBlocks, sel: sel, onSelect: onSelect, open: phaseNavOpen, onToggle: () => setPhaseNavOpen(!phaseNavOpen), t: t }),
        profile && profile.ok ? h(React.Fragment, null,
          h('div', { className: 'pae-modChips' },
            (profile.items || []).map((m, i) => h('div', { key: m.key, className: cx('pae-mc', i === 0 && 'hi'), title: (m.label || m.key) + '：' + profUs(m.us) + (m.n ? '（' + m.n + ' 个半层窗/段）' : '') },
              h('i', { className: 'dot', style: { background: profModColor(m.key) } }),
              h('span', { className: 'n' }, m.label + (m.n ? ' ×' + m.n : '')),
              h('b', { className: 'u' }, profUs(m.us)),
              h('span', { className: 'p' }, m.pct != null ? m.pct.toFixed(1) + '%' : ''),
              i === 0 ? h('span', { className: 'badge' }, t('prof.modTop')) : null))),
          profile.totalUs > 0 ? h('div', { className: 'pae-modTrack' },
            (profile.items || []).map((m, i) => h('i', { key: i, style: { width: Math.max(0.4, m.us / profile.totalUs * 100) + '%', background: profModColor(m.key) } }))) : null,
          profile.specNote ? h('div', { className: 'pae-specNote' }, profile.specNote) : null)
          : h('div', { className: 'pae-note', style: { marginTop: 4 } },
            profile ? (profile.error ? profile.error : t('prof.modDead')) : (loading ? t('common.loading') : t('prof.modDead'))))

      const archBox = arch && arch.types && arch.types.length ? h(Card, { title: t('prof.archTitle'), right: h('span', { className: 'pae-archMeta' }, arch.layers + ' 层') },
        h(ProfArch, { arch: arch, sel: sel, onSelect: onSelect })) : null

      const treeBox = h(Card, { title: t('prof.treeTitle'), right: tree && tree.hint ? h('span', { className: 'pae-treeHint' }, tree.hint) : null },
        tree && tree.nodes ? h('div', { className: 'pae-tree' },
          tree.nodes.map((n, i) => h(ProfTreeNode, { key: 'n' + i, path: 'n' + i, node: n, sel: sel, onSelect: onSelect })))
          : h('div', { className: 'pae-note' }, loading ? t('common.loading') : t('common.empty')))

      const legendBox = legend && legend.ok ? h(Card, { title: t('prof.legendTitle') },
        h(Legend, { items: legend.items.map((it) => ({ label: it.label, color: profCatColor(it.key) })) })) : null

      const bandBox = h(Card, { title: t('prof.bandTitle'), right: band ? h('span', { className: 'pae-archMeta' }, band.label + (band.aggregated ? t('prof.bandMerge') : '') + ' · ' + t('prof.bandTotal', { v: profUs(band.totalDur) })) : null },
        band && band.error ? h('div', { className: 'pae-note warn' }, band.error)
          : band && band.nKernels === 0 ? h('div', { className: 'pae-note' }, t('prof.noRows'))
          : band ? h(React.Fragment, null,
              h(ProfBand, { band: band, onPick: onBandPick }),
              h('div', { className: 'pae-bandStat' },
                h('span', null, t('prof.bandOps', { n: band.nKernels })),
                h('span', null, t('prof.bandTotal', { v: profUs(band.totalDur) })),
                h('span', null, t('prof.bandAxis', { a: profUs(band.t0), b: profUs(band.t1) })),
                Object.keys(band.byCat || {}).map((c) => h('span', { key: c },
                  h('i', { className: 'sw', style: { background: profCatColor(c) } }), c + ' ' + band.byCat[c]))))
            : h('div', { className: 'pae-note' }, loading ? t('common.loading') : t('common.empty')))

      const statsBox = h(Card, { title: t('prof.statsTitle'), right: h('div', { className: 'pae-stTools' },
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
          h('input', { className: 'pae-tfilt', value: filt, placeholder: t('prof.filterPh'), onChange: (e) => setFilt(e.target.value) }),
          filt ? h('button', { className: 'pae-scopeBtn', style: { padding: '2px 6px' }, title: '清除筛选', onClick: () => setFilt('') }, '✕') : null),
        h(Btn, { onClick: () => doExport('tsv'), disabled: !statsReady }, t('prof.copyTsv')),
        h(Btn, { onClick: () => doExport('csv'), disabled: !statsReady }, t('prof.dlCsv')),
        h(Btn, { onClick: () => doExport('json'), disabled: !statsReady }, t('prof.dlJson'))) },
        statsMatched && statsD.error ? h('div', { className: 'pae-note warn' }, statsD.error)
          : statsReady ? h(ProfStatsTable, { data: statsD, scope: scopeChoice, onScope: setScopeChoice, filter: filt, sort: sort, onSort: cycleSort, t: t })
          : h('div', { className: 'pae-note' }, t('common.loading')))

      const queryBox = h(Card, { title: t('prof.queryCard'), right: h(Btn, { primary: true, onClick: doQuery, disabled: qResult.loading }, qResult.loading ? h(Spin) : t('prof.query')) },
        h('div', { className: 'pae-row', style: { flexWrap: 'wrap' } },
          h(Field, { label: t('prof.query') }, h(Select, { value: query, onChange: setQuery, options: PROF_QUERIES })),
          h(Field, { label: t('prof.card') }, h(Select, { value: card, onChange: setCard, options: cards.map((c) => ({ value: c.key, label: c.label })), placeholder: '默认卡' })),
          h(Field, { label: t('prof.topn') }, h(NumInput, { value: topN, onChange: setTopN })),
          (query === 'get_op_instances' || query === 'search_ops' || query === 'align_op' || query === 'search_host_apis' || query === 'compare_host_apis') ? h(Field, { label: t('prof.op') }, h(TextInput, { value: op, onChange: setOp })) : null,
          isHostApi ? h(Field, { label: 'level' }, h(TextInput, { value: level, onChange: setLevel, placeholder: '接口 level 过滤（可选）' })) : null,
          query === 'compare_chunks' ? h(Field, { label: t('prof.chunkA') }, h(NumInput, { value: ab.a, onChange: (v) => setAb((p) => Object.assign({}, p, { a: v })) })) : null,
          query === 'compare_chunks' ? h(Field, { label: t('prof.chunkB') }, h(NumInput, { value: ab.b, onChange: (v) => setAb((p) => Object.assign({}, p, { b: v })) })) : null),
        renderResult())

      return h('div', { className: 'pae-page' },
        srcBar,
        mountStatus.error ? h(Err, { message: mountStatus.error, onRetry: restoreMount, retryLabel: t('common.retry') })
          : mounted && mounted.error ? h('div', { className: 'pae-note error' }, fmt(t('common.error'), { message: mounted.error }))
          : !mounted ? (state && state.profiling && state.profiling.mounted ? null : heroEmpty)
          : h(React.Fragment, null,
              h('div', { className: 'pae-profSplit' },
                h('div', { className: 'pae-profLeft' }, archBox, treeBox, legendBox),
                h('div', { className: 'pae-profRight' },
                  summaryBar,
                  warnBox,
                  modBar,
                  viewErr ? h('div', { className: 'pae-note error' }, viewErr) : null,
                  loading ? h('div', { className: 'pae-empty', style: { padding: 10 } }, h(Spin)) : null,
                  bandBox,
                  statsBox,
                  queryBox))),
        h('div', { className: cx('pae-drw', detail && detail.ok && 'open') },
          h('div', { className: 'pae-drwHead' },
            h('span', { className: 'pae-drwTitle' }, detail && detail.ok ? detail.name : t('prof.drawerTitle')),
            h('button', { className: 'pae-drwClose', onClick: () => setDetail(null) }, '✕')),
          h('div', { className: 'pae-drwBody' },
            detail && detail.ok ? h(React.Fragment, null,
              h('div', { className: 'pae-drow' }, h('div', { className: 'k' }, t('prof.drowStart')), h('div', { className: 'v' }, detail.start != null ? profNum(detail.start, 4) : '—')),
              h('div', { className: 'pae-drow' }, h('div', { className: 'k' }, t('prof.drowDur')), h('div', { className: 'v' }, detail.dur != null ? profNum(detail.dur, 4) : '—')),
              h('div', { className: 'pae-drow' }, h('div', { className: 'k' }, t('prof.drowCat')), h('div', { className: 'v' }, detail.cat + (detail.cat === 'other' ? t('prof.drowOtherCat') : ''))),
              h('div', { className: 'pae-drow' }, h('div', { className: 'k' }, t('prof.drowRank')), h('div', { className: 'v' }, detail.rank || '—')),
              (detail.util || []).map((u, i) => h('div', { key: 'u' + i, className: 'pae-drow' },
                h('div', { className: 'k' }, u.key),
                h('div', { className: 'v' }, u.kind === 'ratio' ? profRatio(u.v) : profUs(u.v)))),
              (detail.raw || []).map((r, i) => h('div', { key: 'r' + i, className: 'pae-drow' },
                h('div', { className: 'k' }, r.k), h('div', { className: 'v' }, r.v))))
              : h('div', { className: 'pae-note' }, t('prof.noDetail')))))
    }

    // ---------------------------------------------------------------------
    // Tab: Community（社区日报，对齐 frontend/community-daily 网页）
    // ---------------------------------------------------------------------
    const COM_GLOSSARY = [
      ['Prefill', '把整段提示一次算完、写出 KV、得到第一个输出 token 之前的阶段。'],
      ['Decode', '已经产出第一个 token 之后，一次再生成一个新 token 的阶段。'],
      ['release note', '某个版本发布时附带的说明，记录新能力和已知限制。'],
      ['NPU', '昇腾上实际算模型的芯片。一台 Atlas 800 A2 有 8 张 NPU。'],
      ['rank', '并行进程的编号。它不一定等于 NPU 编号。TP 大于 1 时，一个 rank 可以占多张 NPU。'],
      ['TP', '张量并行。同一层的权重沿隐藏维切开，多张 NPU 一起算这一层。'],
      ['PP', '流水线并行。前半层和后半层放在不同的 rank 上，中间只传递激活值。'],
      ['PCP', 'Prefill 上下文并行。长提示按 token 分到额外 rank 上，各自只算自己那一段。'],
      ['DCP', 'Decode 上下文并行。历史 KV 按序列分片存放。新 token 仍然是一个，不会再被切成几段提示。'],
      ['EP', '专家并行。MoE 的路由专家分到不同 NPU，token 按路由送到对应专家。'],
    ]
    const COM_FAMILY_ORDER = ['DeepSeek', 'Qwen', 'GLM', 'Kimi', 'MiniMax', 'Gemma', 'Step', 'Bailing', '其他']
    function comTagKind(label) {
      const text = String(label || '').trim()
      if (/^(bugfix|bug|缺陷|修复)$/i.test(text)) return 'bug'
      if (/^(feat|feature|features|enhancement|功能|特性)$/i.test(text)) return 'feature'
      if (/^(perf|performance|性能)$/i.test(text)) return 'perf'
      if (/^(doc|docs|文档)$/i.test(text)) return 'doc'
      if (/^rfc$/i.test(text)) return 'rfc'
      if (/^(ci|tests?|测试)$/i.test(text)) return 'ci'
      if (/^(refactor|misc|chore|重构|杂项)$/i.test(text)) return 'misc'
      return 'other'
    }
    // 网页 appendTaggedText 的 React 版：把 [tag] / 【tag】渲染为彩色 chip
    function comTagged(text) {
      const source = String(text || '')
      const parts = []
      const re = /\[([^\]\n]+)\]|【([^】\n]+)】/g
      let last = 0
      let m = null
      while ((m = re.exec(source))) {
        const label = String(m[1] || m[2] || '').trim()
        const mark = label.length > 0 && label.length <= 28 && !/[：:，。,.!?？！]/.test(label)
        if (m.index > last) parts.push(source.slice(last, m.index))
        if (mark) parts.push(h('span', { key: parts.length, className: 'pae-com-tag tag-' + comTagKind(label) }, m[0]))
        else parts.push(m[0])
        last = m.index + m[0].length
      }
      if (last < source.length) parts.push(source.slice(last))
      return parts.length ? parts : [source]
    }
    // 网页 translatedTitle + titlePair 的 React 版：中文标题（带原始标签前缀）+ 英文原文行 + 外链
    function comTitleInfo(item) {
      const original = String(item.title || '').trim()
      let zh = String(item.titleZh || '').trim()
      let pair = zh
      if (zh) {
        const tags = [...original.matchAll(/\[([^\]\n]+)\]/g)].map((match) => match[1].trim()).filter(Boolean)
        if (tags.length) {
          zh = zh.replace(/^(?:\s*(?:【[^】]*】|\[[^\]]*\])\s*)+/, '').replace(/^[：:]\s*/, '').trim()
          pair = tags.map((tag) => '[' + tag + ']').join('') + ' ' + zh
        }
      } else pair = original
      const norm = (text) => String(text).toLowerCase().replace(/[\[\]【】()（）：:，,.\s]/g, '')
      const distinct = !!zh && !!original && norm(zh) !== norm(original)
      return { label: pair || original, distinct, original, url: String(item.url || '') }
    }
    function comTitleLink(item, prefix) {
      const info = comTitleInfo(item)
      const children = [h('a', { key: 'link', className: 'pae-com-link', href: info.url, target: '_blank', rel: 'noreferrer' },
        String(prefix || '') + String(item.number) + ' ', comTagged(info.label))]
      if (info.distinct) children.push(h('div', { key: 'orig', className: 'pae-com-orig' }, comTagged(info.original)))
      return h('div', { className: 'pae-com-tpair' }, children)
    }
    function comDisplayDate(day) {
      const parts = String(day || '').split('-')
      if (parts.length < 3) return day || ''
      return Number(parts[1]) + '月' + Number(parts[2]) + '日'
    }
    function comShortDay(day) {
      const parts = String(day || '').split('-')
      if (parts.length < 3) return day || ''
      return parts[1] + '/' + parts[2]
    }
    function comShiftDay(day, delta) {
      const [y, m, d] = String(day).split('-').map((s) => parseInt(s, 10))
      const dt = new Date(Date.UTC(y, m - 1, d + delta))
      return dt.toISOString().slice(0, 10)
    }
    // 快照 UTC 时间 → 上海时间（网页「北京时间 12/11 07:00」同口径），解析失败回退原串
    function comSnapshotTime(iso) {
      if (!iso) return ''
      const d = new Date(iso)
      if (isNaN(d.getTime())) return String(iso)
      try {
        const parts = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)
        const get = (t) => { const p = parts.find((x) => x.type === t); return (p && p.value) || '' }
        return get('year') + '-' + get('month') + '-' + get('day') + ' ' + get('hour') + ':' + get('minute')
      } catch (e) { return String(iso) }
    }
    // 网页 richNode 的 React 版：**粗体**
    function comRich(text) {
      const nodes = []
      for (const part of String(text || '').split(/(\*\*[^*]+\*\*)/g)) {
        if (!part) continue
        if (part.startsWith('**') && part.endsWith('**')) nodes.push(h('strong', { key: nodes.length }, part.slice(2, -2)))
        else nodes.push(part)
      }
      return nodes.length ? nodes : [String(text || '')]
    }

    function CommunityTab({ t, state }) {
      const features = (state && state.features) || []
      const tf = (key, vars) => fmt(t(key), vars)
      const [view, setView] = React.useState('models')
      const [model, setModel] = React.useState('')
      const [feature, setFeature] = React.useState('')
      const [category, setCategory] = React.useState('')
      const [days, setDays] = React.useState(14)
      const [limit, setLimit] = React.useState(10)
      const [result, run] = useLoad()
      const [hist, histRun] = useLoad()
      const [ov, ovRun] = useLoad()
      const [briefs, briefsRun] = useLoad()
      const [issues, issuesRun] = useLoad()
      const [fcatalog, fcatalogRun] = useLoad()
      const [status, statusRun] = useLoad()
      const [detail, detailRun] = useLoad()
      const [principle, principleRun] = useLoad()
      const [issueQuery, setIssueQuery] = React.useState('')
      const [modelQuery, setModelQuery] = React.useState('')
      const [activeModel, setActiveModel] = React.useState('')
      const [activeFeature, setActiveFeature] = React.useState('')
      const [activePrinciple, setActivePrinciple] = React.useState('')
      const [focusFeature, setFocusFeature] = React.useState('')
      const [familySel, setFamilySel] = React.useState({})
      const cardRefs = React.useRef({})
      const [snapMeta, setSnapMeta] = React.useState((state && state.communitySnapshot) || null)

      const loadHist = React.useCallback(() => histRun(callAction('community.hist', { days: 14 }).then((r) => { if (r && r.generatedAt) setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r })), [histRun])
      const loadOv = React.useCallback(() => ovRun(callAction('community.overview', {}).then((r) => { if (r && r.generatedAt) setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r })), [ovRun])
      const loadBriefs = React.useCallback(() => briefsRun(callAction('community.briefs', {}).then((r) => { if (r && r.generatedAt) setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r })), [briefsRun])
      React.useEffect(() => { loadHist(); loadOv(); loadBriefs() }, [loadHist, loadOv, loadBriefs])

      const loadIssues = () => issuesRun(callAction('community.issues', { query: issueQuery }).then((r) => { setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r }))
      const searchIssues = (q) => { setIssueQuery(q); issuesRun(callAction('community.issues', { query: q }).then((r) => { setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r })) }
      const loadFcatalog = () => fcatalogRun(callAction('community.featureCatalog', {}).then((r) => { setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r }))
      const loadStatus = () => statusRun(callAction('community.status', {}).then((r) => { setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt })); return r }))

      React.useEffect(() => {
        if (view === 'issues' && !issues.data) loadIssues()
        else if (view === 'features' && !fcatalog.data) loadFcatalog()
        else if (view === 'status' && !status.data) loadStatus()
      }, [view]) // eslint-disable-line react-hooks/exhaustive-deps

      const submit = () => run(callAction('community.query', { model, feature, category, days, limit }).then((r) => {
        setSnapMeta((p) => Object.assign({}, p, { generatedAt: r.generatedAt }))
        return r
      }))
      const refreshSnap = () => callAction('community.snapshot', {}).then((s) => {
        setSnapMeta({ generatedAt: s.generatedAt })
        loadHist(); loadOv(); loadBriefs(); loadIssues(); loadFcatalog(); loadStatus()
      }).catch(() => {})

      const d = result.data
      const items = (d && d.items) || []
      const histItems = (hist.data && hist.data.items) || []

      const SUBTABS = [
        { id: 'models', label: t('com.models') },
        { id: 'issues', label: t('com.issueOverview') },
        { id: 'features', label: t('com.featuresView') },
        { id: 'status', label: t('com.status') },
        { id: 'query', label: t('com.queryTab') },
      ]

      // ---- 模型总览 / 详情（对齐 renderModelBoard / renderModelDetail） ----
      const openModel = (id) => { setActiveModel(id); detailRun(callAction('community.modelDetail', { id })) }

      const renderModelStage = () => {
        const ovd = ov.data
        const query = modelQuery.trim().toLowerCase()
        const families = (ovd && ovd.families || []).map((f) => ({
          name: f.name,
          models: f.models.filter((mm) => !query || (mm.name + ' ' + mm.family).toLowerCase().includes(query)),
        })).filter((f) => f.models.length)
        const briefDays = (briefs.data && briefs.data.days) || []
        const left = h('div', { className: 'pae-com-pane pae-com-familyPane' },
          h('div', { className: 'pae-com-paneHead' },
            h('h2', null, t('com.family')),
            h('input', { className: 'pae-com-search', type: 'search', placeholder: t('com.searchModel'), value: modelQuery, onChange: (e) => setModelQuery(e.target.value) })),
          h('div', { className: 'pae-com-familyScroll' },
            !families.length ? h('p', { className: 'pae-com-empty' }, t('com.noMatchModel')) : null,
            families.map((f) => h('div', { key: f.name, className: 'pae-com-familyBlock' },
              h('h3', { className: 'pae-com-familyName' }, h('span', null, f.name), h('b', null, String(f.models.length))),
              h('div', { className: 'pae-com-tiles' },
                f.models.map((mm) => h('button', { key: mm.id, type: 'button', className: cx('pae-com-tile', !mm.merged && 'quiet'), onClick: () => openModel(mm.id) },
                  h('strong', null, mm.name),
                  h('div', null, h('b', null, String(mm.merged == null ? 0 : mm.merged)), h('small', null, t('com.monthMerged'))))))))))
        const right = h('div', { className: 'pae-com-pane pae-com-briefPane' },
          h('div', { className: 'pae-com-paneHead' }, h('h2', null, t('com.brief')), h('p', null, t('com.briefHint'))),
          h('div', { className: 'pae-com-briefGrid' },
            briefDays.length ? briefDays.map((bd) => h('div', { key: bd.day, className: 'pae-com-briefDay' },
              h('div', { className: 'pae-com-briefHead' },
                h('h3', null, comDisplayDate(bd.day)),
                h('small', null, tf('com.briefStat', { merged: bd.mergedCount, total: bd.total }))),
              h('div', { className: 'pae-com-briefBody' },
                !bd.items.length ? h('p', { className: 'pae-com-empty' }, t('com.noBrief')) : null,
                bd.items.map((it) => h('div', { key: String(it.kind) + ':' + it.number, className: 'pae-com-briefItem' },
                  h('span', { className: 'pae-com-badge ' + (it.merged ? 'merged' : 'open') }, it.merged ? t('com.merged') : (it.kind === 'issue' ? t('com.issue') : t('com.discussing'))),
                  comTitleLink(it, it.kind === 'issue' ? 'Issue #' : '#'),
                  it.families && it.families.length ? h('small', null, it.families.slice(0, 3).join(' · ')) : null)))))
              : h('p', { className: 'pae-com-empty' }, t('common.empty'))))
        return h('div', { className: 'pae-com-modelStage' }, left, right)
      }

      const renderModelDetail = () => {
        if (detail.loading) return h('div', { className: 'pae-empty' }, h(Spin))
        if (detail.error) return h(Err, { message: detail.error, onRetry: () => detailRun(callAction('community.modelDetail', { id: activeModel })), retryLabel: t('common.retry') })
        const dd = detail.data
        if (!dd || !dd.found) return h(Err, { message: (dd && dd.error) || t('common.empty') })
        return h('div', { className: 'pae-com-detail' },
          h('div', { className: 'pae-com-detailHead' },
            h('div', null,
              h('p', { className: 'pae-com-kicker' }, dd.model.family),
              h('h2', null, dd.model.name),
              h('p', { className: 'pae-com-kicker' }, tf('com.detailSum', { merged: dd.mergedCount, open: dd.openCount }))),
            h('button', { type: 'button', className: 'pae-com-back', onClick: () => setActiveModel('') }, t('com.backModels'))),
          h('div', { className: 'pae-com-catGrid' },
            dd.buckets.map((b) => h('div', { key: b.id, className: 'pae-com-catCol' },
              h('h3', null, b.name + ' · ' + b.count),
              !b.items.length ? h('p', { className: 'pae-com-empty' }, t('com.noCatMerge')) : null,
              b.items.slice(0, 12).map((it) => comTitleLink(it, '#')),
              b.items.length > 12 ? h('p', { className: 'pae-com-empty' }, tf('com.moreN', { n: b.items.length - 12 })) : null))),
          h('div', { className: 'pae-com-talk' },
            h('h3', null, t('com.discuss') + ' · ' + dd.openCount),
            !dd.open.length ? h('p', { className: 'pae-com-empty' }, t('com.noOpen')) : null,
            dd.open.slice(0, 10).map((it) => comTitleLink(it, '#'))))
      }

      // ---- Issue 总览（对齐 renderIssues） ----
      const renderIssueView = () => {
        if (issues.loading) return h('div', { className: 'pae-empty' }, h(Spin))
        if (issues.error) return h(Err, { message: issues.error, onRetry: loadIssues, retryLabel: t('common.retry') })
        const idata = issues.data
        if (!idata) return h(Empty, { text: t('common.empty') })
        const cats = idata.categories || []
        const hero = h('div', { className: 'pae-com-issueHero' },
          h('div', null, h('h2', null, t('com.issueOverview')), h('p', null, t('com.issueHero'))),
          h('input', { className: 'pae-com-search pae-com-issueSearch', type: 'search', placeholder: t('com.searchIssue'), value: issueQuery, onChange: (e) => searchIssues(e.target.value) }))
        const summary = h('div', { className: 'pae-com-summary' },
          cats.map((c) => h('div', { key: c.id, className: 'pae-com-summaryCard' },
            h('strong', null, c.name),
            h('div', null, h('b', null, String(c.month)), h('small', null, t('com.monthLabel'))))))
        const board = h('div', { className: 'pae-com-board' },
          cats.map((c) => h('div', { key: c.id, className: 'pae-com-boardCell' },
            h('div', { className: 'pae-com-cellHead' },
              h('h3', null, h('strong', null, c.name), h('span', null, t('com.monthLabel') + ' ' + c.month + ' · ' + t('com.openLabel') + ' ' + c.open))),
            h('div', { className: 'pae-com-cellBody' },
              !(c.entries || []).length ? h('p', { className: 'pae-com-empty' }, issueQuery ? t('com.noSimilar') : t('com.noMonthCat')) : null,
              (c.entries || []).map((it) => h('div', { key: it.number, className: 'pae-com-entry' },
                comTitleLink(it, '#'),
                it.author ? h('p', { className: 'pae-com-author' }, it.author) : null))))))
        return h('div', null, hero, summary, board)
      }

      // ---- 特性介绍（对齐 renderFeatures / renderFeatureDetail / renderPrinciple） ----
      const allFeatureItems = (fc) => ((fc && fc.data && fc.data.groups) || []).reduce((a, g) => a.concat(g.items || []), [])
      const featureItem = (id) => allFeatureItems(fcatalog).find((f) => f.id === id)
      const familyChoices = (f) => {
        const present = new Set((f.matched || []).flatMap((it) => it.families || []))
        const ordered = COM_FAMILY_ORDER.filter((name) => present.has(name))
        for (const name of present) if (!ordered.includes(name)) ordered.push(name)
        return ordered
      }
      const filterBar = (f, onPick) => {
        const sel = familySel[f.id] || ''
        const matched = f.matched || []
        const choices = [['', t('com.all'), matched.length]]
        for (const name of familyChoices(f)) choices.push([name, name, matched.filter((it) => (it.families || []).includes(name)).length])
        return h('div', { className: 'pae-com-filterBar' },
          choices.map(([id, label, count]) => h('button', { key: id || '_all', type: 'button', className: cx(id === sel && 'active'), onClick: (e) => { e.stopPropagation(); onPick(id) } },
            h('span', { className: 'pae-com-filterName' }, label),
            count ? h('span', { className: 'pae-com-filterCount' }, String(count)) : null)))
      }
      const featureEntryEl = (it) => h('div', { key: String(it.kind) + ':' + it.number, className: 'pae-com-entry' },
        comTitleLink(it, it.kind === 'pr' ? 'PR #' : 'Issue #'),
        it.day ? h('p', { className: 'pae-com-author' }, it.day) : null)
      const pickFamily = (fid, id) => {
        const next = Object.assign({}, familySel)
        if (id) next[fid] = id
        else delete next[fid]
        setFamilySel(next)
      }
      const openPrinciple = (id) => { setActivePrinciple(id); principleRun(callAction('community.principle', { id })) }

      const renderFeatureOverview = () => {
        if (fcatalog.loading) return h('div', { className: 'pae-empty' }, h(Spin))
        if (fcatalog.error) return h(Err, { message: fcatalog.error, onRetry: loadFcatalog, retryLabel: t('common.retry') })
        if (!fcatalog.data) return h(Empty, { text: t('common.empty') })
        const rows = allFeatureItems(fcatalog)
        const ranked = [...rows].sort((a, b) => (b.matchedCount || 0) - (a.matchedCount || 0))
        const index = h('div', { className: 'pae-com-featureIndex' },
          h('div', { className: 'pae-com-featureIndexHead' },
            h('h3', null, t('com.overview')),
            h('p', null, tf('com.featureCount', { total: rows.length, active: rows.filter((r) => (r.matchedCount || 0) > 0).length }))),
          h('div', { className: 'pae-com-featureIndexGrid' },
            ranked.map((f) => h('div', { key: f.id, className: cx('pae-com-featureJump', !f.matchedCount && 'quiet'), role: 'button', tabIndex: 0,
              onClick: () => { const node = cardRefs.current[f.id]; if (node) node.scrollIntoView({ block: 'start' }); setFocusFeature(f.id) },
              onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const node = cardRefs.current[f.id]; if (node) node.scrollIntoView({ block: 'start' }); setFocusFeature(f.id) } } },
              h('button', { type: 'button', className: 'pae-com-principleOpen', title: t('com.principles'), onClick: (e) => { e.stopPropagation(); openPrinciple(f.id) } }, '◎'),
              h('span', { className: 'pae-com-featureName' }, h('strong', null, f.english || f.title), f.title && f.title !== f.english ? h('small', null, f.title) : null),
              h('b', null, f.matchedCount ? f.matchedCount + ' 条' : t('com.none'))))))
        const board = h('div', { className: 'pae-com-featureBoard' },
          rows.map((f) => {
            const sel = familySel[f.id] || ''
            const matched = f.matched || []
            const visible = sel ? matched.filter((it) => (it.families || []).includes(sel)) : matched
            return h('div', { key: f.id, className: cx('pae-com-featureCard', focusFeature === f.id && 'active'), ref: (n) => { cardRefs.current[f.id] = n },
              onClick: (e) => { if (e.target.closest('a, button')) return; setActiveFeature(f.id) } },
              h('div', { className: 'pae-com-featureHead' },
                h('div', null, h('h3', null, f.english || f.title), f.title && f.title !== f.english ? h('small', null, f.title) : null),
                f.doc ? h('a', { href: f.doc, target: '_blank', rel: 'noreferrer', onClick: (e) => e.stopPropagation() }, t('com.doc')) : null),
              filterBar(f, (id) => pickFamily(f.id, id)),
              h('div', { className: 'pae-com-daily' },
                h('strong', null, sel ? tf('com.recentDailyOf', { family: sel }) : t('com.recentDaily')),
                !visible.length ? h('p', { className: 'pae-com-empty' }, sel ? t('com.noDailyOf') : t('com.noDaily')) : null,
                visible.slice(0, 12).map((it) => featureEntryEl(it))))
          }))
        return h('div', null,
          h('details', { className: 'pae-com-glossary' },
            h('summary', null, t('com.glossary')),
            h('div', { className: 'pae-com-glossaryGrid' },
              COM_GLOSSARY.map(([term, meaning]) => h('div', { key: term }, h('dt', null, term), h('dd', null, meaning))))),
          h('div', { className: 'pae-com-featureStage' }, index, board))
      }

      const renderFeatureDetail = () => {
        const f = featureItem(activeFeature)
        if (!f) return h(Empty, { text: t('common.empty') })
        const today = (ov.data && ov.data.today) || ''
        const sel = familySel[f.id] || ''
        const matched = (f.matched || []).filter((it) => !sel || (it.families || []).includes(sel))
        const start = today ? comShiftDay(today, -13) : ''
        const recent = matched.filter((it) => !start || (it.day && it.day >= start && it.day <= today))
        const byDay = new Map()
        for (const it of recent) { if (!byDay.has(it.day)) byDay.set(it.day, []); byDay.get(it.day).push(it) }
        const dayKeys = Array.from(byDay.keys()).sort().reverse()
        return h('div', { className: 'pae-com-detail' },
          h('div', { className: 'pae-com-detailHead' },
            h('div', null,
              h('p', { className: 'pae-com-kicker' }, f.english || f.title),
              h('h2', null, f.title || f.english),
              f.english && f.english !== f.title ? h('p', { className: 'pae-com-kicker' }, f.english) : null),
            h('div', { className: 'pae-com-detailActions' },
              h('button', { type: 'button', className: 'pae-com-back', onClick: () => setActiveFeature('') }, t('com.backFeatures')),
              f.doc ? h('a', { className: 'pae-com-link', href: f.doc, target: '_blank', rel: 'noreferrer' }, t('com.officialDoc')) : null)),
          filterBar(f, (id) => pickFamily(f.id, id)),
          !dayKeys.length ? h('p', { className: 'pae-com-empty' }, t('com.noRecent14')) : null,
          dayKeys.map((day) => h('div', { key: day, className: 'pae-com-featureDay' },
            h('h3', null, day === today ? tf('com.detailToday', { day }) : day),
            byDay.get(day).slice(0, 8).map((it) => featureEntryEl(it)),
            byDay.get(day).length > 8 ? h('p', { className: 'pae-com-muted' }, tf('com.moreN', { n: byDay.get(day).length - 8 })) : null)))
      }

      const renderScene = (entry) => {
        if (!entry) return null
        const visual = entry.visual || null
        const title = (visual && visual.title) || entry.sceneTitle || entry.scene || ''
        const hint = (visual && visual.hint) || entry.sceneHint || ''
        const head = h('div', { className: 'pae-com-sceneTop' }, h('strong', null, title), h('span', null, hint))
        // 结构化具名场景（engine 侧由 SCENES 求值解析，纯文本；flow 节点间渲染箭头）
        const flowRow = (items) => h('div', { className: 'pae-com-flowRow' },
          items.map((it, i) => h(React.Fragment, { key: i },
            i > 0 ? h('span', { className: 'pae-com-flowArrow' }, it.arrow || '') : null,
            h('div', { className: cx('pae-com-flowNode', it.tone && ('tone-' + it.tone)) },
              h('b', null, it.label),
              it.sub ? h('small', null, it.sub) : null))))
        if (visual) {
          const body = []
          if (visual.nodes && visual.nodes.length) body.push(flowRow(visual.nodes))
          if (visual.tokens && visual.tokens.length) body.push(h('div', { className: 'pae-com-tokenLine' },
            visual.tokens.map((tk, i) => h('span', { key: i, className: cx('pae-com-token', tk.tone) }, tk.label))))
          if (visual.steps && visual.steps.length) body.push(h('ol', { className: 'pae-com-cpSteps' },
            visual.steps.map((st, i) => h('li', { key: i }, st.title ? h('b', null, st.title) : null, st.text ? h('p', null, st.text) : null))))
          if (visual.caption) body.push(h('p', { className: 'pae-com-caption' }, visual.caption))
          if (body.length) return h('div', { className: 'pae-com-scene' }, head, ...body)
        }
        const nodes = entry.nodes || []
        const parts = entry.parts || []
        const rows = entry.rows || []
        if (nodes.length) {
          return h('div', { className: 'pae-com-scene' }, head,
            h('div', { className: 'pae-com-flowRow' }, nodes.map((node, i) => h(React.Fragment, { key: i },
              i > 0 ? h('span', { className: 'pae-com-flowArrow' }) : null,
              h('div', { className: 'pae-com-flowNode' }, h('b', null, node[0]), node[1] ? h('small', null, node[1]) : null)))))
        }
        if (parts.length) {
          return h('div', { className: 'pae-com-scene' }, head,
            entry.caption ? h('p', { className: 'pae-com-caption' }, entry.caption) : null,
            h('div', { className: 'pae-com-flowRow' }, parts.map((p, i) => h('div', { key: i, className: 'pae-com-flowNode' }, h('b', null, p)))))
        }
        if (rows.length) {
          return h('div', { className: 'pae-com-scene' }, head,
            h('div', { className: 'pae-com-tierCol' }, rows.map((r, i) => h('div', { key: i, className: 'pae-com-tierRow' }, r.map((cell, j) => h('span', { key: j }, cell))))))
        }
        if (entry.from || entry.via || entry.to) {
          return h('div', { className: 'pae-com-scene' }, head,
            h('div', { className: 'pae-com-flowRow' }, [entry.from, entry.via, entry.to].filter(Boolean).map((node, i) => h('div', { key: i, className: 'pae-com-flowNode' }, h('b', null, node)))))
        }
        return h('div', { className: 'pae-com-scene' }, head)
      }
      const supportClass = (cell) => {
        if (cell === '✅') return 'ok'
        if (cell === '🔵') return 'exp'
        if (cell === '🔴') return 'retired'
        if (cell === '🟡') return 'unverified'
        if (cell === '❌') return 'no'
        return ''
      }
      const principleBox = (title, children, tone) => h('div', { className: cx('pae-com-principleBox', tone && ('tone-' + tone)) },
        title ? h('h3', null, title) : null, children)
      const renderPrincipleView = () => {
        if (principle.loading) return h('div', { className: 'pae-empty' }, h(Spin))
        if (principle.error) return h(Err, { message: principle.error, onRetry: () => principleRun(callAction('community.principle', { id: activePrinciple })), retryLabel: t('common.retry') })
        const pd = principle.data
        if (!pd || !pd.feature) return h(Empty, { text: t('common.empty') })
        const f = pd.feature
        const entry = pd.entry || { scene: 'flow', paragraphs: [f.principle].filter(Boolean), nodes: [[f.english || f.title, ''], ['vLLM-Ascend', '按官方实现'], ['昇腾', 'NPU 上执行']] }
        const layout = []
        layout.push(principleBox(t('com.scene'), h('div', { className: 'pae-com-principleStage' }, renderScene(entry))))
        if ((entry.paragraphs || []).length) layout.push(principleBox(t('com.theory'), (entry.paragraphs || []).map((p, i) => h('p', { key: i }, comRich(p)))))
        if ((entry.points || []).length) layout.push(principleBox(t('com.points'), h('ul', { className: 'pae-com-principlePoints' }, (entry.points || []).map((p, i) => h('li', { key: i }, comRich(p)))), 'key'))
        if ((entry.support && entry.support.rows || []).length) {
          const cols = entry.support.columns || []
          layout.push(principleBox(t('com.support'), h('div', null,
            entry.support.note ? h('p', { className: 'pae-com-muted' }, comRich(entry.support.note)) : null,
            h('table', { className: 'pae-com-supportTable' },
              h('thead', null, h('tr', null, cols.map((c, i) => h('th', { key: i }, c)))),
              h('tbody', null, entry.support.rows.map((cells, i) => h('tr', { key: i }, cells.map((cell, j) => h('td', { key: j, className: supportClass(cell) }, cell)))))))))
        }
        if ((entry.example || []).length) layout.push(principleBox(entry.exampleTitle || t('com.example'), h('table', null, entry.example.map((row, i) => h('tr', { key: i }, h('th', null, row[0]), h('td', null, comRich(row[1])))))))
        if (entry.applies) layout.push(principleBox(t('com.applies'), h('p', null, comRich(entry.applies)), 'key'))
        if (entry.code) layout.push(principleBox(t('com.enable'), h('pre', { className: 'pae-com-code' }, entry.code)))
        if ((entry.notes || []).length) layout.push(principleBox(t('com.notes'), (entry.notes || []).map((note, i) => h('div', { key: i, className: 'pae-com-note ' + (note.level || '') },
          h('p', null, comRich(note.text)),
          (note.refs || []).map((ref, j) => h('a', { key: j, className: 'pae-com-refChip', href: ref.url, target: '_blank', rel: 'noreferrer' }, ref.kind + ' #' + ref.n)))), 'warn'))
        layout.push(principleBox(t('com.sources'), h('div', { className: 'pae-com-sources' },
          f.doc ? h('a', { className: 'pae-com-link', href: f.doc, target: '_blank', rel: 'noreferrer' }, t('com.officialFeature')) : null,
          (entry.sources || []).map(([label, href], i) => h('a', { key: i, className: 'pae-com-link', href, target: '_blank', rel: 'noreferrer' }, label)))))
        return h('div', { className: 'pae-com-detail' },
          h('div', { className: 'pae-com-detailHead' },
            h('div', null,
              h('p', { className: 'pae-com-kicker' }, t('com.principleKicker')),
              h('h2', null, f.english || f.title),
              f.title && f.title !== f.english ? h('p', { className: 'pae-com-kicker' }, f.title) : null),
            h('button', { type: 'button', className: 'pae-com-back', onClick: () => setActivePrinciple('') }, t('com.backPrinciple'))),
          h('div', { className: 'pae-com-principleLayout' }, layout))
      }

      // ---- 社区状态（对齐 renderCommunity） ----
      const trendText = (cur, prev) => {
        if (cur == null || prev == null) return ''
        if (cur > prev) return t('com.higher')
        if (cur < prev) return t('com.lower')
        return t('com.flat')
      }
      const renderStatusView = () => {
        if (status.loading) return h('div', { className: 'pae-empty' }, h(Spin))
        if (status.error) return h(Err, { message: status.error, onRetry: loadStatus, retryLabel: t('common.retry') })
        const st = status.data
        if (!st) return h(Empty, { text: t('common.empty') })
        const a = st.activity || {}
        const people = st.people || {}
        const prM = a.prMerged || {}
        const issM = a.issuesOpened || {}
        const month = st.month || ''
        const cell = (title, value, hint) => h('div', { className: 'pae-com-statCell' }, h('span', { className: 'pae-com-statTitle' }, title), h('b', null, String(value == null ? '—' : value)), h('small', null, hint || ''))
        const prBox = h('div', { className: 'pae-com-statbox' }, h('h3', null, t('com.prMergedBox')),
          h('div', { className: 'pae-com-statline' },
            cell(t('com.todayMerged'), prM.day, t('com.todayHint')),
            cell(t('com.weekMerged'), prM.week, trendText(prM.week, a.previousWeekMerges)),
            cell(t('com.monthMerged'), prM.month, month ? tf('com.monthSince', { n: Number(month.slice(5, 7)) }) : '')))
        const issueBox = h('div', { className: 'pae-com-statbox' }, h('h3', null, t('com.issue')),
          h('div', { className: 'pae-com-statline' },
            cell(t('com.todayNew'), issM.day, t('com.todayIssueHint')),
            cell(t('com.weekNew'), issM.week, trendText(issM.week, a.previousWeekIssues)),
            cell(t('com.monthNew'), issM.month, t('com.monthIssueHint'))))
        const chartBars = (series, color) => {
          const chartItems = (series || []).map((x) => ({ label: comShortDay(x.day), value: x.count || 0 }))
          return chartItems.length ? h(VBars, { items: chartItems, heightPx: 120, color }) : h(Empty, { text: t('common.empty') })
        }
        const quick = h('div', { className: 'pae-com-issueLine' },
          (st.issueCategories || []).map((c) => h('button', { key: c.id, type: 'button', onClick: () => setView('issues') },
            h('strong', null, c.name || c.id), h('b', null, String(c.month)), h('small', null, t('com.openLabel') + ' ' + c.open))))
        const nonePeople = () => t('com.nonePeople')
        const foot = h('div', { className: 'pae-com-foot' },
          h('div', { className: 'pae-com-panel' }, h('h3', null, t('com.people')),
            h('p', null, tf('com.peopleStat', { week: people.activeWeek == null ? '—' : people.activeWeek, prev: people.activePrevious == null ? '—' : people.activePrevious })),
            h('p', null, tf('com.joined', { names: (people.joined || []).slice(0, 6).join('、') || nonePeople() })),
            h('p', null, tf('com.quiet', { names: (people.quiet || []).slice(0, 6).join('、') || nonePeople() }))),
          h('div', { className: 'pae-com-panel' }, h('h3', null, t('com.maintainers')),
            h('p', null, t('com.fromCodeowners')),
            h('p', null, (people.maintainers || []).slice(0, 8).map((p) => p.login).join('、') || nonePeople())),
          h('div', { className: 'pae-com-panel' }, h('h3', null, t('com.committers')),
            h('p', null, (people.committers || []).slice(0, 6).map((p) => (p.login || p) + (p.merged != null ? ' ' + p.merged : '')).join('、') || nonePeople())))
        return h('div', null,
          h('div', { className: 'pae-com-statusHead' }, h('h2', null, t('com.status')), st.today ? h('p', null, tf('com.statusHero', { today: st.today })) : null),
          h('div', { className: 'pae-com-pair' }, prBox, issueBox),
          h('div', { className: 'pae-com-charts' },
            h('div', { className: 'pae-com-panel' }, h('h3', null, t('com.chartMerges')), chartBars(a.prDaily, '#2563eb')),
            h('div', { className: 'pae-com-panel' }, h('h3', null, t('com.issueDaily')), chartBars(a.issueDaily, '#9aa8c7'))),
          quick, foot)
      }

      const renderQueryView = () => h(React.Fragment, null,
        h(Card, { title: t('com.title') + ' · ' + t('com.queryTab') },
          h('div', { className: 'pae-row', style: { flexWrap: 'wrap' } },
            h(Field, { label: t('com.model') }, h(TextInput, { value: model, onChange: setModel, placeholder: 'DeepSeek-V4.1 / GLM-5.2 / Qwen3' })),
            h(Field, { label: t('com.feature') }, h(Select, { value: feature, onChange: setFeature, options: features.map((f) => ({ value: f.id, label: f.title + (f.english && f.english !== f.title ? ' / ' + f.english : '') })), placeholder: '选择特性' })),
            h(Field, { label: t('com.category') }, h(Select, { value: category, onChange: setCategory, options: [['bugfix', '修复'], ['feature', '功能'], ['performance', '性能'], ['other', '其他']].map((x) => ({ value: x[0], label: x[1] })), placeholder: '全部' })),
            h(Field, { label: t('com.days') }, h(NumInput, { value: days, onChange: setDays })),
            h(Field, { label: t('com.limit') }, h(NumInput, { value: limit, onChange: setLimit }))),
          h(Btn, { primary: true, onClick: submit, disabled: result.loading }, result.loading ? h(Spin) : t('common.run'))),
        ov.data && ov.data.families ? h(Card, { title: '家族总览 (' + ov.data.modelCount + ' 模型)' },
          ov.data.families.map((fam) => h('div', { key: fam.name, style: { marginBottom: 10 } },
            h('div', { style: { fontSize: 12, fontWeight: 600, color: 'var(--pae-text-2)', marginBottom: 4 } }, fam.name + ' (' + fam.count + ')'),
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
              fam.models.map((mm) => h('button', { key: mm.id, className: 'pae-chip', style: { cursor: 'pointer' }, onClick: () => setModel(mm.name), title: '查询 ' + mm.name }, mm.name))))))
          : ov.loading ? h('div', { className: 'pae-empty' }, h(Spin), ' ', t('common.loading')) : null,
        result.error ? h(Err, { message: result.error, onRetry: submit, retryLabel: t('common.retry') })
          : d && d.error ? h('div', { className: 'pae-note warn' }, d.error)
            : d ? h(React.Fragment, null,
              h(Card, { title: t('com.result') + ' (' + items.length + ')' },
                d.note ? h('div', { className: 'pae-note warn', style: { marginBottom: 8 } }, d.note) : null,
                d.ambiguous ? h('div', { className: 'pae-note warn', style: { marginBottom: 8 } }, '歧义：' + (d.candidates || []).map((c) => c.id || c.name || c.title).join('、')) : null,
                h('div', { className: 'pae-tableScroll' },
                  h('table', { className: 'pae-table' },
                    h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'day'), h('th', null, 'category'), h('th', null, 'title'), h('th', null, 'features'), h('th', null, 'model'))),
                    h('tbody', null, items.map((it) => h('tr', { key: it.number },
                      h('td', null, it.url ? h('a', { href: it.url, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pae-brand)' } }, '#' + it.number) : '#' + it.number),
                      h('td', null, it.day),
                      h('td', null, h('span', { className: 'pae-chip' }, it.categoryName || it.category || '')),
                      h('td', null, it.titleZh || it.title),
                      h('td', null, (it.features || []).map((f) => f.title || f.id).join(', ')),
                      h('td', null, (it.models || []).join(', ')))))))),
              h(Card, { title: t('com.hist'), bodyStyle: { paddingTop: 16 } },
                hist.loading ? h('div', { className: 'pae-empty' }, h(Spin))
                  : histItems.length ? h(React.Fragment, null,
                    h(StackedVBars, { items: histItems, heightPx: 180, aKey: 'merged', bKey: 'open', aColor: '#10b981', bColor: '#94a3b8' }),
                    h('div', { style: { marginTop: 8 } }, h(Legend, { items: [{ label: t('com.merged'), color: '#10b981' }, { label: t('com.open'), color: '#94a3b8' }] })))
                    : h(Empty, { text: t('common.empty') })))
              : result.loading ? h('div', { className: 'pae-empty' }, h(Spin)) : h(Empty, { text: t('common.empty') }))

      const renderBody = () => {
        if (view === 'models') {
          if (activeModel) return renderModelDetail()
          if (ov.loading) return h('div', { className: 'pae-empty' }, h(Spin))
          if (ov.error) return h(Err, { message: ov.error, onRetry: loadOv, retryLabel: t('common.retry') })
          return ov.data ? renderModelStage() : h(Empty, { text: t('common.empty') })
        }
        if (view === 'issues') return renderIssueView()
        if (view === 'features') {
          if (activePrinciple) return renderPrincipleView()
          if (activeFeature) return renderFeatureDetail()
          return renderFeatureOverview()
        }
        if (view === 'status') return renderStatusView()
        return renderQueryView()
      }

      const snapTime = comSnapshotTime(snapMeta && snapMeta.generatedAt)
      return h('div', { className: 'pae-page' },
        h('div', { className: 'pae-com-header' },
          h('div', { className: 'pae-com-headerTop' },
            h('div', { className: 'pae-com-title' }, t('com.boardTitle')),
            h('div', { className: 'pae-com-subtabs' },
              SUBTABS.map((s) => h('button', { key: s.id, type: 'button', className: cx('pae-tab', view === s.id && 'active'), onClick: () => setView(s.id) }, s.label))),
            h('button', { type: 'button', className: 'pae-com-refresh', onClick: refreshSnap, title: t('common.refresh') }, h(IconRefresh), t('com.refreshBoard'))),
          h('div', { className: 'pae-com-snapLine' },
            h('span', { className: 'pae-com-snapTag' }, t('com.snapshotTag')),
            snapTime ? h('span', null, fmt(t('com.snapshotLine'), { time: snapTime })) : h('span', { className: 'pae-com-snapWait' }, t('common.loading')))),
        renderBody())
    }

    // ---------------------------------------------------------------------
    // Tab: Structure
    // ---------------------------------------------------------------------
    function StructureTab({ t, state }) {
      const catalog = (state && state.structure) || []
      const [model, setModel] = React.useState('')
      const [version, setVersion] = React.useState('')
      const [structure, setStructure] = React.useState(null)
      const [structErr, setStructErr] = React.useState(null)
      const [breadcrumb, setBreadcrumb] = React.useState([])
      const [scheme, setScheme] = React.useState(0)
      const [openBk, setOpenBk] = React.useState(null)
      const [cardInfo, cardRun] = useLoad()
      const [searchQ, setSearchQ] = React.useState('')
      const [searchRes, searchRun] = useLoad()
      const [viewMode, setViewMode] = React.useState('graph')
      const [graphScene, setGraphScene] = React.useState(null)
      const [graphSection, setGraphSection] = React.useState(0)
      const [graphErr, setGraphErr] = React.useState(null)
      const [graphSel, setGraphSel] = React.useState(null)
      const [graphOpen, setGraphOpen] = React.useState(null)
      const [graphStack, setGraphStack] = React.useState([])
      const [graphEnd, setGraphEnd] = React.useState(null)
      const [graphFusionRecs, setGraphFusionRecs] = React.useState([])

      const versions = React.useMemo(() => {
        const m = catalog.find((x) => x.id === model)
        return (m && m.versions) || []
      }, [catalog, model])

      React.useEffect(() => { if (catalog.length && !model) setModel(catalog[0].id) }, [catalog, model])
      React.useEffect(() => { if (model && versions.length && !versions.some((v) => v.id === version)) setVersion(versions[0].id) }, [model, versions, version])

      const loadStructure = React.useCallback(() => {
        if (!model) return
        setStructErr(null)
        setBreadcrumb([])
        callAction('structure.structure', { model, version }).then((r) => {
          if (r && r.error) setStructErr(r.error)
          else setStructure(r)
        }).catch((e) => setStructErr(errorMessage(e)))
      }, [model, version])

      React.useEffect(() => { loadStructure() }, [loadStructure])

      const openCard = (name) => { if (model) cardRun(callAction('structure.card', { model, node: name, version })) }
      const doSearch = () => { if (searchQ) searchRun(callAction('structure.search', { model, q: searchQ, version })) }

      const exportStructure = () => {
        if (!structure || !Array.isArray(structure.order)) return
        const rows = []
        const pushStep = (seg, s, order) => {
          if (!s) return
          if (s.parallel) { (s.parallel || []).forEach((br) => (br || []).forEach((x) => pushStep(seg, x, order))); return }
          rows.push([seg, order, KIND_LABEL[s.kind] || s.kind || '', s.name || s.id || '', s.shape || '', s.file || '', s.symbol || '', (s.profile || []).join(' / ')])
        }
        ;(structure.order || []).forEach((seg) => {
          const label = seg.from ? (seg.from === seg.to ? 'L' + seg.from : 'L' + seg.from + '–L' + seg.to) : (seg.name || seg.id || '')
          ;(seg.steps || []).forEach((s, j) => pushStep(label, s, j + 1))
        })
        downloadCsv('structure-' + (structure.id || 'model') + '-' + (structure.version || '') + '.csv',
          ['层段', '顺序', '类型', '名称', '形状', '文件', '函数', 'Profiling'], rows)
      }

      const exportJson = () => {
        if (!structure || !Array.isArray(structure.order)) return
        setStructErr(null); setGraphErr(null)
        // 导出失败用现有错误控件显示，用户可重试（再次点「导出 JSON」）
        const fail = (msg) => {
          const text = (msg ? String(msg) : '导出 JSON 失败') + '（请重试）'
          setStructErr(text)
          setGraphErr(text)
        }
        // 正规序列化在 structure engine 侧（复用 export-structure.js 口径，含显式 kind），面板不再重复实现
        callAction('structure.export', { model, version }).then((doc) => {
          if (!doc || doc.error) { fail(doc && doc.error ? doc.error : '结构文档生成失败'); return }
          // 补全全部 graph 场景（每个层段各一张图）；任一指定图失败（含 null）即中止本次 JSON 写出
          const sections = (doc && doc.sections) || []
          const tasks = sections.map((s, i) => callAction('structure.graph', { model, version, section: i }).catch((e) => ({ error: errorMessage(e) })))
          return Promise.all(tasks).then((scenes) => {
            // findIndex 以包含 null 的缺图（find 命中 null 元素时返回值本身为 null，无法用 if(bad) 判断）
            const badIdx = (scenes || []).findIndex((sc) => !sc || sc.error)
            if (badIdx >= 0) {
              const bad = (scenes || [])[badIdx]
              fail(bad && bad.error ? bad.error : '图场景生成失败')
              return
            }
            const out = Object.assign({}, doc, { graphs: scenes || [], scene: graphScene || null })
            try {
              const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'structure-' + (structure.id || 'model') + '-' + (structure.version || '') + '.json'
              a.click()
              URL.revokeObjectURL(url)
            } catch (e) { fail(errorMessage(e)) }
          })
        }).catch((e) => fail(errorMessage(e)))
      }

      const loadGraph = React.useCallback((sec, end, open, stack, fusionRecs) => {
        if (!model) return
        setGraphErr(null)
        callAction('structure.graph', { model, version, section: sec, end, open, stack }).then((r) => {
          if (r && r.error) setGraphErr(r.error)
          else {
            setGraphScene(r)
            setGraphSection(sec == null ? 0 : Number(sec))
            setGraphEnd(end || null)
            setGraphOpen(open || null)
            setGraphStack(stack || [])
            setGraphFusionRecs(fusionRecs || [])
            setGraphSel(null)
          }
        }).catch((e) => setGraphErr(errorMessage(e)))
      }, [model, version])

      React.useEffect(() => {
        if (viewMode === 'graph' && model && !graphScene) loadGraph(0, null, null, [], [])
      }, [viewMode, model, graphScene, loadGraph])

      // 融合钻取滚动策略：进入内图画布回顶部，返回时恢复父图滚动位置（只作用于本图容器）
      const graphScrollRef = React.useRef(null)
      const scrollStackRef = React.useRef([])
      const scrollSaveRef = React.useRef(0)
      const scrollIntentRef = React.useRef(null) // 'top' | 'restore' | null
      React.useLayoutEffect(() => {
        const el = graphScrollRef.current
        if (!el) return
        const intent = scrollIntentRef.current
        if (intent === 'top') el.scrollTop = 0
        else if (intent === 'restore') el.scrollTop = scrollSaveRef.current
        scrollIntentRef.current = null
      }, [graphScene])

      const onGraphNode = (n) => {
        if (!n || n.kind === 'label' || n.kind === 'plus') return
        setGraphSel(n)
        if (n.inner) {
          const el = graphScrollRef.current
          scrollStackRef.current.push(el ? el.scrollTop : 0)
          scrollIntentRef.current = 'top'
          if (graphOpen) loadGraph(graphSection, null, graphOpen, graphStack.concat(n.recId), graphFusionRecs.concat(n))
          else loadGraph(graphSection, null, { modId: n.modId, id: n.recId }, [], [n])
        }
      }
      const graphBack = () => {
        const saved = scrollStackRef.current.length ? scrollStackRef.current.pop() : null
        if (saved != null) { scrollSaveRef.current = saved; scrollIntentRef.current = 'restore' }
        if (graphOpen && graphStack.length) loadGraph(graphSection, null, graphOpen, graphStack.slice(0, -1), graphFusionRecs.slice(0, -1))
        else if (graphOpen) loadGraph(graphSection, null, null, [], [])
        else if (graphEnd) loadGraph(graphSection, null, null, [], [])
      }
      const resetGraph = () => { setGraphScene(null); setGraphSection(0); setGraphStack([]); setGraphOpen(null); setGraphEnd(null); setGraphSel(null); setGraphFusionRecs([]); scrollStackRef.current = []; scrollIntentRef.current = null }

      const kColors = KIND_PALETTES[scheme % KIND_PALETTES.length]
      const bookendsByKey = {}
      if (structure && Array.isArray(structure.order)) structure.order.forEach((o) => { if (o && !o.from) bookendsByKey[o.id] = o })

      const renderSteps = (steps, depth) => (steps || []).map((s, i) => {
        if (s.parallel) {
          return h('div', { key: i, style: { display: 'flex', gap: 8, alignItems: 'stretch' } },
            (s.parallel || []).map((branch, bi) => h('div', { key: bi, className: 'pae-branch' },
              h('div', { className: 'pae-branchTitle' }, '并行分支 ' + (bi + 1)),
              renderSteps(branch, depth + 1))))
        }
        const kind = s.kind || ''
        const isFusion = kind === 'fusion' || (s.inner && s.inner.length)
        return h('div', { key: i, className: cx('pae-node', isFusion && 'fusion'), onClick: () => (isFusion ? setBreadcrumb((b) => b.concat(s)) : openCard(s.name)), title: s.name },
          h('div', { className: 'pae-nodeName' },
            kind ? h('span', { className: 'pae-sw', style: { background: kColors[kind] || '#94a3b8' } }) : null, s.name || s.id),
          h('div', { className: 'pae-nodeMeta' }, (s.profile || []).join(' / ') || (kind ? (KIND_LABEL[kind] || kind) : '') + (isFusion ? ' ▸ ' + (s.inner || []).length : '')))
      })

      const crumbs = breadcrumb.slice()
      const current = crumbs.length ? crumbs[crumbs.length - 1] : null

      if (viewMode === 'graph') {
        const sections = (structure && structure.sections) || []
        const headBk = (structure && structure.bookends && structure.bookends.head) || []
        const tailBk = (structure && structure.bookends && structure.bookends.tail) || []
        const sceneKind = graphScene ? graphScene.kind : 'section'
        const isFusion = !!graphOpen
        const isBook = !!graphEnd
        const sec = sections[graphSection] || null
        const headTitle = sceneKind === 'section'
          ? ('L' + ((sec ? sec.from : 0) + 1) + '–L' + ((sec ? sec.to : 0) + 1) + ' 同构')
          : (graphScene ? graphScene.title || '' : '')
        const headNote = sceneKind === 'section'
          ? (sec ? (sec.title + (sec.note ? ' · ' + sec.note : '')) : '')
          : sceneKind === 'fusion'
            ? t('struct.fusionNote')
            : (graphScene ? graphScene.note || '' : '')
        const webPal = (scheme % KIND_PALETTES.length) === 0
        const legendItems = ['tensor', 'weight', 'op', 'fusion', 'cache'].map((k) => ({
          label: STRUCT_KIND[k],
          color: webPal ? ('var(--pae-struct-' + k + '-swatch)') : (KIND_PALETTES[scheme % KIND_PALETTES.length][k] || '#94a3b8'),
        }))
        const openedFusionNode = graphFusionRecs.length ? graphFusionRecs[graphFusionRecs.length - 1] : null
        const renderNodeDetail = (node) => {
          if (!node) return null
          const kindName = KIND_LABEL[node.kind] || node.kind || ''
          return h('div', { key: node.id || node.recId || node.name },
            h('div', { className: 'pae-sideHead' },
              h('div', { className: 'pae-sideName' }, node.name || node.recId || ''),
              kindName ? h('span', { className: 'pae-sideKind' }, kindName) : null),
            node.shape ? h('div', { className: 'pae-sideShape' }, node.shape) : null,
            node.shapeTerms && node.shapeTerms.length ? h('table', { className: 'pae-terms' },
              h('caption', null, t('struct.shape')),
              h('tbody', null, node.shapeTerms.map((x, i) => h('tr', { key: i }, h('th', null, x.key), h('td', null, x.text))))) : null,
            h('table', { className: 'pae-src' },
              h('caption', null, t('struct.code')),
              h('tbody', null,
                h('tr', null, h('th', null, t('struct.file')), h('td', null, node.file || '—')),
                h('tr', null, h('th', null, t('struct.func')), h('td', null, node.symbol || '—')))),
            node.profile && node.profile.length ? h('div', { className: 'pae-profiles' },
              h('div', { className: 'pae-profilesLabel' }, t('struct.prof')),
              h('ol', null, node.profile.map((p, i) => h('li', { key: i }, h('span', { className: 'pae-profIdx' }, String(i + 1)), h('code', null, p))))) : null,
            node.detail ? h('div', { className: 'pae-sideNote' },
              h('div', { className: 'pae-sideNoteLabel' }, t('struct.noteLabel')), node.detail) : null)
        }
        const renderDetail = () => {
          if (graphSel) {
            if (graphSel.peers && graphSel.peers.length > 1) {
              return h('div', null,
                h('div', { className: 'pae-sideLead' }, t('struct.peers')),
                graphSel.peers.map((p) => renderNodeDetail(p)))
            }
            return renderNodeDetail(graphSel)
          }
          if (isFusion) {
            if (openedFusionNode) return renderNodeDetail(openedFusionNode)
            return h('div', { className: 'pae-emptySide' }, t('struct.fusionHint'))
          }
          if (isBook && graphScene) {
            const ops = (graphScene.nodes || []).filter((x) => x.kind === 'op').map((x) => x.name).filter(Boolean)
            return h('div', null,
              h('div', { className: 'pae-sideName' }, graphScene.title || ''),
              headNote ? h('div', { className: 'pae-sideLead' }, headNote) : null,
              ops.length ? h('div', { className: 'pae-ops' }, ops.map((o, i) => h('span', { key: i, className: 'pae-opChip' }, o))) : null)
          }
          return h('div', { className: 'pae-emptySide' }, t('struct.selectHint'))
        }
        return h('div', { className: 'pae-page' },
          h(Card, { title: t('struct.title'), right: h('div', { className: 'pae-row' },
            h(Btn, { ghost: true, onClick: () => setViewMode('path') }, t('struct.path2')),
            h(Btn, { ghost: true, onClick: exportStructure }, t('struct.exportCsv')),
            h(Btn, { ghost: true, onClick: exportJson }, t('struct.exportJson')),
            h(Btn, { ghost: true, onClick: () => setScheme((s) => s + 1), title: '配色切换' }, '配色 ' + ((scheme % KIND_PALETTES.length) + 1))) },
            h('div', { className: 'pae-row', style: { flexWrap: 'wrap' } },
              h(Field, { label: t('struct.model') }, h(Select, { value: model, onChange: (v) => { setModel(v); resetGraph() }, options: catalog.map((m) => ({ value: m.id, label: m.label })) })),
              h(Field, { label: t('struct.version') }, h(Select, { value: version, onChange: (v) => { setVersion(v); resetGraph() }, options: versions.map((v) => ({ value: v.id, label: v.id })) })))),
          graphErr ? h('div', { className: 'pae-note error' }, fmt(t('common.error'), { message: graphErr })) : null,
          h('div', { className: 'pae-pipe' },
            headBk.map((b, i) => h(React.Fragment, { key: 'hb' + i },
              h('button', { className: cx('pae-spill', graphEnd === b.id && 'on'), onClick: () => loadGraph(0, b.id, null, [], []), title: b.label }, h('b', null, b.label)),
              h('span', { className: 'pae-chev' }, '›'))),
            sections.map((s, i) => h(React.Fragment, { key: 'sec' + i },
              h('button', { className: cx('pae-spill', !graphEnd && graphSection === i && 'on'), onClick: () => loadGraph(i, null, null, [], []), title: s.title }, h('b', null, 'L' + (s.from + 1) + '–L' + (s.to + 1))),
              h('span', { className: 'pae-chev' }, '›'))),
            tailBk.map((b, i) => h(React.Fragment, { key: 'tb' + i },
              i ? h('span', { className: 'pae-chev' }, '›') : null,
              h('button', { className: cx('pae-spill', graphEnd === b.id && 'on'), onClick: () => loadGraph(0, b.id, null, [], []), title: b.label }, h('b', null, b.label))))),
          graphScene ? h('div', { className: 'pae-structWork' },
            h('div', { className: 'pae-structStage' },
              h('div', { className: 'pae-ghead' },
                h('div', null,
                  isFusion ? h('button', { className: 'pae-back', onClick: graphBack }, '‹ ' + t('common.back')) : null,
                  h('div', { className: 'pae-gheadTitle' }, headTitle),
                  headNote ? h('div', { className: 'pae-gheadNote' }, headNote) : null,
                  graphScene.remark ? h('div', { className: 'pae-gheadNote' }, graphScene.remark) : null),
                h(Legend, { items: legendItems })),
              h(X6Graph, { scene: graphScene, scheme, onNode: onGraphNode, selected: graphSel && graphSel.id, scrollRef: graphScrollRef })),
            h('div', { className: 'pae-structSide' }, renderDetail()))
            : h(Empty, { text: t('common.empty') }))
      }

      return h('div', { className: 'pae-page' },
        h(Card, { title: t('struct.title'), right: h('div', { className: 'pae-row' },
          h(Btn, { ghost: true, onClick: () => setViewMode('graph') }, t('struct.graph')),
          h(Btn, { ghost: true, onClick: exportStructure }, t('struct.exportCsv')),
          h(Btn, { ghost: true, onClick: exportJson }, t('struct.exportJson')),
          h(Btn, { ghost: true, onClick: () => setScheme((s) => s + 1), title: '配色切换' }, '配色 ' + ((scheme % KIND_PALETTES.length) + 1))) },
          h('div', { className: 'pae-row' },
            h(Field, { label: t('struct.model') }, h(Select, { value: model, onChange: setModel, options: catalog.map((m) => ({ value: m.id, label: m.label + ' (' + m.layerCount + 'L)' })) })),
            h(Field, { label: t('struct.version') }, h(Select, { value: version, onChange: setVersion, options: versions.map((v) => ({ value: v.id, label: v.id })) }))),
          h('div', { className: 'pae-row' },
            h(Field, { label: t('common.search') }, h(TextInput, { value: searchQ, onChange: setSearchQ, placeholder: '算子名 / symbol / profile 子串' })),
            h(Btn, { onClick: doSearch, disabled: !searchQ || searchRes.loading }, searchRes.loading ? h(Spin) : t('common.search')))),
        structErr ? h('div', { className: 'pae-note error' }, fmt(t('common.error'), { message: structErr })) : null,
        h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 340px', gap: 14, alignItems: 'start' } },
          h(Card, { title: t('struct.path') + (structure ? ' · ' + structure.label + ' v' + structure.version : '') },
            crumbs.length ? h('div', { className: 'pae-breadcrumb', style: { marginBottom: 8 } },
              h(Btn, { ghost: true, onClick: () => setBreadcrumb((b) => b.slice(0, -1)) }, h(IconBack), t('common.back')),
              crumbs.map((c, i) => h('span', { key: i, className: 'pae-chip' }, c.name)))
              : h('div', { className: 'pae-note', style: { marginBottom: 8 } }, t('struct.drill')),
            current ? h('div', { className: 'pae-flow' }, renderSteps(current.inner || [], 0))
              : structure ? h('div', { className: 'pae-flow' },
                (structure.bookends && structure.bookends.head || []).map((b, i) => h('div', { key: 'h' + i },
                  h('div', { className: 'pae-flowRow' }, h('button', { className: 'pae-chip', style: { cursor: 'pointer', background: 'transparent', fontFamily: 'inherit' }, onClick: () => setOpenBk((x) => x === b.id ? null : b.id), title: b.label }, b.label), h('span', { className: 'pae-flowArrow' }, '→')),
                  openBk === b.id && bookendsByKey[b.id] ? h('div', { className: 'pae-graphCard', style: { marginTop: 6 } }, h('div', { className: 'pae-flow' }, renderSteps(bookendsByKey[b.id].steps || [], 0))) : null)),
                structure.recipes ? structure.recipes.map((r, ri) => h('div', { key: ri, className: 'pae-graphCard' },
                  h('div', { className: 'pae-graphTitle' }, '层 ' + r.ranges.join(', ') + ' · ' + r.attn + ' + ' + r.mlp + (r.engram ? ' · engram' : '')),
                  h('div', { className: 'pae-flow' }, renderSteps(r.steps, 0)))) : null,
                (structure.bookends && structure.bookends.tail || []).map((b, i) => h('div', { key: 't' + i },
                  h('div', { className: 'pae-flowRow' }, h('span', { className: 'pae-flowArrow' }, '→'), h('button', { className: 'pae-chip', style: { cursor: 'pointer', background: 'transparent', fontFamily: 'inherit' }, onClick: () => setOpenBk((x) => x === b.id ? null : b.id), title: b.label }, b.label)),
                  openBk === b.id && bookendsByKey[b.id] ? h('div', { className: 'pae-graphCard', style: { marginTop: 6 } }, h('div', { className: 'pae-flow' }, renderSteps(bookendsByKey[b.id].steps || [], 0))) : null)))
                : h(Empty, { text: t('common.empty') })),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 14 } },
            searchRes.data && searchRes.data.matches ? h(Card, { title: t('common.search') + ' (' + searchRes.data.count + ')' },
              h('div', { className: 'pae-tableScroll', style: { maxHeight: 320 } },
                h('table', { className: 'pae-table' },
                  h('tbody', null, searchRes.data.matches.map((m, i) => h('tr', { key: i, style: { cursor: 'pointer' }, onClick: () => openCard(m.id) },
                    h('td', null, h('span', { className: 'pae-sw', style: { background: kColors[m.kind] || '#94a3b8', marginRight: 5 } }), m.name),
                    h('td', null, m.module),
                    h('td', { className: 'pae-num' }, m.depth ? '深' + m.depth : '')))))))
              : null,
            cardInfo.loading ? h(Card, { title: t('struct.detail') }, h('div', { className: 'pae-empty' }, h(Spin)))
              : cardInfo.data && cardInfo.data.matches ? h(Card, { title: t('struct.detail') + ' · ' + (cardInfo.data.node || '') },
                cardInfo.data.matches.map((m, i) => h('div', { key: i, style: { marginBottom: 12 } },
                  h('div', { style: { fontWeight: 600, marginBottom: 4 } }, h('span', { className: 'pae-sw', style: { background: kColors[m.kind] || '#94a3b8', marginRight: 5 } }), m.name),
                  m.module ? h('div', { style: { fontSize: 12, color: 'var(--pae-text-2)' } }, t('struct.kind') + ': ' + m.kind + ' · module: ' + m.module + (m.parentFusion ? ' · in ' + m.parentFusion : '')) : null,
                  m.shape ? h('div', { style: { fontSize: 12 } }, t('struct.shape') + ': ' + m.shape) : null,
                  (m.file || m.symbol) ? h('div', { style: { fontSize: 12 } }, t('struct.code') + ': ' + m.file + ' :: ' + m.symbol) : null,
                  m.profile && m.profile.length ? h('div', { style: { fontSize: 12 } }, t('struct.prof') + ': ' + m.profile.join(' / ')) : null,
                  m.shapeTerms && m.shapeTerms.length ? h('div', { style: { fontSize: 12 } }, t('struct.symbol') + ': ' + m.shapeTerms.map((x) => x.key + '=' + x.text).join('；')) : null,
                  m.detail ? h('div', { style: { fontSize: 12, color: 'var(--pae-text-2)' } }, m.detail) : null,
                  i < cardInfo.data.matches.length - 1 ? h('hr', { style: { border: 'none', borderTop: '1px solid var(--pae-border)', margin: '8px 0' } }) : null)))
                : h(Card, { title: t('struct.detail') }, h(Empty, { text: t('common.empty') })))))
    }

    // ---------------------------------------------------------------------
    // Tab: Workbench（数据组统一管理，对齐网页 #home）
    // ---------------------------------------------------------------------
    const WB_SOURCE_DEFS = [
      { key: 'profiling', labelKey: 'wb.srcProfiling', shortKey: 'wb.shortProfiling', hintKey: 'wb.profDirHint', dir: true, accept: null },
      { key: 'log', labelKey: 'wb.srcLog', shortKey: 'wb.shortLog', hintKey: 'wb.logHint', dir: false, accept: '.log,.txt' },
      { key: 'plot', labelKey: 'wb.srcPlot', shortKey: 'wb.shortPlot', hintKey: 'wb.plotHint', dir: false, accept: '.html,.htm' },
      { key: 'stats', labelKey: 'wb.srcStats', shortKey: 'wb.shortStats', hintKey: 'wb.statsHint', dir: false, accept: '.txt,.log,.md,.markdown,.csv' },
      { key: 'host', labelKey: 'wb.srcHost', shortKey: 'wb.shortHost', hintKey: 'wb.hostHint', dir: false, accept: null },
    ]
    const WB_MODULES = [
      { key: 'profiling', cls: '', iconKey: 'wb.cardProfIcon', badgeKey: 'wb.cardProfBadge', nameKey: 'wb.cardProfName', descKey: 'wb.cardProfDesc' },
      { key: 'memory', cls: 'mem', iconKey: 'wb.cardMemIcon', badgeKey: 'wb.cardMemBadge', nameKey: 'wb.cardMemName', descKey: 'wb.cardMemDesc' },
      { key: 'scheduler', cls: 'sched', iconKey: 'wb.cardSchedIcon', badgeKey: 'wb.cardSchedBadge', nameKey: 'wb.cardSchedName', descKey: 'wb.cardSchedDesc' },
      { key: 'structure', cls: 'path', iconKey: 'wb.cardStructIcon', badgeKey: 'wb.cardStructBadge', nameKey: 'wb.cardStructName', descKey: 'wb.cardStructDesc' },
      { key: 'community', cls: 'daily', iconKey: 'wb.cardCommunityIcon', badgeKey: 'wb.cardCommunityBadge', nameKey: 'wb.cardCommunityName', descKey: 'wb.cardCommunityDesc' },
      { key: 'host', cls: 'host', iconKey: 'wb.cardHostIcon', badgeKey: 'wb.cardHostBadge', nameKey: 'wb.cardHostName', descKey: 'wb.cardHostDesc' },
    ]
    function wbSourceRows(sources) {
      const s = sources || {}
      const rows = []
      if (s.profilingDir) rows.push({ id: 'profiling', shortKey: 'wb.shortProfiling', path: s.profilingDir })
      if (s.schedLog) rows.push({ id: 'log', shortKey: 'wb.shortLog', path: s.schedLog })
      if (s.schedLogP) rows.push({ id: 'logP', shortKey: 'wb.shortLogP', path: s.schedLogP })
      if (s.schedLogD) rows.push({ id: 'logD', shortKey: 'wb.shortLogD', path: s.schedLogD })
      if (s.schedPlot) rows.push({ id: 'plot', shortKey: 'wb.shortPlot', path: s.schedPlot })
      if (s.schedStats) rows.push({ id: 'stats', shortKey: 'wb.shortStats', path: s.schedStats })
      if (s.hostFile) rows.push({ id: 'host', shortKey: 'wb.shortHost', path: s.hostFile })
      return rows
    }
    function wbSourceFilled(sources, key) {
      const s = sources || {}
      if (key === 'profiling') return !!s.profilingDir
      if (key === 'log') return !!(s.schedLog || s.schedLogP || s.schedLogD)
      if (key === 'plot') return !!s.schedPlot
      if (key === 'stats') return !!s.schedStats
      if (key === 'host') return !!s.hostFile
      return false
    }

    function WbModal({ t, title, children, onClose, width }) {
      return h('div', { className: 'pae-wbModal' },
        h('div', { className: 'pae-wbModalBack', onClick: onClose }),
        h('div', { className: 'pae-wbModalBox', role: 'dialog', 'aria-modal': 'true', style: width ? { width } : undefined },
          h('h3', null, title),
          children))
    }

    function WbRenameDialog({ t, rec, enqueue, reload, onSaved, onClose }) {
      const [name, setName] = React.useState(rec.name || '')
      const [err, setErr] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const save = () => {
        const v = String(name || '').trim()
        if (!v) { setErr(t('wb.renameEmpty')); return }
        setErr(''); setBusy(true)
        enqueue(() => callAction('group.rename', { id: rec.id, name: v }).then((r) => {
          if (r && r.error) throw new Error(String(r.error))
          return reload()
        })).then(() => onSaved()).catch((e) => { setBusy(false); setErr(errorMessage(e)) })
      }
      return h(WbModal, { t, title: t('wb.renameTitle'), onClose: busy ? undefined : onClose },
        h('input', { className: 'pae-input', value: name, autoFocus: true, maxLength: 40, placeholder: t('wb.renamePlaceholder'), onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); save() } } }),
        err ? h('div', { className: 'pae-wbErr', style: { marginTop: 8 } }, err) : null,
        h('div', { className: 'pae-wbActions' },
          h(Btn, { onClick: onClose, disabled: busy }, t('wb.cancel')),
          h(Btn, { primary: true, onClick: save, disabled: busy }, busy ? h(Spin) : t('wb.save'))))
    }

    function WbDeleteDialog({ t, rec, enqueue, reload, onSaved, onClose }) {
      const [err, setErr] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const del = () => {
        setErr(''); setBusy(true)
        enqueue(() => callAction('group.remove', { id: rec.id }).then((r) => {
          if (r && r.error) throw new Error(String(r.error))
          return reload()
        })).then(() => onSaved()).catch((e) => { setBusy(false); setErr(errorMessage(e)) })
      }
      return h(WbModal, { t, title: t('wb.deleteTitle'), onClose: busy ? undefined : onClose },
        h('p', null, fmt(t('wb.deleteText'), { name: rec.name || rec.id })),
        err ? h('div', { className: 'pae-wbErr', style: { marginBottom: 8 } }, err) : null,
        h('div', { className: 'pae-wbActions' },
          h(Btn, { onClick: onClose, disabled: busy }, t('wb.cancel')),
          h('button', { className: 'pae-btn danger', onClick: del, disabled: busy }, busy ? h(Spin) : t('wb.delete'))))
    }

    function WbRemoveDialog({ t, rec, row, enqueue, reload, onSaved, onClose }) {
      const [err, setErr] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const doRemove = () => {
        setErr(''); setBusy(true)
        const s = (rec && rec.sources) || {}
        const steps = []
        if (row.id === 'log') {
          // 只移除当前可见的混部日志与模式标记，另一模式已挂的 P/D 引用保留
          steps.push({ source: 'sched_log', path: null }, { source: 'pd_mode', path: null })
        } else if (row.id === 'logP') {
          steps.push({ source: 'sched_log_p', path: null })
          if (!s.schedLogD) steps.push({ source: 'pd_mode', path: null })
        } else if (row.id === 'logD') {
          steps.push({ source: 'sched_log_d', path: null })
          if (!s.schedLogP) steps.push({ source: 'pd_mode', path: null })
        } else {
          const map = { profiling: 'profiling_dir', plot: 'sched_plot', stats: 'sched_stats', host: 'host_file' }
          steps.push({ source: map[row.id], path: null })
        }
        enqueue(async () => {
          for (const st of steps) {
            const r = await callAction('group.mount', Object.assign({ groupId: rec.id }, st))
            if (r && r.error) throw new Error(String(r.error))
          }
          await reload()
        }).then(() => onSaved()).catch((e) => { setBusy(false); setErr(errorMessage(e)) })
      }
      const label = row.shortKey ? t(row.shortKey) : (row.id || '')
      return h(WbModal, { t, title: t('wb.removeSourceTitle'), onClose: busy ? undefined : onClose },
        h('p', null, fmt(t('wb.removeSourceText'), { label, name: baseName(row.path) })),
        err ? h('div', { className: 'pae-wbErr', style: { marginBottom: 8 } }, err) : null,
        h('div', { className: 'pae-wbActions' },
          h(Btn, { onClick: onClose, disabled: busy }, t('wb.cancel')),
          h(Btn, { onClick: doRemove, disabled: busy, title: t('wb.remove') }, busy ? h(Spin) : t('wb.remove'))))
    }

    function WbPickDialog({ t, rec, src, enqueue, reload, onSaved, onClose }) {
      const s0 = (rec && rec.sources) || {}
      const initPicked = () => {
        const base = {}
        if (src.key === 'profiling' && s0.profilingDir) base.dir = { path: s0.profilingDir, name: baseName(s0.profilingDir) }
        if (src.key === 'log') {
          if (s0.schedLog) base.log = { path: s0.schedLog, name: baseName(s0.schedLog) }
          if (s0.schedLogP) base.logP = { path: s0.schedLogP, name: baseName(s0.schedLogP) }
          if (s0.schedLogD) base.logD = { path: s0.schedLogD, name: baseName(s0.schedLogD) }
        }
        if (['plot', 'stats', 'host'].indexOf(src.key) >= 0) {
          const map = { plot: 'schedPlot', stats: 'schedStats', host: 'hostFile' }
          const p = s0[map[src.key]]
          if (p) base.file = { path: p, name: baseName(p) }
        }
        return base
      }
      const [pdMode, setPdMode] = React.useState(src.key === 'log' ? (s0.pdMode === 'disagg' ? 'disagg' : 'colocated') : 'colocated')
      const [picked, setPicked] = React.useState(initPicked)
      const [manualSlot, setManualSlot] = React.useState(null)
      const [inputVal, setInputVal] = React.useState('')
      const [err, setErr] = React.useState('')
      const [ok, setOk] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const seqRef = React.useRef(0)
      const lastPickRef = React.useRef('')

      const hostPathOf = (f) => {
        try {
          const api = typeof window !== 'undefined' && window.__DSH_HOST_PATHS__
          if (f && api && typeof api.pathFor === 'function') {
            const p = api.pathFor(f)
            if (p && typeof p === 'string' && p.trim()) return p
          }
        } catch (e) { /* fall through */ }
        return null
      }
      // webkitRelativePath 形如「所选根目录/子目录/文件」，剥掉除根目录外的后缀恢复根路径
      const dirRootOf = (f, p) => {
        const rel = f && f.webkitRelativePath ? String(f.webkitRelativePath) : ''
        if (!rel) return null
        const parts = rel.split('/')
        if (parts.length < 2) return null
        let root = p
        for (let i = 0; i < parts.length - 1; i++) {
          const idx = Math.max(root.lastIndexOf('\\'), root.lastIndexOf('/'))
          if (idx <= 0) return null
          root = root.slice(0, idx)
        }
        return root
      }
      const sanitizeMsg = (msg) => {
        let s = String(msg || '')
        const rep = (p, nm) => { if (p && nm && p !== nm && s.indexOf(p) >= 0) s = s.split(p).join(nm) }
        rep(picked.dir && picked.dir.path, picked.dir && picked.dir.name)
        rep(picked.file && picked.file.path, picked.file && picked.file.name)
        rep(picked.log && picked.log.path, picked.log && picked.log.name)
        rep(picked.logP && picked.logP.path, picked.logP && picked.logP.name)
        rep(picked.logD && picked.logD.path, picked.logD && picked.logD.name)
        return s
      }
      const pick = (slot, opts) => {
        const input = document.createElement('input')
        input.type = 'file'
        if (opts.dir) input.setAttribute('webkitdirectory', '')
        if (opts.accept) input.accept = opts.accept
        input.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;'
        document.body.appendChild(input)
        const clean = () => { try { input.remove() } catch (e) {} }
        input.addEventListener('change', () => {
          const f = input.files && input.files[0]
          clean()
          if (!f) return
          const p = hostPathOf(f)
          if (!p) { setErr(t('wb.pathFail')); setManualSlot(slot); setInputVal(''); return }
          const path = opts.dir ? dirRootOf(f, p) : p
          if (!path) { setErr(t('wb.pathFail')); setManualSlot(slot); setInputVal(''); return }
          lastPickRef.current = opts.dir ? baseName(path) : f.name
          setErr(''); setOk('')
          // 目录标签用所选根目录的基名，不是首个文件的名字
          setPicked((prev) => Object.assign({}, prev, { [slot]: { path, name: opts.dir ? baseName(path) : f.name } }))
        })
        try { if (typeof input.showPicker === 'function') input.showPicker(); else input.click() }
        catch (e) { try { input.click() } catch (e2) {} }
      }
      const useManual = (slot) => {
        const v = String(inputVal || '').trim()
        if (!v) { setErr(t('wb.fileNeeded')); return }
        lastPickRef.current = baseName(v)
        setErr(''); setOk('')
        setPicked((prev) => Object.assign({}, prev, { [slot]: { path: v, name: baseName(v) } }))
        setManualSlot(null)
      }
      const toggleManual = (slot) => {
        setManualSlot((prev) => (prev === slot ? null : slot))
        setInputVal((picked[slot] && picked[slot].path) || '')
        setErr('')
      }
      const pickedName = (slot) => (picked[slot] && picked[slot].name) || ''

      const doSave = () => {
        if (busy) return
        setErr(''); setOk(''); setBusy(true)
        const token = ++seqRef.current
        const target = rec.id
        const run = async () => {
          if (src.key === 'profiling') {
            const p = picked.dir && picked.dir.path
            if (!p) throw new Error(t('wb.fileNeeded'))
            const r = await callAction('profiling.mount', { dir: p, groupId: target })
            if (r && r.error) throw new Error(String(r.error))
          } else if (src.key === 'log') {
            // 服务化日志走后端整组原子写：按模式校验选中侧，保留另一模式已挂引用
            if (pdMode === 'disagg') {
              const pp = picked.logP && picked.logP.path
              const dd = picked.logD && picked.logD.path
              if (!pp || !dd) throw new Error(t('wb.fileNeeded'))
              const r = await callAction('workbench.mountLog', { groupId: target, pdMode: 'disagg', logP: pp, logD: dd })
              if (r && r.error) throw new Error(String(r.error))
            } else {
              const p = picked.log && picked.log.path
              if (!p) throw new Error(t('wb.fileNeeded'))
              const r = await callAction('workbench.mountLog', { groupId: target, pdMode: 'colocated', log: p })
              if (r && r.error) throw new Error(String(r.error))
            }
          } else {
            const p = picked.file && picked.file.path
            if (!p) throw new Error(t('wb.fileNeeded'))
            const map = { plot: 'sched_plot', stats: 'sched_stats', host: 'host_file' }
            const r = await callAction('workbench.mount', { groupId: target, source: map[src.key], path: p })
            if (r && r.error) throw new Error(String(r.error))
          }
          await reload()
        }
        enqueue(run).then(() => {
          if (seqRef.current !== token) return
          setBusy(false); onSaved()
        }).catch((e) => {
          if (seqRef.current !== token) return
          setBusy(false)
          const name = lastPickRef.current
          const msg = sanitizeMsg(errorMessage(e))
          // 后端消息已含「文件名」时不再重复拼前缀
          setErr(name && msg.indexOf('「') < 0 ? fmt(t('wb.importFail'), { name, message: msg }) : msg)
        })
      }

      const def = WB_SOURCE_DEFS.find((d) => d.key === src.key) || WB_SOURCE_DEFS[0]
      const slotLabel = (slot) => {
        if (slot === 'dir') return t('wb.srcProfiling')
        if (slot === 'logP') return t('wb.logP')
        if (slot === 'logD') return t('wb.logD')
        if (slot === 'log') return t('wb.srcLog')
        return t(def.labelKey)
      }
      const seg = (mode, label) => h('label', { className: cx(pdMode === mode && 'on') },
        h('input', { type: 'radio', name: 'wb-pd', checked: pdMode === mode, onChange: () => { setPdMode(mode); setErr(''); setOk('') } }),
        label)
      const pickRow = (slot, label, name, opts) => h('div', { className: 'pae-wbPickRow' },
        h('span', { className: 'pae-wbPickName' }, name ? fmt(t('wb.picked'), { name }) : label),
        h(Btn, { onClick: () => pick(slot, opts), disabled: busy }, t('wb.selectFile')),
        h(Btn, { ghost: true, onClick: () => toggleManual(slot), disabled: busy }, t('wb.manualToggle')))
      const pickRowDir = (slot, label, name) => h('div', { className: 'pae-wbPickRow' },
        h('span', { className: 'pae-wbPickName' }, name ? fmt(t('wb.pickedDir'), { name }) : label),
        h(Btn, { onClick: () => pick(slot, { dir: true, accept: null }), disabled: busy }, t('wb.selectDir')),
        h(Btn, { ghost: true, onClick: () => toggleManual(slot), disabled: busy }, t('wb.manualToggle')))

      let body = null
      if (src.key === 'profiling') {
        body = h(React.Fragment, null,
          h('p', null, t(def.hintKey)),
          pickRowDir('dir', t('wb.srcProfiling'), pickedName('dir')))
      } else if (src.key === 'log') {
        body = h(React.Fragment, null,
          h('div', { className: 'pae-wbSeg' }, seg('colocated', t('wb.pdColocated')), seg('disagg', t('wb.pdDisagg'))),
          pdMode === 'disagg'
            ? h(React.Fragment, null,
                h('p', null, t('wb.pdDisHint')),
                pickRow('logP', t('wb.logP'), pickedName('logP'), { dir: false, accept: def.accept }),
                pickRow('logD', t('wb.logD'), pickedName('logD'), { dir: false, accept: def.accept }))
            : h(React.Fragment, null,
                h('p', null, t('wb.pdColHint')),
                pickRow('log', t('wb.srcLog'), pickedName('log'), { dir: false, accept: def.accept })))
      } else {
        body = h(React.Fragment, null,
          h('p', null, t(def.hintKey)),
          pickRow('file', t(def.labelKey), pickedName('file'), { dir: false, accept: def.accept }))
      }

      const hasLog = !!(s0.schedLog || s0.schedLogP || s0.schedLogD)
      const title = src.key === 'log' && hasLog ? t('wb.logConfigTitle') + ' · ' + (rec.name || rec.id) : t('wb.addSourceTitle') + ' · ' + (rec.name || rec.id)

      return h(WbModal, { t, title, onClose: busy ? undefined : onClose },
        h('div', { className: 'pae-wbPick' },
          body,
          manualSlot ? h('div', { className: 'pae-wbManual' },
            h(Field, { label: fmt(t('wb.manualTarget'), { label: slotLabel(manualSlot) }) }, h(TextInput, { value: inputVal, placeholder: t('wb.manualPlaceholder'), onChange: setInputVal, onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); useManual(manualSlot) } } })),
            h(Btn, { onClick: () => useManual(manualSlot), disabled: busy }, t('wb.usePath')),
            h(Btn, { ghost: true, onClick: () => setManualSlot(null), disabled: busy }, t('wb.cancel'))) : null,
          err ? h('div', { className: 'pae-wbErr' }, err) : null,
          ok ? h('div', { className: 'pae-wbOk' }, ok) : null,
          busy ? h('div', { className: 'pae-wbOk' }, h(Spin), ' ', t('wb.importing')) : null,
          h('div', { className: 'pae-wbActions' },
            h(Btn, { onClick: onClose, disabled: busy }, t('wb.cancel')),
            h(Btn, { primary: true, onClick: doSave, disabled: busy }, busy ? h(Spin) : t('wb.save')))))
    }

    function WorkbenchTab({ t, state, reload, onOpen }) {
      const groups = (state && state.group && state.group.groups) || []
      const activeId = state && state.group ? state.group.activeId : null
      const [modal, setModal] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const [status, setStatus] = React.useState(null)
      const opQueue = React.useRef(Promise.resolve())
      const trackRef = React.useRef(null)
      const wantScrollRef = React.useRef(false)
      const enqueue = (fn) => {
        const next = opQueue.current.then(fn, fn)
        opQueue.current = next.then(() => {}, () => {})
        return next
      }
      const finish = (msg) => { setStatus({ state: 'ok', msg }); setBusy(false) }
      const fail = (msg) => { setStatus({ state: 'err', msg }); setBusy(false) }

      // 新建后把新组 / 加号带到视口（组件不因 activeId 重建，横向滚动位置得以保留）
      React.useEffect(() => {
        if (!wantScrollRef.current) return
        wantScrollRef.current = false
        const el = trackRef.current
        if (el) el.scrollLeft = el.scrollWidth
      }, [groups.length])

      React.useEffect(() => {
        if (!modal) return
        const onKey = (e) => { if (e.key === 'Escape' && !busy) setModal(null) }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [modal, busy])

      const doCreate = () => {
        if (busy) return
        setBusy(true); setStatus(null)
        const taken = {}
        groups.forEach((g) => { taken[g.name] = 1 })
        let n = groups.length + 1
        let name = '数据组 ' + n
        while (taken[name]) { n += 1; name = '数据组 ' + n }
        wantScrollRef.current = true
        enqueue(() => callAction('group.create', { name }).then((r) => {
          if (r && r.error) throw new Error(String(r.error))
          return reload()
        })).then(() => finish(t('wb.saved'))).catch((e) => { wantScrollRef.current = false; fail(t('wb.saveFail', { message: errorMessage(e) })) })
      }
      const doSwitch = (id) => {
        if (!id || id === activeId || busy) return
        setBusy(true); setStatus(null)
        enqueue(() => callAction('group.switch', { id }).then((r) => {
          if (r && r.error) throw new Error(String(r.error))
          return reload()
        })).then(() => finish(t('wb.saved'))).catch((e) => fail(t('wb.saveFail', { message: errorMessage(e) })))
      }

      const closeModal = () => setModal(null)
      const saved = () => { setModal(null); finish(t('wb.saved')) }

      const renderCard = (rec) => {
        const active = !!activeId && rec.id === activeId
        const rows = wbSourceRows(rec.sources)
        const filledN = WB_SOURCE_DEFS.filter((s) => wbSourceFilled(rec.sources, s.key)).length
        const full = filledN >= WB_SOURCE_DEFS.length
        const logDef = WB_SOURCE_DEFS.find((d) => d.key === 'log')
        return h('article', { key: rec.id, className: cx('pae-wbCard', active && 'is-on', busy && 'is-busy'), onClick: () => doSwitch(rec.id) },
          h('div', { className: 'pae-wbCardHead' },
            h('h2', { title: t('wb.renameHint'), onClick: (e) => { e.stopPropagation(); setModal({ kind: 'rename', rec }) } }, rec.name || rec.id),
            active ? h('span', { className: 'pae-wbBadge' }, t('wb.current')) : null,
            h('button', { className: 'pae-wbDel', title: t('wb.deleteTitle'), 'aria-label': t('wb.deleteTitle'), onClick: (e) => { e.stopPropagation(); setModal({ kind: 'delete', rec }) } }, '✕')),
          h('div', { className: 'pae-wbSources' },
            rows.length
              ? rows.map((row) => {
                  const clickable = row.id === 'log' || row.id === 'logP' || row.id === 'logD'
                  return h('div', { key: row.id, className: cx('pae-wbSource', clickable && 'is-clickable'), title: clickable ? t('wb.logConfigHint') : undefined, onClick: clickable ? (e) => { e.stopPropagation(); setModal({ kind: 'pick', rec, src: logDef }) } : undefined },
                    h('b', null, t(row.shortKey)),
                    h('span', null, baseName(row.path)),
                    h('button', { title: t('wb.removeSourceTitle'), 'aria-label': t('wb.removeSourceTitle'), onClick: (e) => { e.stopPropagation(); setModal({ kind: 'remove', rec, row }) } }, '✕'))
                })
              : h('p', { className: 'pae-wbEmpty' }, t('wb.noSources'))),
          h('div', { className: 'pae-wbAddSrc' },
            h('button', { disabled: busy || full, onClick: (e) => { e.stopPropagation(); setModal({ kind: 'add', rec }) } }, full ? t('wb.addSourceFull') : t('wb.addSource'))))
      }

      const renderModal = () => {
        if (!modal) return null
        const m = modal
        if (m.kind === 'add') {
          return h(WbModal, { t, title: t('wb.addSourceTitle'), onClose: closeModal },
            h('p', null, fmt(t('wb.addSourceText'), { name: m.rec.name || m.rec.id })),
            h('div', { className: 'pae-wbChoice' },
              WB_SOURCE_DEFS.map((src) => {
                const filled = wbSourceFilled(m.rec.sources, src.key)
                // 服务化日志作为「方式配置入口」始终可打开（可切换 PD 混部/分离并换文件）
                const clickable = src.key === 'log' || !filled
                return h('button', { key: src.key, disabled: !clickable, onClick: () => setModal({ kind: 'pick', rec: m.rec, src }) },
                  h('b', null, t(src.labelKey) + (filled ? (src.key === 'log' ? t('wb.configured') : t('wb.added')) : '')),
                  h('span', null, t(src.hintKey)))
              })),
            h('div', { className: 'pae-wbActions' }, h(Btn, { onClick: closeModal }, t('wb.cancel'))))
        }
        if (m.kind === 'pick') return h(WbPickDialog, { t, rec: m.rec, src: m.src, enqueue, reload, onSaved: saved, onClose: closeModal })
        if (m.kind === 'rename') return h(WbRenameDialog, { t, rec: m.rec, enqueue, reload, onSaved: saved, onClose: closeModal })
        if (m.kind === 'delete') return h(WbDeleteDialog, { t, rec: m.rec, enqueue, reload, onSaved: saved, onClose: closeModal })
        if (m.kind === 'remove') return h(WbRemoveDialog, { t, rec: m.rec, row: m.row, enqueue, reload, onSaved: saved, onClose: closeModal })
        return null
      }

      return h('div', { className: 'pae-wb' },
        h('div', { className: 'pae-wbHero' },
          h('div', { className: 'pae-wbKicker' }, t('wb.kicker')),
          h('h1', { className: 'pae-wbHeroTitle' }, t('tabs.workbench')),
          h('p', { className: 'pae-wbDesc' }, t('wb.desc')),
          h('div', { className: 'pae-wbNote' },
            h('span', null, t('wb.persist')),
            status ? h('span', { className: cx('pae-wbStatus', status.state) }, status.state === 'ok' ? '✓ ' + status.msg : '✕ ' + status.msg) : null,
            busy ? h('span', { className: 'pae-wbStatus' }, h(Spin), ' ', t('wb.saving')) : null)),
        h('div', { className: 'pae-wbGroups' },
          h('div', { ref: trackRef, className: 'pae-wbTrack' },
            h('div', { className: 'pae-wbCards' }, groups.map(renderCard)),
            h('button', { className: 'pae-wbAdd', onClick: doCreate, disabled: busy, title: t('wb.new'), 'aria-label': t('wb.new') }, '+'),
            groups.length ? null : h('p', { className: 'pae-wbHint' }, t('wb.emptyHint')))),
        h('div', { className: 'pae-wbGrid' },
          WB_MODULES.map((m) => h('button', { key: m.key, className: 'pae-wbModCard', onClick: () => onOpen(m.key) },
            h('div', { className: 'pae-wbModTop' },
              h('span', { className: cx('pae-wbModIcon', m.cls) }, t(m.iconKey)),
              h('span', { className: 'pae-wbModBadge' }, t(m.badgeKey))),
            h('span', { className: 'pae-wbModName' }, t(m.nameKey)),
            h('span', { className: 'pae-wbModDesc' }, t(m.descKey)),
            h('span', { className: 'pae-wbOpen' }, t('wb.open'))))),
        renderModal())
    }

    // ---------------------------------------------------------------------
    // App
    // ---------------------------------------------------------------------
    const TABS = [
      { key: 'workbench', label: 'tabs.workbench', icon: IconWorkbench },
      { key: 'memory', label: 'tabs.memory', icon: IconMemory },
      { key: 'host', label: 'tabs.host', icon: IconHost },
      { key: 'scheduler', label: 'tabs.scheduler', icon: IconSched },
      { key: 'profiling', label: 'tabs.profiling', icon: IconProf },
      { key: 'community', label: 'tabs.community', icon: IconCommunity },
      { key: 'structure', label: 'tabs.structure', icon: IconStruct },
    ]

    function App({ ctx }) {
      const t = useT(ctx)
      const [tab, setTab] = React.useState('workbench')
      const [state, setState] = React.useState(null)
      const [stateErr, setStateErr] = React.useState(null)
      const [stateLoading, setStateLoading] = React.useState(true)

      const loadState = React.useCallback(() => {
        setStateLoading(true)
        fetchState().then(
          (s) => { setState(s); setStateErr(null) },
          (e) => setStateErr(errorMessage(e)),
        ).finally(() => setStateLoading(false))
      }, [])

      React.useEffect(() => { loadState() }, [loadState])

      const activeId = state && state.group && state.group.activeId

      const pageProps = { t, state }
      const keySuffix = activeId || 'none'
      const goWorkbench = () => setTab('workbench')

      let body
      if (stateErr) body = h(Err, { message: stateErr, onRetry: loadState, retryLabel: t('common.retry') })
      else if (stateLoading && !state) body = h('div', { className: 'pae-empty' }, h(Spin), ' ', t('common.loading'))
      else if (tab === 'workbench') body = h(WorkbenchTab, Object.assign({ key: 'wb', reload: loadState, onOpen: setTab }, pageProps))
      else if (tab === 'memory') body = h(MemoryTab, Object.assign({ key: 'mem-' + keySuffix }, pageProps))
      else if (tab === 'host') body = h(HostTab, Object.assign({ key: 'host-' + keySuffix, onWorkbench: goWorkbench }, pageProps))
      else if (tab === 'scheduler') body = h(SchedulerTab, Object.assign({ key: 'sched-' + keySuffix, onWorkbench: goWorkbench }, pageProps))
      else if (tab === 'profiling') body = h(ProfilingTab, Object.assign({ key: 'prof-' + keySuffix, onWorkbench: goWorkbench }, pageProps))
      else if (tab === 'community') body = h(CommunityTab, Object.assign({ key: 'com-' + keySuffix }, pageProps))
      else body = h(StructureTab, Object.assign({ key: 'struct-' + keySuffix }, pageProps))

      return h('div', { className: 'pae-root' },
        h('style', null, CSS),
        h('header', { className: 'pae-top' },
          h('div', { className: 'pae-brand' }, h('span', { className: 'pae-brandMark' }), t('panel')),
          h('div', { className: 'pae-topSpacer' }),
          h(Btn, { ghost: true, onClick: loadState, title: t('common.refresh') }, h(IconRefresh))),
        h('nav', { className: 'pae-tabs' },
          TABS.map((tb) => h('button', { key: tb.key, className: cx('pae-tab', tab === tb.key && 'active'), onClick: () => setTab(tb.key) },
            h(tb.icon, { size: 15 }), t(tb.label)))),
        h('main', { className: 'pae-body' }, body))
    }

    // ---------------------------------------------------------------------
    // Entry
    // ---------------------------------------------------------------------
    class UiErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; this.retry = this.retry.bind(this) }
      static getDerivedStateFromError(error) { return { error } }
      componentDidCatch(error) { console.error('@local/dsh-pae: interface error', error) }
      retry() { this.setState({ error: null }) }
      render() {
        if (!this.state.error) return this.props.children
        const message = (this.state.error && this.state.error.message) || String(this.state.error)
        return h('div', { className: 'pae-root' },
          h('style', null, CSS),
          h('div', { className: 'pae-error' },
            h(IconAlert, { size: 22 }),
            h('span', null, String(this.props.title || '{message}').replace('{message}', message)),
            h('button', { className: 'pae-btn', onClick: this.retry }, this.props.retryLabel || 'Retry')))
      }
    }

    function PanelIcon({ size }) { return h(IconPanel, { size: typeof size === 'number' && size > 0 ? size : 18 }) }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, 'zh', ZH), '@local/dsh-pae: zh dictionary')
      ctx.effect(() => ctx.locale.register(NS, 'en', EN), '@local/dsh-pae: en dictionary')
      const t = ctx.locale.bind(NS)
      const BoundPage = (props) => h(UiErrorBoundary, { title: t('common.uiError'), retryLabel: t('common.retry') }, h(App, Object.assign({}, props, { ctx })))
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, BoundPage))
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          { name: 'sidebar.panellist', id: PANEL_ID, order: 26, label: () => t('panel'), locale: NS },
          PanelIcon,
        ))
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
