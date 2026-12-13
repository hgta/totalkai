## Context

totalk.ai 现有两套内容展示路径：评测知识库 `/wiki` 从 SQLite（`content_items` + `wiki_entries`）读取已发布词条；首页「评测罗盘」和方法论页 `/methodology` 直接消费代码常量 `EVALUATION_DIMENSIONS`（九维度）。当前问题：

1. 本地库 `data/totalkai.db` 从未 seed，`wiki` 数为 0；
2. seed 数据 18 条 wiki 全是「9 维度口径 + 术语 + 场景指南」，缺评测集 / rubrics / 基准 / 方法论 / 指标统计等核心概念；
3. `/wiki` 默认 `scenario='电商导购'`，15/18 无 scenario 标签的词条被过滤；
4. 罗盘/方法论页读常量，seed 数据无法抵达，概念无法在两处统一出现。

约束：不改数据库 schema（`wiki_entries` 的 dimension/method/scenario/term 四标签足以承载概念）；不改九维度 `EVALUATION_DIMENSIONS` 语义；概念词条按现有规则（demo=false + 标注齐全）直接 published。

## Goals / Non-Goals

**Goals:**
- 建立 4 类评测概念的结构化单一真相源，知识库 seed 与罗盘/方法论页共同消费，保证定义一致。
- 概念词条在 `/wiki` 默认视图可见（修复默认筛选）。
- 核心概念在首页罗盘与方法论页可见。
- 概念词条真实写入本地库并在前台可见。

**Non-Goals:**
- 不改数据库 schema、不改 `EVALUATION_DIMENSIONS` 九维度定义、不改审核后台流程。
- 不扩展助手档案 / 评测文章内容。
- 不引入新外部依赖。

## Decisions

### 决策 1：概念真相源用代码常量，不存数据库
**选择**：新增 `lib/evaluation-concepts.ts`，导出结构化概念数组（id/name/summary/body/category），seed 与两处展示都读它。
**理由**：罗盘/方法论页本就是常量驱动、静态展示；若改为读 DB 需引入异步查询与 loader，破坏现有静态渲染且概念定义分散。单一常量避免概念在两处各写一份导致漂移。
**备选**：①概念只存 DB + 罗盘改读 DB —— 改动大、破坏静态渲染，弃用；②两处各写常量 —— 易漂移，弃用。

### 决策 2：概念词条复用现有 wiki 存储，用 `term`/`method` 标签承载
**选择**：概念词条作为 `content_items(type='wiki')` + `wiki_entries`，按性质填 `term`（指标类概念）或 `method`（方法类概念）；正文放 `body`。不新增 category 字段。
**理由**：`wiki_entries` 四维标签足以容纳；加 category 需改 schema + 查询映射 + 前台 tab，超出范围。概念分类信息保留在真相源常量中（供罗盘展示），不落入 DB 字段。
**备选**：新增 `category` 列 —— 需 migration + 查询改动，Non-Goal，弃用。

### 决策 3：修复 `/wiki` 默认筛选为「全部」
**选择**：把 `app/wiki/wiki-browser.tsx` 的默认 `scenario` 从 `'电商导购'` 改为 `''`（无筛选），场景 tab 增加「全部」选项作为默认。
**理由**：当前默认锁死单一场景，导致大量无场景标签的词条（含全部概念词条）不可见；改为默认全部是最直接让内容可见的方式，同时保留场景筛选能力。
**备选**：给每条概念词条填一个 scenario —— 语义错误（概念非场景），弃用。

### 决策 4：罗盘/方法论页新增「核心概念」展示区块
**选择**：在首页罗盘九维度区之后、方法论页维度列表之后，各渲染一个「核心概念」区块，按 4 类分组展示概念卡片（名称 + 摘要），概念正文详情链接到知识库对应词条 `/wiki/[slug]`。
**理由**：复用现有卡片视觉语言；链接到知识库避免正文重复，形成站内互链。

**备选**：在罗盘内嵌概念全文 —— 内容重复、页面臃肿，弃用。

### 决策 5：概念词条直接 published
**选择**：概念词条 `demo=false` + `aiGenerated=true` + `dataDate` + `source` 齐全，经 `shouldAutoPublish` 判定直接 published，无需 admin 审核。
**理由**：与现有 18 条 wiki 一致，符合 `evaluation-transparency` 标注要求；概念为事实性术语定义，风险低。

## Risks / Trade-offs

- **[概念真相源与 DB 词条可能不同步]** → 概念正文以常量为准，seed 仅写入一次（按 slug 幂等）；后续概念更新需同时更新常量并考虑重跑 seed 的幂等限制（已存在 slug 会跳过）。缓解：文档说明更新流程；本次概念为初始补充，暂无存量冲突。
- **[概念词条无 scenario 导致在旧筛选下不可见]** → 由决策 3 的默认筛选修复覆盖；回归测试锁定「默认视图可见概念词条」。
- **[罗盘区块增加首屏信息密度]** → 概念区块放在九维度之后、折叠或轻量卡片呈现，避免喧宾夺主；视觉细化在 build 阶段确定。
- **[seed 写入本地库是一次性动作]** → build 阶段执行 `db:migrate` + `db:seed`，HTTP 冒烟实证前台可见；不把 seed 作为运行时行为。

## Open Questions

- 概念展示区块的最终视觉形式（卡片网格 / 分组列表 / 可折叠）在 build 阶段结合现有 `CriteriaCard` 样式确定。
- 概念分类是否需要在 `/wiki` 前台提供独立筛选 tab（本次「全部」默认已能可见，tab 为可选增强，不纳入本次范围）。
