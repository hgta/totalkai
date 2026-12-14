---
comet_change: evaluation-concepts-content
role: technical-design
canonical_spec: openspec
archived-with: 2026-12-14-evaluation-concepts-content
status: final
---

# 评测概念内容补充 — 技术设计

## Context

totalk.ai 的评测知识库 `/wiki` 与首页评测罗盘/方法论页缺乏实质内容。根因有四：本地库从未 seed（wiki 数为 0）；seed 数据缺评测集 / rubrics / 基准 / 方法论 / 指标统计等核心概念；`/wiki` 默认筛选锁死「电商导购」导致无场景标签词条被过滤；罗盘/方法论页读代码常量，seed 数据无法抵达。

OpenSpec delta spec 是本变更的需求事实源（`openspec/changes/evaluation-concepts-content/specs/`），本 Design Doc 记录实现方案与技术决策。

## Goals / Non-Goals

**Goals:**
- 建立 4 类评测概念的结构化单一真相源，知识库 seed 与罗盘/方法论页共同消费。
- 概念词条在 `/wiki` 默认视图可见；核心概念在首页罗盘与方法论页可见。
- 概念词条真实写入本地库并在前台可见。

**Non-Goals:**
- 不改数据库 schema、不改 `EVALUATION_DIMENSIONS` 九维度定义、不改审核后台流程。
- 不扩展助手档案 / 评测文章内容；不引入新外部依赖。

## Architecture / Data Flow

```
lib/evaluation-concepts.ts（单一真相源）
  EvaluationConcept { id, name, category, summary, body }
  category ∈ { benchmark, rubric, methodology, statistics }（每类 ≥2 概念）
  导出：概念数组 + groupByCategory()
        │
        ├─→ scripts/seed-data.ts：生成 concept-<id> wiki 词条
        │     body → wiki_entries.body；term/method 标签；标注齐全 → published
        │     → db:seed 落地 → /wiki/[slug] 详情页展示全文 + AI 标识
        │
        ├─→ app/wiki/wiki-browser.tsx：场景 tab 加「全部」默认
        │     scenario='' 不过滤 → 概念词条默认可见
        │
        └─→ components/content/concept-section.tsx（新组件）
              四类分组 + 紧凑卡片网格（名称+摘要）→ 链接 /wiki/<slug>
              → app/page.tsx 罗盘之后 + app/methodology/page.tsx 九维度之后
```

## Decisions

### 决策 1：真相源持有正文，seed 写入 wiki
概念常量持有完整正文；seed 把正文写入 `wiki_entries.body`，知识库详情页展示全文；罗盘/方法论卡片只读名称+摘要。正文一处维护，避免两处漂移。
- 备选（弃用）：真相源只存摘要（知识库内容单薄）；正文散在 seed-data（两处维护易漂移）。

### 决策 2：`/wiki` 新增「全部」tab 并设为默认
场景 tab 增加「全部」且默认选中，`scenario=''` 不过滤，显示全部已发布词条（含概念词条），保留原场景/维度筛选能力。
- 备选（弃用）：默认不过滤但不加 tab（无选中态）；给概念词条塞 scenario（语义错误）。

### 决策 3：概念卡片按四类分组 + 紧凑网格
复用 `CriteriaCard` 视觉语言，每卡显示「名称+一句话摘要」并链接 `/wiki/<slug>`；首页罗盘与方法论页各渲染一处同源区块。
- 备选（弃用）：平铺网格（四类不分）；仅罗盘展示（与 delta spec 冲突需改 spec）。

### 决策 4：概念词条直接 published
`demo=false` + `aiGenerated=true` + `dataDate` + `source` 齐全，经 `shouldAutoPublish` 判定直接发布，与现有 wiki 一致，符合 `evaluation-transparency` 标注要求。

## Risks / Trade-offs

- **[概念更新需重跑 seed]** → seed 按 slug 幂等，已存在 slug 会跳过；本次为初始补充无存量冲突 → 文档说明更新流程，后续概念变更需评估强制更新策略。
- **[首页信息密度]** → 概念区块放九维度之后、卡片轻量呈现 → build 阶段对照现有 grid 样式控制篇幅。
- **[概念词条无 scenario]** → 由决策 2 的默认「全部」覆盖 → 回归测试锁定默认视图可见。

## Test Strategy

- **单元**：`evaluation-concepts.test.ts`（四类齐备 / ID 唯一 / 字段完整）；扩展 `seed-data.test.ts`（概念词条标注齐全、可发布）；扩展 `wiki-filters.test.ts`（空 scenario 返回全部含概念）；新增 `concept-section.test.tsx`（四类分组、链接正确、同源一致）。
- **集成冒烟**：`db:migrate` + `db:seed` 后验证 `/wiki` 默认视图含概念、`/wiki/concept-*` 返回 200 且正文+AI 标识可见、`/` 与 `/methodology` 含概念区块。
- **全量**：lint / typecheck / 全测试 / build + `openspec validate`。

## Migration Plan

1. 新增概念常量与组件（纯新增，无迁移风险）。
2. 修改 wiki 默认筛选（行为变更，回归测试锁定）。
3. build 阶段执行 `db:migrate` + `db:seed` 写入本地库；不把 seed 作为运行时行为。
4. 回滚：概念为新增内容，回滚只需移除相关文件/改动并清理对应 DB 记录。

## Open Questions

无阻塞项。概念卡片最终视觉细节在 build 阶段对照现有 `CriteriaCard` 样式确定。
