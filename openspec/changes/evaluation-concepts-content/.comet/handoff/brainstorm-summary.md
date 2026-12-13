# Brainstorm Summary

- Change: evaluation-concepts-content
- Date: 2026-12-13

## 已确认事实（逐轮增量）

- 根因：本地库未 seed（wiki=0）；seed 缺 4 类概念；`/wiki` 默认 scenario=电商导购 过滤无场景标签词条；罗盘/方法论页读代码常量，seed 数据不可达。
- 两处都要补：知识库词条 + 罗盘/方法论概念区块，共享单一真相源 `lib/evaluation-concepts.ts`。
- 4 类概念：评测集 benchmark / Rubrics 评分细则 / 评测方法论 / 指标与统计，全选。
- 发布方式：概念词条 demo=false + 标注齐全，直接 published。
- **设计决策 1（已确认）**：概念真相源持有完整正文；seed 把正文写入 `wiki_entries.body`，知识库详情页展示全文；罗盘/方法论卡片只读名称+摘要并链接到 `/wiki/[slug]`。正文一处维护，避免漂移。
- **设计决策 2（已确认）**：`/wiki` 场景 tab 新增「全部」并设为默认（scenario='' 不过滤），保留原场景/维度筛选。概念词条在默认视图可见。
- **设计决策 3（已确认）**：罗盘/方法论页概念区块按四类分组 + 紧凑卡片网格，每卡显示「名称+一句话摘要」，链接到 `/wiki/[slug]`；复用 CriteriaCard 视觉语言，首页不冗长。

## 测试策略（已确认）

- 单元：`evaluation-concepts.test.ts`（四类齐备/ID唯一/字段完整）；扩展 `seed-data.test.ts`（概念词条标注齐全、可发布）；扩展 `wiki-filters.test.ts`（空 scenario 返回全部含概念）；新增 `concept-section.test.tsx`（四类分组、链接正确、同源一致）。
- 集成冒烟：db:migrate + db:seed 后 `/wiki` 默认视图含概念词条、`/wiki/concept-*` 返回 200 且正文+AI 标识可见、`/` 与 `/methodology` 含概念区块。
- 全量：lint/typecheck/test/build + openspec validate。

## Spec Patch

- 无。现有 delta spec（evaluation-concepts 4 个 requirement、evaluation-knowledge-base/transparency 各 MODIFIED）已覆盖三项决策的验收场景与「按四类分组」表述。
