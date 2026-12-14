---
archived-with: 2026-12-13-site-secondary-pages
status: final
---
﻿---
change: site-secondary-pages
design_doc: docs/superpowers/specs/2026-12-13-site-secondary-pages-design.md
base_ref: 1d09039404413f41920cba4e87f59251fc983cf6
---

# site-secondary-pages 实施计划

> **给 agentic worker：** 建议启用 `superpowers:subagent-driven-development` 或 `superpowers:executing-plans` 按任务逐个实施。步骤用 `- [ ]` 勾选框跟踪。
> 本计划基于 `base_ref: 1d09039404413f41920cba4e87f59251fc983cf6`，覆盖 OpenSpec change `site-secondary-pages` 全部 39 项任务，并补齐设计文档 D4 要求的 admin 审核（tasks.md 未单列，但被 8.5 依赖）。

**Goal:** 把首页「中文 AI 购物助手评测平台」的承诺落成 11 个可访问的真实页面——评测知识库、助手档案、横向对比、评测文章、方法论、数据说明，配套统一的内容数据模型、九维度单一真相源、安全 Markdown 渲染、轻量审核后台与 AI 种子内容，让「评分有依据、数据可溯源」真正落地。

**Architecture:** Next.js 15 App Router 单体应用，SQLite + Drizzle。沿用公共基表 `content_items` + 类型扩展表（wiki_entries / assistant_profiles / review_articles / assistant_scores）；前台查询统一走 `lib/queries.ts` 且强制 `publishedOnly()` 过滤；九维度定义集中在 `lib/evaluation-dimensions.ts`，首页罗盘、wiki 筛选、评分卡、对比表、methodology 全部引用；Markdown 用 `lib/markdown.ts` 自写白名单解析器输出 token 数组，由 `components/content/markdown-content.tsx` 渲染，不引入新依赖；所有内容经 draft → in-review → published 状态机审核后前台可见。

**Tech Stack:** Next.js 15.5.28 / React 19 / TypeScript strict / Tailwind CSS 3.4（默认 slate 色阶，不引入 UI 库）/ Drizzle ORM 0.45 + better-sqlite3 / Zod 4 / Vitest / npm scripts。

---

## Global Constraints

- Node ≥ 20；TypeScript strict，禁止 `any`；所有注释、文档、commit message 用简体中文。
- `lib/` 不得 import React；`components/` 不得直接访问数据库；前台数据访问必须经 `publishedOnly()`。
- drizzle-orm 0.45 索引用数组返回形式 `(t) => [ ... ]`；zod 4 URL 校验用 `z.url()`。
- 九维度定义只改 `lib/evaluation-dimensions.ts` 一处，不改定义本身，首页视觉不变。
- demo=true 内容前台必须显式标注「演示数据」；无已发布真实评分时显示「待真实评测」空态。
- 草稿内容前台一律 404，不进列表、不进 sitemap。
- seed 用固定 slug + 唯一约束 + upsert（存在则跳过），可重复执行。
- `next build` 只在本地/CI 执行，不在服务器执行。
- 每个 Task 完成后提交一次，commit message 用中文说明设计意图。

---

## File Structure（本次变更）

| 路径 | 职责 |
|---|---|
| `lib/db/schema.ts` | content_items 加 6 个可空列 + 4 张扩展表定义 |
| `drizzle/<timestamp>_site_secondary_pages.sql` | 增量迁移（可重复执行） |
| `lib/evaluation-dimensions.ts` | 九维度单一真相源（id/name/criteria/evidence） |
| `lib/markdown.ts` | 白名单 Markdown 解析器 → token 数组 |
| `lib/queries.ts` | 按 type 关联扩展表的统一查询入口 |
| `lib/wiki-filters.ts` | 场景/维度筛选纯函数 |
| `lib/compare.ts` | ids 参数解析与校验纯函数 |
| `lib/authoritative-sites.ts` | 4 个权威外链静态配置 |
| `components/content/definition-card.tsx` | 定义卡（术语 + 一句话解释） |
| `components/content/criteria-card.tsx` | 评分口径卡（维度+口径+证据要求） |
| `components/content/evidence-card.tsx` | 证据卡（来源+数据日期） |
| `components/content/score-card.tsx` | 九维度评分卡（演示标注+空态） |
| `components/content/compare-table.tsx` | 2–4 助手九维度对比表 |
| `components/content/markdown-content.tsx` | token 数组 → React 元素 |
| `components/content/assistant-card.tsx` | 助手卡片 |
| `components/content/wiki-list-item.tsx` | wiki 列表项 |
| `app/wiki/page.tsx` / `app/wiki/[slug]/page.tsx` | 知识库列表/详情 |
| `app/assistants/page.tsx` / `app/assistants/[slug]/page.tsx` | 助手列表/详情 |
| `app/compare/page.tsx` | 横向对比 |
| `app/reviews/page.tsx` / `app/reviews/[slug]/page.tsx` | 文章列表/详情 |
| `app/methodology/page.tsx` / `app/about/page.tsx` | 方法论/数据说明 |
| `app/sitemap.ts` / `app/robots.ts` | metadata routes |
| `app/admin/(protected)/page.tsx` / `app/admin/actions.ts` | 审核队列 + 2 个 Server Action |
| `scripts/seed-content.ts` | 18 wiki + 6 助手 + 3 文章草稿 |
| `tests/...` | 各 capability 单元测试 |

---

## Task 1: 数据模型扩展与增量迁移

**对应 tasks.md:** 1.1, 1.2, 1.3
**目标:** 为 `content_items` 增加 6 个可空元数据列，新建 4 张扩展表，生成并验证幂等迁移。

**Files:**
- Modify: `lib/db/schema.ts`
- Create: `drizzle/<timestamp>_site_secondary_pages.sql`（由 `npm run db:generate` 生成）
- Test: `tests/lib/db/schema.test.ts`

**Interfaces / 数据模型:**

```ts
// content_items 新增 6 个可空列（以 design doc / spec 为准，tasks 1.1 漏列 demo）
summary:     text('summary'),
tags:        text('tags', { mode: 'json' }).$type<string[]>(),   // JSON text
source:      text('source'),
dataDate:    integer('data_date'),                                // 时间戳
aiGenerated: integer('ai_generated', { mode: 'boolean' }),
demo:        integer('demo', { mode: 'boolean' }),

export const wikiEntries = sqliteTable('wiki_entries', {
  contentId: text('content_id').primaryKey().references(() => contentItems.id),
  dimension: text('dimension'),  // kebab-case，可多值以 JSON/逗号存储
  method: text('method'),
  scenario: text('scenario'),
  term: text('term'),
  body: text('body'),            // Markdown 子集文本
})
export const assistantProfiles = sqliteTable('assistant_profiles', {
  contentId: text('content_id').primaryKey().references(() => contentItems.id),
  vendor: text('vendor'), entryUrl: text('entry_url'),
  capability: text('capability'), summary: text('summary'),
})
export const reviewArticles = sqliteTable('review_articles', {
  contentId: text('content_id').primaryKey().references(() => contentItems.id),
  body: text('body'),
  relatedAssistants: text('related_assistants', { mode: 'json' }).$type<string[]>(),
  relatedDimensions: text('related_dimensions', { mode: 'json' }).$type<string[]>(),
})
export const assistantScores = sqliteTable('assistant_scores', {
  id: text('id').primaryKey(),
  assistantId: text('assistant_id').references(() => assistantProfiles.contentId), // 指向 content_id
  dimId: text('dim_id'),  // 引用 EVALUATION_DIMENSIONS 的 id
  score: integer('score'),
  evidence: text('evidence'),
}, (t) => [uniqueIndex('assistant_scores_assistant_dim_unique').on(t.assistantId, t.dimId)])
```

**Steps:**
- [x] **Step 1:** 修改 `lib/db/schema.ts`，在 `contentItems` 定义中加入 6 列；新增 4 张扩展表及索引（数组形式）。
- [x] **Step 2:** 运行 `npm run db:generate` 生成增量 SQL；检查 SQL 使用 `ALTER TABLE ... ADD COLUMN`（无 NOT NULL 默认值冲突）。
- [x] **Step 3:** 更新 `tests/lib/db/schema.test.ts`：插入最小行验证 6 列可空、扩展表可插入与 slug 唯一约束仍生效。
- [x] **Step 4:** 验证幂等：对临时库连续执行两次 `npm run db:migrate`，第二次应无错误、无重复列/表。

**验证:** `npm run typecheck` / `npm test` 全绿；`npm run db:migrate` 连跑两次无异常；手动 `sqlite3 data/totalkai.db ".schema"` 确认 6 列与 4 表存在。

---

## Task 2: 九维度单一真相源与首页改造

**对应 tasks.md:** 1.4, 1.5
**目标:** 抽出九维度常量模块，首页改引用它且视觉不变。

**Files:**
- Create: `lib/evaluation-dimensions.ts`
- Modify: `app/page.tsx`

**Interfaces:**

```ts
export interface EvaluationDimension {
  id: string        // kebab-case，如 'requirement-clarification'
  name: string      // 中文名，如 '需求澄清'
  criteria: string  // 评分口径
  evidence: string  // 证据要求
}
export const EVALUATION_DIMENSIONS: readonly EvaluationDimension[] // 9 项，顺序同首页罗盘
// id 固定：requirement-clarification / product-retrieval-accuracy /
// price-and-discount-calculation / timeliness-and-inventory-authenticity /
// decision-quality / safety-and-compliance / multi-turn-and-personalization /
// task-completion / citation-traceability
```

**Steps:**
- [x] **Step 1:** 新建 `lib/evaluation-dimensions.ts`，按首页顺序写入 9 个维度，每项含中文 name 与初版 criteria/evidence 文案。
- [x] **Step 2:** `app/page.tsx` 删除本地 `COMPASS_DIMENSIONS`，改为 `EVALUATION_DIMENSIONS.map(d => d.name)`。
- [x] **Step 3:** 核对首页渲染顺序、key、样式类名未变。

**验证:** `npm run typecheck` / `npm run build`；启动 `npm run dev` 对比首页罗盘 9 项名称与顺序，确认视觉无变化。

---

## Task 3: 查询层扩展

**对应 tasks.md:** 2.1
**目标:** 扩展 `lib/queries.ts`，按 type 关联扩展表，保持 `publishedOnly()` 过滤，页面不直接写 SQL。

**Files:**
- Modify: `lib/queries.ts`
- Test: `tests/lib/queries.test.ts`

**Interfaces:**

```ts
export async function listPublishedContent(db: AppDb, type?: ContentType)
export async function getPublishedBySlug(db: AppDb, slug: string)
// 新增：返回基表字段 + 对应扩展字段的联合查询，且仅 published
export async function listWikiEntries(db: AppDb): Promise<WikiEntryView[]>
export async function getWikiBySlug(db: AppDb, slug: string): Promise<WikiEntryView | undefined>
export async function listAssistantProfiles(db: AppDb): Promise<AssistantProfileView[]>
export async function getAssistantBySlug(db: AppDb, slug: string): Promise<AssistantProfileView | undefined>
export async function listReviewArticles(db: AppDb): Promise<ReviewArticleView[]>  // 按 publishedAt 倒序
export async function getReviewBySlug(db: AppDb, slug: string): Promise<ReviewArticleView | undefined>
export async function getScoresForAssistant(db: AppDb, contentId: string): Promise<AssistantScore[]>
export async function getAllPublishedContent(db: AppDb): Promise<ContentItem[]> // 供 sitemap
```

**Steps:**
- [x] **Step 1:** 在 `lib/queries.ts` 用 `db.select().from(contentItems).leftJoin(扩展表, eq(contentId, contentItems.id)).where(...)` 实现各入口，统一 `publishedOnly()`。
- [x] **Step 2:** 更新 `tests/lib/queries.test.ts` 内存库 CREATE 语句加入新列/新表；补测「wiki 查询含扩展字段」「draft 扩展内容不返回」。
- [x] **Step 3:** 确认 34 项既有测试无回归。

**验证:** `npm test`（含新增断言）/ `npm run typecheck`。

---

## Task 4: 内容展示组件五件套

**对应 tasks.md:** 2.2, 2.3, 2.4, 2.5, 2.6
**目标:** 建立 `components/content/` 下 5 个纯展示组件，Tailwind 默认 slate 色阶。

**Files:**
- Create: `components/content/definition-card.tsx`, `criteria-card.tsx`, `evidence-card.tsx`, `score-card.tsx`, `compare-table.tsx`

**Interfaces:**

```ts
DefinitionCard({ term, definition }: { term: string; definition: string })
CriteriaCard({ dimension, criteria, evidence }: EvaluationDimension)
EvidenceCard({ source, dataDate, aiGenerated, demo }: { source?: string; dataDate?: number; aiGenerated?: boolean; demo?: boolean })
ScoreCard({ scores, demo }: { scores: AssistantScore[]; demo: boolean }) // demo → 「演示数据」标识；无有效分 → 「待真实评测」
CompareTable({ assistants, dimensions }: { assistants: AssistantProfileView[]; dimensions: readonly EvaluationDimension[] }) // 含 demo 标识
```

**Steps:**
- [x] **Step 1:** 实现 5 个组件，均为服务端可用的纯函数组件，不访问数据库。
- [x] **Step 2:** `ScoreCard` / `CompareTable` 用 `EVALUATION_DIMENSIONS` 顺序渲染维度，score 显示 0–100 与口径摘要。
- [x] **Step 3:** 演示标注：`demo=true` 显示醒目「演示数据」徽标；无 published 且 demo=false 评分时显示「待真实评测」。

**验证:** `npm run typecheck` / `npm run lint`；在页面中临时挂接组件目视检查样式与标识。

---

## Task 5: Markdown 子集安全渲染器

**对应 tasks.md:** 2.7
**目标:** 自写白名单解析器，防 XSS，不引入 MDX/新依赖。

**Files:**
- Create: `lib/markdown.ts`, `components/content/markdown-content.tsx`, `tests/lib/markdown.test.ts`

**Interfaces:**

```ts
export type MarkdownToken =
  | { type: 'h2' | 'h3'; text: string }
  | { type: 'ul'; items: InlineToken[][] }
  | { type: 'p'; tokens: InlineToken[] }
export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'strong'; value: string }
  | { type: 'link'; text: string; href: string } // 仅 http/https
export function parseMarkdown(src: string): MarkdownToken[]
// MarkdownContent({ source }: { source: string }) 把 token 渲染为 <h2>/<h3>/<ul>/<li>/<strong>/<a target=_blank rel=noopener>
```

**Steps:**
- [x] **Step 1:** `lib/markdown.ts` 解析 `## ` / `### ` / `- ` / `**text**` / `[text](url)`；转义所有 `<`、`>` 为实体；非 http(s) 链接降级为纯文本。
- [x] **Step 2:** `components/content/markdown-content.tsx` 将 token 映射为 React 元素，链接带 `target="_blank" rel="noopener noreferrer"`。
- [x] **Step 3:** 单测覆盖 XSS 向量：`<script>alert(1)</script>`、`[x](javascript:alert(1))`、`<img onerror=...>`、合法 https 链接。

**验证:** `npx vitest run tests/lib/markdown.test.ts`（断言输出不含可执行标签、javascript: 链接变纯文本）；`npm run typecheck`。

---

## Task 6: 评测知识库 /wiki（列表 + 详情 + 草稿 404）

**对应 tasks.md:** 3.1, 3.2, 3.3
**目标:** 场景 tab + 维度下拉客户端筛选，详情页四卡 + 相关词条互链，草稿 404。

**Files:**
- Create: `app/wiki/page.tsx`, `app/wiki/[slug]/page.tsx`, `app/wiki/wiki-browser.tsx`（客户端筛选）, `lib/wiki-filters.ts`, `components/content/wiki-list-item.tsx`
- Test: `tests/lib/wiki-filters.test.ts`

**Interfaces:**

```ts
export const WIKI_SCENARIOS = ['电商导购', '购物决策', '售后客服'] as const
export function filterWikiEntries(entries: WikiEntryView[], scenario?: string, dimensionId?: string): WikiEntryView[]
// 详情页 props: { params: Promise<{ slug: string }> }；notFound() 处理草稿/不存在
```

**Steps:**
- [x] **Step 1:** 列表页服务端取 `listWikiEntries`，客户端组件按场景 tab（默认「电商导购」）与维度下拉（`EVALUATION_DIMENSIONS`）筛选。
- [x] **Step 2:** 详情页用 `getWikiBySlug`（已过滤 published），缺失即 `notFound()`；渲染定义卡、口径卡、证据卡、Markdown 正文、相关词条互链（按 tags 匹配）。
- [x] **Step 3:** 单测筛选逻辑；确认 sitemap 后续任务不收录草稿（Task 12）。

**验证:** `npm test`；手动：草稿 slug 返回 404，切换场景/维度列表正确变化。

---

## Task 7: 助手档案 /assistants（列表 + 详情）

**对应 tasks.md:** 4.1, 4.2
**目标:** 助手卡片列表（名称/厂商/定位/综合分）与详情页（客观信息 + 九维度评分卡）。

**Files:**
- Create: `app/assistants/page.tsx`, `app/assistants/[slug]/page.tsx`, `components/content/assistant-card.tsx`

**Interfaces:**
```ts
AssistantCard({ profile, averageScore }: { profile: AssistantProfileView; averageScore?: number })
// 详情页：厂商/入口(entryUrl)/能力范围(capability) + <ScoreCard scores demo />
```

**Steps:**
- [x] **Step 1:** 列表页取 `listAssistantProfiles` 渲染卡片；草稿不可见。
- [x] **Step 2:** 详情页取 `getAssistantBySlug`（已过滤 published），缺失 `notFound()`；渲染 `getScoresForAssistant` 结果，空态「待真实评测」。
- [x] **Step 3:** 预留「加入对比」按钮位（Task 8 的 4.5 补全跳转）。

**验证:** `npm run typecheck`；手动：已发布助手展示评分卡，草稿返回 404。

---

## Task 8: 横向对比 /compare

**对应 tasks.md:** 4.3, 4.4, 4.5
**目标:** ids 参数校验 2–4 slug，九维度对比矩阵，异常处理，档案页加入对比入口。

**Files:**
- Create: `app/compare/page.tsx`, `lib/compare.ts`, `tests/lib/compare.test.ts`
- Modify: `app/assistants/[slug]/page.tsx`（4.5 加入对比入口）

**Interfaces:**

```ts
export type CompareResult =
  | { ok: true; ids: string[]; truncated: boolean; ignored: string[] }
  | { ok: false; reason: 'too-few' }
export function parseCompareIds(raw: string | undefined, publishedSlugs: string[]): CompareResult
// <2 → too-few；>4 → 取前4并提示；无效/草稿 slug → 忽略；有效<2 → 引导界面
```

**Steps:**
- [x] **Step 1:** `lib/compare.ts` 纯函数解析逗号分隔 ids，按已发布 slug 白名单过滤。
- [x] **Step 2:** 页面渲染 `CompareTable`，无有效项/不足 2 显示引导（链接回 /assistants）。
- [x] **Step 3:** 档案页加「加入对比」入口，跳转 `/compare?ids=<slug>,...`。
- [x] **Step 4:** 单测：<2、>4、无效 slug、混合场景；demo 标识断言。

**验证:** `npx vitest run tests/lib/compare.test.ts`；手动：`/compare?ids=a,b` 200，`/compare` 显示引导，超 4 取前 4 有提示。

---

## Task 9: 评测文章 /reviews（列表 + 详情 + 互链）

**对应 tasks.md:** 5.1, 5.2, 5.3
**目标:** 文章按发布日期倒序列出，详情正文 + 关联助手/维度可点击互链，草稿 404。

**Files:**
- Create: `app/reviews/page.tsx`, `app/reviews/[slug]/page.tsx`

**Interfaces:**
```ts
// 列表：listReviewArticles(db) 已按 publishedAt DESC
// 详情：getReviewBySlug → notFound()；body 经 <MarkdownContent>
// related_assistants → /assistants/[slug]；related_dimensions → /wiki?dimension=<id>
```

**Steps:**
- [x] **Step 1:** 列表页展示标题/摘要/发布日期，倒序。
- [x] **Step 2:** 详情页渲染 Markdown 正文，关联助手渲染为链接，关联维度渲染为 `/wiki?dimension=` 标签。
- [x] **Step 3:** 草稿 slug 返回 404。

**验证:** `npm run typecheck`；手动：点击关联标签跳转正确，草稿文章 404。

---

## Task 10: 方法论 /methodology 与数据说明 /about

**对应 tasks.md:** 6.1, 6.2
**目标:** 九维度逐项口径与证据要求（同源常量）；数据来源/审核流程/AI 生成与演示声明/免责声明。

**Files:**
- Create: `app/methodology/page.tsx`, `app/about/page.tsx`

**Interfaces:**
```ts
// /methodology 遍历 EVALUATION_DIMENSIONS 渲染 name/criteria/evidence（与首页同名同序）
// /about 静态文案：数据来源、数据日期更新机制、draft→in-review→published 审核流程、
//   「AI 生成·待人工复核」与 demo 演示声明、免责声明
```

**Steps:**
- [x] **Step 1:** `/methodology` 直接用共享常量渲染 9 项。
- [x] **Step 2:** `/about` 写清数据性质与免责声明，明确演示评分不代表真实评测结论。

**验证:** 手动对比 `/methodology` 与首页罗盘名称/顺序一致；`/about` 200 且声明可见。

---

## Task 11: 导航、权威外链与页脚

**对应 tasks.md:** 7.1, 7.2, 7.3
**目标:** 点亮二级入口、新增 3 个入口；配置并联网验证 4 个权威外链；页脚渲染外链。

**Files:**
- Modify: `components/site-header.tsx`, `components/site-footer.tsx`
- Create: `lib/authoritative-sites.ts`

**Interfaces:**
```ts
export interface AuthoritativeSite { name: string; url: string; description: string }
export const AUTHORITATIVE_SITES: readonly AuthoritativeSite[] = [
  { name: 'OpenCompass 司南', url: 'https://opencompass.org.cn', ... },
  { name: 'SuperCLUE',        url: 'https://www.superclueai.com', ... },
  { name: 'C-Eval',           url: 'https://cevalbenchmark.com', ... },
  { name: 'CMMLU',            url: 'https://github.com/haonan-li/CMMLU', ... },
]
// 导航项：/ /wiki /assistants /reviews /compare /methodology /about，全部 ready=true
```

**Steps:**
- [x] **Step 1:** 逐个 `curl -I` 验证 4 个外链可达（实施前完成，记录结果）。
- [x] **Step 2:** header 去掉 `ready` 禁用逻辑，桌面与移动渲染同一组入口，点击后菜单收起。
- [x] **Step 3:** footer 遍历 `AUTHORITATIVE_SITES` 渲染链接，`target="_blank" rel="noopener noreferrer"`。

**验证:** `curl -I` 4 个 URL 均 200/可达；手动检查桌面/移动导航点击与外链 rel 属性、新标签打开。

---

## Task 12: sitemap 与 robots

**对应 tasks.md:** 7.4, 7.5
**目标:** 动态 sitemap 只收录 published，robots 允许主流爬虫并指向 sitemap。

**Files:**
- Create: `app/sitemap.ts`, `app/robots.ts`, `tests/lib/sitemap.test.ts`

**Interfaces:**
```ts
// app/sitemap.ts: export default async function sitemap(): Promise<MetadataRoute.Sitemap>
// 基于 getAllPublishedContent(db) 生成 /<type>/<slug> URL；静态路由固定收录；排除草稿
// app/robots.ts: { rules: [{ userAgent: '*', allow: '/' }], sitemap: '<SITE_URL>/sitemap.xml' }
// 可抽 buildSitemapEntries(items): MetadataRoute.Sitemap 便于单测
```

**Steps:**
- [x] **Step 1:** 实现 sitemap，含静态路由 + published 动态路由，数据库不可用时降级为仅静态路由。
- [x] **Step 2:** 实现 robots 指向 `${SITE_URL}/sitemap.xml`。
- [x] **Step 3:** 单测：发布后含 URL、草稿不出现。

**验证:** `npx vitest run tests/lib/sitemap.test.ts`；手动访问 `/sitemap.xml` 与 `/robots.txt` 返回 200。

---

## Task 13: Admin 轻量审核后台

**对应 tasks.md:** 设计文档 D4（支撑 8.5，tasks.md 未单列）
**目标:** 列出 draft/in-review 内容按 type 分组，查看详情，提供 2 个 Server Action 走状态机。

**Files:**
- Modify: `app/admin/(protected)/page.tsx`
- Create: `app/admin/actions.ts`
- Test: `tests/lib/content-status.test.ts`（复用 assertTransition）

**Interfaces:**
```ts
'use server'
export async function submitForReview(id: string): Promise<void> // draft → in-review
export async function publishContent(id: string): Promise<void>   // in-review → published，经 assertTransition
// 列表查询：直接读 content_items where status in ('draft','in-review')，按 type 分组
```

**Steps:**
- [x] **Step 1:** 替换 admin 占位页，按 type 分组列出待审/草稿，展示标题/状态/标签/Markdown 正文渲染/评分。
- [x] **Step 2:** 实现 2 个 Server Action，读取当前 status 调 `assertTransition` 后更新 status + updatedAt；非法流转抛错。
- [x] **Step 3:** 操作后刷新列表（`revalidatePath('/admin')`）。

**验证:** 手动登录后：草稿可被「提交审核」→ in-review →「发布」→ published；非法流转报错；前台随后可见已发布内容。

---

## Task 14: AI 种子内容脚本

**对应 tasks.md:** 8.1, 8.2, 8.3, 8.4
**目标:** 生成 18 wiki + 6 助手 + 3 文章草稿，固定 slug + upsert，明确 demo 边界。

**Files:**
- Create: `scripts/seed-content.ts`
- Modify: `package.json`（新增 `"db:seed": "tsx scripts/seed-content.ts"`）

**Interfaces / 数据:**

```ts
// 18 wiki：9 维度口径 + 核心术语 + 场景指南；aiGenerated=true, demo=false → 草稿待审核发布
// 6 助手档案：aiGenerated=true, demo=true，附演示评分（assistant_scores） → 默认 draft
// 3 文章：电商横评 / 幻觉控制实测 / 售后场景对比；aiGenerated=true, demo=true → 默认 draft
// 每条：固定 slug + dataDate(时间戳) + summary/tags/source；存在则跳过（按 slug 查重）
```

**Steps:**
- [x] **Step 1:** 写脚本插入基表（status=draft）+ 各扩展表 + 演示评分；专业 wiki 用 demo=false，助手评分/文章用 demo=true。
- [x] **Step 2:** 用 slug 唯一约束实现幂等：已存在则跳过，重复执行不产生重复行。
- [x] **Step 3:** 加 `db:seed` 脚本；确认所有种子都有 dataDate 与 aiGenerated=true（spec：缺标注则以 draft 写入）。

**验证:** 连续执行 `npm run db:seed` 两次，记录数不增长；查询库确认 18/6/3 与 demo 标记正确。

---

## Task 15: 本地执行 seed 与审核发布

**对应 tasks.md:** 8.5
**目标:** 在本地库跑 seed，经 admin 审核发布首批专业 wiki，验证前台可见、演示内容不可见。

**Files:** 无代码改动（操作任务，依赖 Task 13 + 14）

**Steps:**
- [x] **Step 1:** `npm run db:migrate && npm run db:seed`。
- [x] **Step 2:** 登录 `/admin`，审核发布首批专业 wiki（demo=false）；助手评分与横评文章保留 draft。
- [x] **Step 3:** 前台验证：wiki 列表/详情可见已发布词条；`/assistants/[slug]` 显示「待真实评测」；`/compare` 无真实评分显示引导。

**验证:** 手工逐页确认发布边界与空态符合 D5。

---

## Task 16: 单元测试补齐

**对应 tasks.md:** 9.1
**目标:** 为每个新 capability 补单元测试（筛选、参数校验、404、sitemap、Markdown XSS）。

**Files:**
- Create/Update: `tests/lib/wiki-filters.test.ts`, `tests/lib/compare.test.ts`, `tests/lib/markdown.test.ts`, `tests/lib/sitemap.test.ts`, `tests/lib/queries.test.ts`, `tests/lib/db/schema.test.ts`

**Steps:**
- [x] **Step 1:** 覆盖 wiki 场景/维度筛选、`/compare` 参数（<2/>4/无效 slug）、草稿按 slug 返回 undefined（404 前置）、sitemap 收录/排除草稿、Markdown XSS 向量。
- [x] **Step 2:** 确认 34 项既有测试无回归。

**验证:** `npm test` 全绿并统计用例数。

---

## Task 17: 全量验证、冒烟与文档收尾

**对应 tasks.md:** 9.2, 9.3, 9.4
**目标:** lint/typecheck/test/build 全绿，11 路由冒烟，更新文档。

**Files:**
- Modify: `README.md`, `DEPLOYMENT.md`（如有新增脚本 `db:seed` 或环境变量说明）

**Steps:**
- [x] **Step 1:** 依次运行 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build`，全部通过。
- [x] **Step 2:** `npm run dev` 逐页冒烟：11 路由 200、草稿 404、4 外链可达、评分卡/对比表 demo 标识与空态正确。
- [x] **Step 3:** README/DEPLOYMENT 补充 seed 脚本与审核流程说明。

**验证:** 上述四条命令无错误；冒烟清单逐项打勾；文档更新提交。

---

## 任务覆盖核对表（tasks.md 39 项）

| tasks.md | Task | tasks.md | Task | tasks.md | Task |
|---|---|---|---|---|---|
| 1.1 | T1 | 3.1 | T6 | 6.1 | T10 |
| 1.2 | T1 | 3.2 | T6 | 6.2 | T10 |
| 1.3 | T1 | 3.3 | T6 | 7.1 | T11 |
| 1.4 | T2 | 4.1 | T7 | 7.2 | T11 |
| 1.5 | T2 | 4.2 | T7 | 7.3 | T11 |
| 2.1 | T3 | 4.3 | T8 | 7.4 | T12 |
| 2.2 | T4 | 4.4 | T8 | 7.5 | T12 |
| 2.3 | T4 | 4.5 | T8 | 8.1 | T14 |
| 2.4 | T4 | 5.1 | T9 | 8.2 | T14 |
| 2.5 | T4 | 5.2 | T9 | 8.3 | T14 |
| 2.6 | T4 | 5.3 | T9 | 8.4 | T14 |
| 2.7 | T5 | | | 8.5 | T15 |
| | | | | 9.1 | T16 |
| | | | | 9.2/9.3/9.4 | T17 |

额外覆盖：设计文档 D4「admin 轻量审核 + 2 个 Server Action」→ T13（tasks.md 未单列，8.5 依赖）。39 项任务 100% 覆盖。
