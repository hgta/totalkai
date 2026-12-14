# Comet Design Handoff

- Change: evaluation-concepts-content
- Phase: design
- Mode: compact
- Context hash: 39473ed15776a198abbefab0ca6ebde882110defda113ea88efcef09e6766069

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/evaluation-concepts-content/proposal.md

- Source: openspec/changes/evaluation-concepts-content/proposal.md
- Lines: 1-28
- SHA256: 5ac4e277910ac168693b859eec0aa2454307785d325b390529f6d234ad40bbc7

```md
## Why

totalk.ai 的评测知识库 `/wiki` 与首页「评测罗盘」/方法论页目前缺乏实质内容：本地库从未 seed（wiki 数为 0），且 seed 数据缺少「评测集 / rubrics / 基准 / 评测方法论 / 指标统计」等核心概念词条；更关键的是罗盘与方法论页直接消费代码常量，知识库的词条数据永远无法出现在罗盘上。读者想系统性理解「AI 购物助手评测到底怎么做」时，中文世界缺少可复用的术语与方法论沉淀，概念散落各处无法互链，新读者无从入门。

## What Changes

- 建立评测核心概念单一真相源 `lib/evaluation-concepts.ts`，覆盖 4 类概念：评测集（benchmark，含构成/代表性/contamination 污染）、Rubrics 评分细则（量规定义/等级描述/与评分口径关系）、评测方法论（人工 vs 自动 / A-B 盲测 / LLM-as-Judge / 打分校准）、指标与统计（置信区间 / 样本量 / 显著性 / 加权总分）。
- 在 `scripts/seed-data.ts` 基于概念真相源补充概念类 wiki 词条（demo=false + 标注齐全，直接 published），并修正 `/wiki` 默认筛选（当前锁死 `scenario=电商导购` 会过滤掉无 scenario 标签的词条），使概念词条在知识库默认视图可见。
- 在首页评测罗盘与方法论页新增「核心概念」展示区块，直接消费概念真相源，使概念在两处可见且与知识库定义一致。
- 执行 `db:seed` 让概念词条真实写入本地库 `data/totalkai.db`，前台可见。

## Capabilities

### New Capabilities

- `evaluation-concepts`: 评测概念单一真相源——4 类核心概念的结构化定义（标识/名称/摘要/正文/分类），被知识库 seed 与首页罗盘/方法论页共同消费，保证两处一致。

### Modified Capabilities

- `evaluation-knowledge-base`: 新增「概念词条」分类与默认筛选行为变更——`/wiki` 默认不再锁死单一场景筛选，概念词条需在默认视图可见。
- `evaluation-transparency`: 概念词条沿用 AI 生成标识与数据来源标注要求（沿用现有 R3 场景，无新增 requirement，仅确认适用）。

## Impact

- 新增 `lib/evaluation-concepts.ts` 概念常量与对应测试。
- 修改 `scripts/seed-data.ts`（概念词条）、`app/wiki/wiki-browser.tsx`（默认筛选）、`app/page.tsx` + `app/methodology/page.tsx`（概念展示区块）及可能的新组件与测试。
- 数据落地：需执行 `db:migrate` + `db:seed` 写入本地库。
- 不影响数据库 schema（沿用 `wiki_entries` 四维标签）、不改九维度 `EVALUATION_DIMENSIONS` 定义、不改审核后台流程。
```

## openspec/changes/evaluation-concepts-content/design.md

- Source: openspec/changes/evaluation-concepts-content/design.md
- Lines: 1-62
- SHA256: 692d82089e411cfbba95a30f7de442415b301f48e3a57d61f1efd8dc287247e8

```md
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
```

## openspec/changes/evaluation-concepts-content/tasks.md

- Source: openspec/changes/evaluation-concepts-content/tasks.md
- Lines: 1-32
- SHA256: 84384a0200750a2f80870ca43afe7162d6d2e250b39c78fc5672b6782c119e8a

```md
## 1. 评测概念单一真相源

- [ ] 1.1 新增 `lib/evaluation-concepts.ts`：定义 `EvaluationConcept` 类型（id/name/category/summary/body）与四类分类枚举（benchmark/rubric/methodology/statistics），导出概念数组与按分类分组工具函数
- [ ] 1.2 填入 4 类概念内容：评测集（构成/代表性/contamination 污染）、Rubrics 评分细则（量规定义/等级描述/与评分口径关系）、评测方法论（人工 vs 自动 / A-B 盲测 / LLM-as-Judge / 打分校准）、指标与统计（置信区间/样本量/显著性/加权总分），每类至少 2 个概念
- [ ] 1.3 新增 `tests/lib/evaluation-concepts.test.ts`：验证四类齐备、每类至少一概念、id 唯一、字段完整

## 2. 知识库概念词条 seed

- [ ] 2.1 在 `scripts/seed-data.ts` 基于概念真相源生成概念类 `SEED_WIKI_CONCEPTS`：slug 用 `concept-<id>`，填 `term`/`method` 标签与 body，标注 `aiGenerated=true` + `dataDate` + `source` + `demo=false`，并入 `SEED_WIKI` 汇总
- [ ] 2.2 扩展 `tests/scripts/seed-data.test.ts`：断言概念词条存在、标注齐全、`shouldAutoPublish` 判定为 published

## 3. 修复知识库默认筛选

- [ ] 3.1 修改 `app/wiki/wiki-browser.tsx`：`WIKI_SCENARIOS` 增加「全部」选项并设为默认，默认 `scenario=''` 不按单一场景过滤
- [ ] 3.2 扩展 `tests/lib/wiki-filters.test.ts`：验证空场景筛选时返回全部词条（含无 scenario 标签的概念词条）

## 4. 罗盘与方法论页概念展示

- [ ] 4.1 新增可复用组件 `components/content/concept-section.tsx`：按四类分组渲染概念卡片（名称 + 摘要），卡片链接 `/wiki/<concept-slug>`
- [ ] 4.2 在首页 `app/page.tsx` 评测罗盘九维度区之后渲染 `<ConceptSection />`
- [ ] 4.3 在 `app/methodology/page.tsx` 九维度列表之后渲染同源 `<ConceptSection />`
- [ ] 4.4 新增组件测试 `tests/components/concept-section.test.tsx`：验证四类分组渲染、卡片链接正确、与真相源一致

## 5. 数据落地与前台可见

- [ ] 5.1 执行 `db:migrate` + `db:seed` 将概念词条写入本地库 `data/totalkai.db`，确认概念词条状态为 published
- [ ] 5.2 HTTP 冒烟：standalone 启动后验证 `/wiki` 默认视图含概念词条、`/wiki/concept-<id>` 返回 200 且正文与 AI 标识可见、`/` 与 `/methodology` 含核心概念区块

## 6. 全量验证

- [ ] 6.1 运行 lint / typecheck / 全测试 / build 全绿
- [ ] 6.2 openspec validate 校验 change 产物合规
```

## openspec/changes/evaluation-concepts-content/specs/evaluation-concepts/spec.md

- Source: openspec/changes/evaluation-concepts-content/specs/evaluation-concepts/spec.md
- Lines: 1-52
- SHA256: d20590b91a0e59b42268cd7c27c32a9b958a707d3c1cf82d1749c20a7376c16a

```md
## ADDED Requirements

### Requirement: 评测概念单一真相源

系统 SHALL 通过共享常量 `lib/evaluation-concepts.ts` 定义评测核心概念，覆盖四类：评测集（benchmark）、Rubrics 评分细则、评测方法论、指标与统计。每个概念 SHALL 含唯一标识、名称、分类、摘要与正文，且该常量 SHALL 被知识库 seed 与首页罗盘/方法论页共同消费以保证定义一致。

#### Scenario: 概念定义同源

- **WHEN** 对比知识库概念词条与罗盘/方法论页概念卡片的内容
- **THEN** 两者名称与摘要完全一致，均源自同一常量定义

#### Scenario: 四类概念齐备

- **WHEN** 读取概念真相源常量
- **THEN** 返回的概念覆盖评测集、Rubrics 评分细则、评测方法论、指标与统计四类，每类至少一个概念

### Requirement: 概念词条写入知识库

系统 SHALL 基于概念真相源在 `scripts/seed-data.ts` 生成概念类 wiki 词条，使用 `term` 或 `method` 标签承载、正文写入 `body`，且概念词条 SHALL 满足 `demo=false` + `aiGenerated=true` + `dataDate` + `source` 齐全以便直接发布。

#### Scenario: 概念词条直接发布

- **WHEN** 执行 `db:seed` 写入概念词条（标注齐全、非演示）
- **THEN** 概念词条以 `published` 状态写入本地库并在 `/wiki` 前台可见

#### Scenario: 概念词条可定位详情

- **WHEN** 访客从 `/wiki` 点击一个概念词条
- **THEN** `/wiki/[slug]` 展示该概念的定义、正文、评量口径与来源数据日期

### Requirement: 首页罗盘展示核心概念

系统 SHALL 在首页评测罗盘的九维度区之后展示「核心概念」区块，按四类分组呈现概念卡片（名称 + 摘要），并链接到知识库对应词条。

#### Scenario: 罗盘可见核心概念

- **WHEN** 访客访问首页
- **THEN** 评测罗盘下方展示核心概念区块，包含四类概念卡片

#### Scenario: 概念卡片链接知识库

- **WHEN** 访客点击罗盘中的概念卡片
- **THEN** 跳转到对应概念词条的 `/wiki/[slug]` 详情页

### Requirement: 方法论页展示核心概念

系统 SHALL 在 `/methodology` 页面的九维度列表之后展示与首页同源的「核心概念」区块。

#### Scenario: 方法论页概念与首页一致

- **WHEN** 对比 `/methodology` 与首页的核心概念区块
- **THEN** 两者概念名称、分类与顺序完全一致（同源常量）
```

## openspec/changes/evaluation-concepts-content/specs/evaluation-knowledge-base/spec.md

- Source: openspec/changes/evaluation-concepts-content/specs/evaluation-knowledge-base/spec.md
- Lines: 1-20
- SHA256: be2d11c111e71289f5cef1b66f7a6be8793f365d8ab86168f7cb17e48f531e04

```md
## MODIFIED Requirements

### Requirement: 词条列表与多维标签分类

系统 SHALL 提供 `/wiki` 词条列表页，按四维标签（评测维度、评测方法、应用场景、指标术语）组织词条，并支持按应用场景 tab 与评测维度筛选。场景 tab SHALL 包含「全部」选项且作为默认项，使无场景标签的词条（如概念类词条）在默认视图可见；「全部」之外仍提供电商导购、购物决策、售后客服场景筛选。

#### Scenario: 访问知识库列表

- **WHEN** 访客访问 `/wiki`
- **THEN** 系统返回 200 并展示全部已发布词条（默认「全部」场景，不按单一场景过滤），概念类词条在默认视图可见

#### Scenario: 按场景筛选

- **WHEN** 访客选择场景 tab「售后客服」
- **THEN** 列表仅展示 `scenario` 标签含「售后客服」的已发布词条

#### Scenario: 按维度筛选

- **WHEN** 访客在维度下拉选择「幻觉控制」
- **THEN** 列表仅展示 `dimension` 标签含「幻觉控制」的已发布词条
```

## openspec/changes/evaluation-concepts-content/specs/evaluation-transparency/spec.md

- Source: openspec/changes/evaluation-concepts-content/specs/evaluation-transparency/spec.md
- Lines: 1-20
- SHA256: 1c35cb7edaef7f3e58469ed2872a9f20b5abe0df1482ef397f108139d2b4b60c

```md
## MODIFIED Requirements

### Requirement: 评测方法总纲页

系统 SHALL 提供 `/methodology` 页面，逐一解释九维度的评分口径与证据要求，口径内容 MUST 来自共享九维度常量，与首页罗盘、评分卡保持一致。页面 SHALL 在九维度列表之后展示「核心概念」区块，概念内容 MUST 来自共享评测概念常量，与首页罗盘保持一致。

#### Scenario: 访问方法总纲

- **WHEN** 访客访问 `/methodology`
- **THEN** 系统返回 200 并展示九个维度（每个含名称、评分口径与证据要求）以及核心概念区块

#### Scenario: 口径与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的维度名称
- **THEN** 两者名称与顺序完全一致（同源常量）

#### Scenario: 核心概念与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的核心概念区块
- **THEN** 两者概念名称、分类与顺序完全一致（同源概念常量）
```

