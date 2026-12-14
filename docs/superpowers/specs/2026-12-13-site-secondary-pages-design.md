---
comet_change: site-secondary-pages
role: technical-design
canonical_spec: openspec
archived-with: 2026-12-13-site-secondary-pages
status: final
---

# Site Secondary Pages — Technical Design

## Context

totalk.ai 已上线（Next.js 15 App Router / React 19 / Drizzle / SQLite / Tailwind 3.4），但只有首页与 admin 占位页。导航预埋 `/wiki`、`/assistants`、`/reviews` 为禁用态，`/compare` 无入口，页脚无链接。首页九维度罗盘无处解释口径。本次补齐全部二级页面、专业内容分类、权威外链，让「评分有依据、数据可溯源」落地。

上游 OpenSpec change `site-secondary-pages` 已锁定范围（6 新增 + 1 修改 capability，40 项任务）。本设计文档聚焦技术实现细节，不重写 proposal/spec。

## Goals / Non-Goals

**Goals**
- 11 个路由全部可访问、有正确内容或明确空态，消除「即将上线」。
- 内容数据模型与九维度体系统一，wiki/助手/文章/对比共享单一真相源。
- 专业 wiki 内容经审核发布；演示评分不误导（显式标注或留草稿）。
- 页脚 4 个权威中文评测外链；sitemap/robots 随发布自动更新。

**Non-Goals**
- 不改九维度定义；不自动抓取第三方数据；不做账号/评论/支付；不改 admin 登录与部署配置。

## Decisions

### D1 内容存储：公共基表 + 扩展表，全部存 SQLite

沿用 `content_items`（已存在）。新增可空元数据列：`summary`、`tags`(JSON text)、`source`、`dataDate`(int 时间戳)、`aiGenerated`(int bool)、`demo`(int bool)。
扩展表通过 `content_id` 关联基表 id：

- `wiki_entries(content_id, dimension, method, scenario, term, body)` — 四维标签存 kebab-case 字符串，`body` 存 Markdown 子集文本。
- `assistant_profiles(content_id, vendor, entry_url, capability, summary)` — 客观信息。
- `review_articles(content_id, body, related_assistants JSON, related_dimensions JSON)`。
- `assistant_scores(id, assistant_id, dim_id, score int, evidence text)` — 规范化，一维一行，`assistant_id` 指向 `assistant_profiles.content_id`，`dim_id` 引用 `lib/evaluation-dimensions.ts` 的维度 id。

**理由**：slug 唯一/审核列表/sitemap 统一查基表；评分表规范化让维度变更无需改表，对比查询按 dim_id 聚合即可。
**备选**：单宽表（字段膨胀）、内容存仓库文件（admin 用不上、改内容需重新部署）、JSON 单字段评分（无法 SQL 过滤）— 均否决。

### D2 九维度单一真相源

`lib/evaluation-dimensions.ts` 导出：

```ts
export interface EvaluationDimension {
  id: string          // kebab-case，如 'requirement-clarification'
  name: string        // 中文名，如 '需求澄清'
  criteria: string    // 评分口径
  evidence: string    // 证据要求
}
export const EVALUATION_DIMENSIONS: readonly EvaluationDimension[]
```

首页 `COMPASS_DIMENSIONS`、wiki 维度筛选、评分卡、对比表、methodology 全部引用此常量。首页视觉不变（只替换数据源）。

### D3 Markdown 子集安全渲染器

`lib/markdown.ts` 导出 `renderMarkdown(src: string): ReactNode`（或返回结构化 token 由组件渲染）。白名单：

| 语法 | 输出 |
|---|---|
| `## ` / `### ` | `<h2>` / `<h3>` |
| `- ` | `<li>`（包裹 `<ul>`） |
| `**text**` | `<strong>` |
| `[text](http...)` | `<a href target=_blank rel=noopener>` |

所有其他 HTML 标签字符（`<`、`>`）转义为实体；链接仅允许 `http://` / `https://`，其余协议降级为纯文本。**不引入新依赖**，自写解析器配单元测试覆盖 XSS 向量。

### D4 轻量审核后台

扩展现有 `/admin` 占位页：列出 `status=draft|in-review` 的内容（按 type 分组），每条可查看详情（含 body 渲染、标签、评分），提供两个 Server Action：

- `submitForReview(id)` → draft → in-review
- `publishContent(id)` → in-review → published（走现有 `assertTransition`）

不做富文本编辑。seed 生成的内容即草稿，人工在后台审核决定发布或留草稿。

### D5 演示数据边界

- seed 生成的 wiki（方法论/术语/场景指南）：`aiGenerated=true`, `demo=false` → 审核后可发布。
- seed 生成的助手评分与横评文章：`aiGenerated=true`, `demo=true` → 默认留 draft。
- 前台：`publishedOnly()` 已过滤 draft；即使将来被误发布，`demo=true` 的内容在评分卡/对比表显示醒目「演示数据」标识，`/about` 声明数据性质。
- 空态：某助手无已发布评分时，评分卡显示「待真实评测」；`/compare` 无有效已发布评分时显示引导。

### D6 页面与组件结构

路由（`app/` 下）：

```
/wiki/page.tsx          场景 tab + 维度筛选（客户端组件读取 searchParams）
/wiki/[slug]/page.tsx   定义卡+口径卡+证据卡+正文+相关词条
/assistants/page.tsx    助手卡片列表
/assistants/[slug]/page.tsx  客观信息 + 评分卡
/reviews/page.tsx       文章列表（按 publishedAt 倒序）
/reviews/[slug]/page.tsx     正文 + 关联标签
/compare/page.tsx       ids 参数校验 + 对比矩阵
/methodology/page.tsx   九维度口径（来自 D2 常量）
/about/page.tsx         数据来源/审核流程/演示声明/免责声明
/sitemap.ts /robots.ts  metadata routes
```

组件（`components/content/`）：`definition-card`、`criteria-card`、`evidence-card`、`score-card`、`compare-table`、`markdown-content`、`assistant-card`、`wiki-list-item`。均用 Tailwind 默认 slate 色阶，不引入 UI 库。

### D7 权威外链配置

`lib/authoritative-sites.ts` 静态数组（名称/URL/一句话说明）：
OpenCompass 司南 `opencompass.org.cn`、SuperCLUE `superclueai.com`、C-Eval `cevalbenchmark.com`、CMMLU `github.com/haonan-li/CMMLU`。
页脚渲染，`target="_blank" rel="noopener noreferrer"`。实施前逐个 `curl` 验证可达。

## Risks / Trade-offs

| 风险 | 缓解 |
|---|---|
| Markdown 渲染 XSS | 白名单解析 + 实体转义 + 单测覆盖恶意输入 |
| 演示评分被误认为真实 | demo 标记 + 默认草稿 + 前台标识 + /about 声明 |
| 外链失效/指向非权威 | 实施前逐个联网验证；只收录可溯源机构 |
| 草稿内容泄露 | 复用 publishedOnly()，详情页非 published 返回 404，sitemap 排除 |
| seed 重复执行 | 固定 slug + 唯一约束 + upsert（存在则跳过） |
| 扩展表 join 复杂度 | 查询统一封装在 `lib/queries.ts`，页面不直接写 SQL |

## Test Strategy

- **单元**：筛选逻辑（场景/维度）、/compare 参数校验（<2 / >4 / 无效 slug）、草稿 404、sitemap 收录规则、Markdown 白名单转义（含 `<script>`、javascript: 链接）。
- **组件**：评分卡/对比表 demo 标识、空态「待真实评测」、外链 rel 属性。
- **冒烟**：11 路由 200、草稿 404、4 外链可达、`npm test` / typecheck / build 全绿；本地启动逐页检查。

## Migration Plan

1. 增量迁移：新增 4 张表 + 基表 6 个可空列，沿用现有迁移机制，验证可重复执行。
2. 本地跑 lint/typecheck/test/build（既有 34 项测试不回归）。
3. 合并 main 触发 CI（Linux runner）部署。
4. 部署后执行 seed 脚本生成草稿，admin 审核发布专业 wiki；评分/横评留草稿。
5. 回滚：删除扩展表与列即可；页面路由无状态，随代码回滚。

## Open Questions

- 权威外链实施前逐个验证可达性（已初筛 4 个）。
- Markdown 渲染器输出形态（ReactNode vs token 数组）实施时按组件复用度决定，优先 token 数组便于测试。
