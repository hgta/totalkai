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
