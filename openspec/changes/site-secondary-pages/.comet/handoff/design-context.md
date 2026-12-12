# Comet Design Handoff

- Change: site-secondary-pages
- Phase: design
- Mode: compact
- Context hash: 2d4a0d452d08f5a2f0feda56b56f44496ba9a331c10ce0ce4482e08152e621ba

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/site-secondary-pages/proposal.md

- Source: openspec/changes/site-secondary-pages/proposal.md
- Lines: 1-47
- SHA256: 232301ade651ae7e83b2d4b634532104f92f70ac6284f1795055fb54ab2c320c

```md
## Why

totalk.ai 已上线，但所有二级页面都是「承诺了却没实现」的状态：导航里 `/wiki`、`/assistants`、`/reviews` 是禁用 `<span>`（显示「即将上线」），`/compare` 连入口都没有，页脚没有任何链接。首页自称「中文 AI 购物助手评测平台」并展示了九维度评测罗盘，却没有一处解释这些维度怎么评、评出来是什么。一个评测平台的可信度建立在「方法论可查、评分可溯、内容可复核」之上，当前站点缺的正是这层。本次一次性补齐全部二级页面与内容体系，把首页的承诺落成可访问的真实页面。

## What Changes

- 新增 `/wiki` 词条列表与 `/wiki/[slug]` 详情，采用**多维标签分类**：评测维度（复用首页九维度）、评测方法（benchmark / 人工盲评 / LLM-as-Judge / 真机实测）、应用场景（**电商导购 / 购物决策 / 售后客服**为默认聚焦）、指标术语（幻觉率 / 链接有效率 / 到手价计算等），支持按维度筛选与相关词条互链。
- 新增 `/assistants` 列表与 `/assistants/[slug]` 助手档案，含厂商、入口、能力范围与九维度评分卡。
- 新增 `/compare?ids=a,b`，支持 2–4 个助手的九维度横向对比矩阵。
- 新增 `/reviews` 列表与 `/reviews/[slug]` 评测文章详情。
- 新增 `/methodology` 评测方法总纲（九维度逐项评分口径与证据要求）与 `/about` 数据说明（来源、数据日期、免责声明、可信度承诺）。
- 点亮导航中禁用的二级入口，新增 `/compare`、`/methodology`、`/about` 入口；页脚新增 4 个权威中文大模型评测站外链（OpenCompass 司南、SuperCLUE、C-Eval、CMMLU），新窗口打开。
- 新增 `sitemap.xml` 与 `robots.txt`，收录已发布页面。
- 抽取首页九维度常量到共享模块，供 `/wiki`、`/assistants/[slug]`、`/compare`、`/methodology` 复用（首页视觉不变）。
- 引入可复用内容组件：定义卡、评分口径卡、证据卡、评分卡、对比表。
- 提供 AI 生成种子内容脚本，首批产出 **18 条 wiki 词条 + 6 个助手档案 + 3 篇评测文章**，全部标注「AI 生成 · 待人工复核」与数据日期。种子内容全部以草稿 + `demo=true` 写入；仅专业 wiki 词条（方法论/术语/场景指南）经审核发布，助手演示评分与横评文章默认留草稿，待真实数据替换后再发布（前台对这些助手显示「待真实评测」空态）。内容沿用现有草稿 → 审核 → 发布流转，草稿前台返回 404。

**非目标**（本次明确不做）：

- 不修改九维度定义本身，只做提取与解读。
- 不自动抓取第三方助手实时数据，不做真实评测采集。
- 不做用户账号、评论、支付或电商交易功能。
- 不改动 admin 登录机制与服务器/部署配置。

## Capabilities

### New Capabilities

- `evaluation-knowledge-base`: 评测知识库词条模型、四维标签分类、按场景/维度筛选、词条详情与互链、站内 SEO。
- `assistant-profiles`: AI 购物助手档案列表与详情、九维度评分卡、厂商与能力元数据。
- `assistant-comparison`: 2–4 个助手的九维度横向对比矩阵与选择入口。
- `evaluation-articles`: 评测文章列表、详情与关联助手/维度。
- `evaluation-transparency`: 评测方法总纲（九维度评分口径与证据要求）、数据说明与免责声明、AI 生成内容的标注规范。
- `site-navigation`: 全局导航点亮二级入口、页脚权威评测站外链、sitemap.xml 与 robots.txt。

### Modified Capabilities

- `content-repository`: 内容条目需扩展分类标签、来源、数据日期、评分数据等结构化元数据，以支撑上述页面的筛选、评分卡与溯源展示。

## Impact

- 新增路由：`/wiki`、`/wiki/[slug]`、`/assistants`、`/assistants/[slug]`、`/reviews`、`/reviews/[slug]`、`/compare`、`/methodology`、`/about`、`/sitemap.xml`、`/robots.txt`。
- 修改 `components/site-header.tsx`（`ready: false` → `true` 并新增入口）、`components/site-footer.tsx`（权威外链）、`app/page.tsx`（九维度常量提取）。
- 扩展 drizzle `content_items` 表及 `lib/queries.ts` 查询接口；保持草稿过滤与现有发布状态机不变。
- 新增 `components/` 下若干内容组件与 seed 脚本；新增依赖仅当 MDX 渲染确实需要时引入（否则用纯文本/Markdown 子集）。
- 权威外链为静态配置，实施前逐个验证可达性；外链使用 `target="_blank" rel="noopener noreferrer"`。
- AI 生成内容为演示性质，须显式标注，避免被误读为真实评测结论。
```

## openspec/changes/site-secondary-pages/design.md

- Source: openspec/changes/site-secondary-pages/design.md
- Lines: 1-92
- SHA256: 716503845de2f3b53111b4720eeb81cf5377aba43a9343fad445d51267988a8d

[TRUNCATED]

```md
## Context

totalk.ai 已上线并跑通 CI/CD，但当前只有一个有内容的首页与 admin 后台。导航预埋了 `/wiki`、`/assistants`、`/reviews` 三个禁用入口，`/compare` 无入口，页脚无链接。首页展示九维度评测罗盘却无处解释口径。数据层只有 `content_items` 公共基表（含 `type`/`slug`/`status`/时间戳）与三态发布状态机，前台查询已保证只读 `published`。

约束：沿用 Next.js 15 App Router + React 19 + Drizzle + SQLite + Tailwind 3.4；沿用现有发布状态机与 admin 审核后台；沿用 CI（Linux runner）构建部署，禁止从 Windows 传产物（避免 `better-sqlite3` ELF 问题）。

## Goals / Non-Goals

**Goals:**

- 让导航每个入口都指向一个真实、有内容、可访问的页面，消除「即将上线」。
- 建立可复用的内容组件与数据模型，使 wiki 词条、助手档案、文章、对比共享九维度评分体系。
- 以「电商导购 / 购物决策 / 售后客服」为默认场景维度，同时涵盖能力/方法/术语三类知识。
- 提供方法论与数据说明页，让「评分有依据、数据可溯源」的承诺落地。
- 首批 AI 生成种子内容，显式标注 AI 生成与演示性质，经审核后发布。

**Non-Goals:**

- 不改九维度定义本身；不自动抓取第三方数据；不做用户账号/评论/支付；不改 admin 登录与部署配置。

## Decisions

### D1：内容模型采用「公共基表 + 扩展表」

沿用 schema 注释已确立的模式：`content_items` 存公共字段（id/type/slug/title/status/时间戳），各类型专属字段放独立扩展表 `wiki_entries`、`assistant_profiles`、`review_articles`，通过 `content_id` 关联。

**理由**：slug 唯一校验、审核后台统一列表、sitemap 跨类型生成都只需查基表；扩展表让各类型字段独立演进，避免一张宽表塞满 nullable 列。
**备选**：单表宽表（每类型字段带 nullable）→ 拒绝，字段膨胀且无法约束类型专属必填项。

### D2：分类用「多维标签」而非单一树形目录

`wiki_entries` 带 `dimension`（评测维度，复用九维度）、`method`（评测方法）、`scenario`（应用场景）、`term`（术语）四类标签字段，一篇词条可属于多个维度。`/wiki` 列表页按场景 tab（电商导购/购物决策/售后客服）与维度筛选。

**理由**：用户要「涵盖各种方向但场景聚焦电商」——单一树形分类会把一篇词条锁死在一个类目下，多维标签才能交叉检索。首页九维度恰是电商购物专用，天然成为筛选主轴。
**备选**：单一 `category` 枚举 → 拒绝，无法表达「一篇词条同时属于幻觉控制与购物决策」。

### D3：九维度常量提取到共享模块

把首页 `COMPASS_DIMENSIONS` 移到 `lib/evaluation-dimensions.ts`，导出维度 id/名称/评分口径/证据要求。首页、wiki 筛选、助手评分卡、对比矩阵、methodology 全部引用同一份。

**理由**：单一真相源，避免多处硬编码漂移——评测平台最忌讳维度口径不一致。
**备选**：各页各自维护 → 拒绝，必然漂移。

### D4：内容组件化

新建 `components/content/` 下：定义卡（术语）、口径卡（维度评分标准）、证据卡（来源+数据日期）、评分卡（九维度）、对比表。列表页与详情页由组件拼装。

**理由**：5 类页面共享大量展示模式，组件化保证视觉一致、减少重复。Tailwind 默认 slate 色阶即设计令牌，不引入新依赖。
**备选**：每页内联 JSX → 拒绝，重复且不一致。

### D5：AI 种子内容走「脚本生成 → 草稿 → 审核 → 发布」

新增 `scripts/seed-content.ts`，输出草稿记录（status=draft）写入数据库，全部带 ` ai_generated` 标记与 `data_date`。演示评分在 UI 上显式标注「演示数据」。内容经 `/admin` 审核后发布。

**理由**：站点冷启动需要内容，但评测平台可信度不能靠未经标注的 AI 内容撑——标注 + 审核闭环是底线。
**备选**：直接发布 AI 内容 → 拒绝，损害可信度。

### D6：SEO 与外链为静态配置

`sitemap.xml` / `robots.txt` 用 Next.js `app/sitemap.ts` / `app/robots.ts` 动态生成（基于已发布内容）。页脚权威链接以静态数组配置于 `lib/authoritative-sites.ts`，每项含名称/URL/说明，外链 `target="_blank" rel="noopener noreferrer"`。

**理由**：sitemap 需随内容更新自动变化，用 metadata route 而非手写静态文件；外链是少量稳定数据，静态配置足够且易校验。
**备选**：外链存数据库 → 拒绝，无管理需求且增加查询开销。

### D7：MDX 渲染回避

正文用 Markdown 子集（标题/列表/链接/加粗）以纯文本存储与渲染，不引入 MDX 编译链。若后续需要复杂交互再评估。

**理由**：现有依赖无 MDX，引入会增加构建复杂度与 CVE 面；种子内容为结构化短文本，Markdown 子集够用。
**备选**：引入 `@next/mdx` → 暂缓，非必要依赖。

## Risks / Trade-offs

- **[演示数据被误认为真实评测]** → 所有 AI 生成内容显式标注「AI 生成·待复核」，演示评分在评分卡与对比表上标注「演示数据」，`/about` 说明数据性质与免责声明。
- **[权威外链失效或指向非权威站]** → 实施前逐个联网验证可达性与域名归属；只收录上海 AI 实验室（OpenCompass）、CLUE 团队（SuperCLUE）、上海交大/清华（C-Eval）、学术开源（CMMLU）等可溯源机构。
- **[多维标签导致筛选交互复杂]** → 采用场景 tab + 维度下拉的轻量客户端筛选，不做全文搜索（搜索留作后续 change）；首屏按场景默认排序。
- **[扩展表增加查询复杂度]** → 列表页用一次 join 查询基表+扩展表，详情页按 slug 查基表再按 type 取扩展；查询封装在 `lib/queries.ts`，页面不直接碰 SQL。
- **[草稿内容泄露]** → 复用现有 `publishedOnly()`，详情页对非 published 返回 404；sitemap 只收录 published。
- **[seed 脚本重复执行产生重复内容]** → slug 唯一约束兜底，脚本用固定 slug + upsert 语义，重复执行不产生重复记录。

```

Full source: openspec/changes/site-secondary-pages/design.md

## openspec/changes/site-secondary-pages/tasks.md

- Source: openspec/changes/site-secondary-pages/tasks.md
- Lines: 1-65
- SHA256: d92e0b50e0fe5641be380d6ecc64b8515befd3401c5745fd5d442734461f7902

```md
## 1. 数据模型与共享基础

- [ ] 1.1 在 `lib/db/schema.ts` 为 `content_items` 增加可空元数据字段 `summary` / `tags` / `source` / `dataDate` / `aiGenerated`
- [ ] 1.2 新建扩展表 `wiki_entries`、`assistant_profiles`、`review_articles`，含 `content_id` 关联基表与类型专属字段（标签/评分/关联）
- [ ] 1.3 编写增量迁移并验证可重复执行（对照 content-repository 迁移幂等需求）
- [ ] 1.4 抽取 `lib/evaluation-dimensions.ts`：导出九维度的 id / 名称 / 评分口径 / 证据要求，作为单一真相源
- [ ] 1.5 修改 `app/page.tsx` 引用共享九维度常量，确认首页视觉不变、构建通过

## 2. 查询层与内容组件

- [ ] 2.1 扩展 `lib/queries.ts`：按 type 关联扩展表的统一查询入口，保持 `publishedOnly` 过滤
- [ ] 2.2 新建 `components/content/definition-card.tsx`（定义卡：术语+一句话解释）
- [ ] 2.3 新建 `components/content/criteria-card.tsx`（评分口径卡：维度+口径+证据要求）
- [ ] 2.4 新建 `components/content/evidence-card.tsx`（证据卡：来源+数据日期）
- [ ] 2.5 新建 `components/content/score-card.tsx`（九维度评分卡，演示数据标注）
- [ ] 2.6 新建 `components/content/compare-table.tsx`（2–4 助手九维度对比表）
- [ ] 2.7 实现轻量 Markdown 子集渲染器（标题/列表/链接/加粗），不引入 MDX 依赖

## 3. 评测知识库 /wiki

- [ ] 3.1 实现 `/wiki` 列表页：场景 tab（电商导购/购物决策/售后客服）+ 维度下拉客户端筛选
- [ ] 3.2 实现 `/wiki/[slug]` 详情页：定义/口径/证据卡 + 来源数据日期 + 相关词条互链
- [ ] 3.3 未发布 slug 返回 404；草稿内容不出现在列表与 sitemap

## 4. 助手档案 /assistants 与对比 /compare

- [ ] 4.1 实现 `/assistants` 列表页：助手卡片（名称/厂商/定位/综合分）
- [ ] 4.2 实现 `/assistants/[slug]` 详情页：厂商/入口/能力范围 + 九维度评分卡（D5 演示标注）
- [ ] 4.3 实现 `/compare`：解析 `ids` 参数，校验 2–4 个 slug，渲染九维度对比矩阵
- [ ] 4.4 处理异常参数：少于 2 个展示引导、超过 4 个取前 4 并提示、无效 slug 忽略
- [ ] 4.5 在档案页添加「加入对比」入口，可跳转到 `/compare?ids=...`

## 5. 评测文章 /reviews

- [ ] 5.1 实现 `/reviews` 列表页：已发布文章按发布日期倒序
- [ ] 5.2 实现 `/reviews/[slug]` 详情页：正文 + 关联助手链接 + 关联维度标签
- [ ] 5.3 关联助手/维度标签可点击跳转到对应档案页与 wiki 筛选/词条页

## 6. 方法论 /methodology 与数据说明 /about

- [ ] 6.1 实现 `/methodology`：九维度逐项评分口径与证据要求（来自共享常量）
- [ ] 6.2 实现 `/about`：数据来源、审核流程、AI 生成/演示数据声明、免责声明

## 7. 导航、页脚与 SEO

- [ ] 7.1 更新 `components/site-header.tsx`：点亮 `/wiki`、`/assistants`、`/reviews`，新增 `/compare`、`/methodology`、`/about` 入口，桌面与移动一致
- [ ] 7.2 新建 `lib/authoritative-sites.ts`：配置 OpenCompass / SuperCLUE / C-Eval / CMMLU（名称/URL/说明），逐个联网验证可达性
- [ ] 7.3 更新 `components/site-footer.tsx`：渲染 4 个权威外链，`target="_blank" rel="noopener noreferrer"`
- [ ] 7.4 实现 `app/sitemap.ts`：动态收录 published 页面，排除草稿，随内容更新
- [ ] 7.5 实现 `app/robots.ts`：允许主流爬虫并指向 sitemap

## 8. AI 种子内容

- [ ] 8.1 新建 `scripts/seed-content.ts`：生成 18 条 wiki 词条草稿（九维度口径 + 核心术语 + 场景指南）
- [ ] 8.2 扩展脚本生成 6 个助手档案草稿（演示评分显式标注）
- [ ] 8.3 扩展脚本生成 3 篇评测文章草稿（电商横评/幻觉控制实测/售后场景对比）
- [ ] 8.4 所有种子内容带 `aiGenerated=true`、数据日期与固定 slug（upsert 语义，重复执行不重复写入）
- [ ] 8.5 在本地数据库执行 seed，经 admin 审核发布首批内容并验证前台可见

## 9. 验证与收尾

- [ ] 9.1 为每个新 capability 补单元测试（筛选逻辑、参数校验、404、sitemap 收录）
- [ ] 9.2 本地跑 lint / typecheck / 全量测试 / `next build`，确认无回归
- [ ] 9.3 启动本地服务逐页冒烟：所有二级路由 200、草稿 404、外链可达、评分标注正确
- [ ] 9.4 更新 README / DEPLOYMENT 文档（如有新增脚本或环境变量）
```

## openspec/changes/site-secondary-pages/specs/assistant-comparison/spec.md

- Source: openspec/changes/site-secondary-pages/specs/assistant-comparison/spec.md
- Lines: 1-35
- SHA256: 4a6fb4299bccc329cd2f8e4c6a5f211b73b1dfeaae664767340939446afb523e

```md
## ADDED Requirements

### Requirement: 横向对比页面

系统 SHALL 提供 `/compare` 页面，通过 `ids` 查询参数接收 2–4 个已发布助手的 slug，以九维度对比矩阵展示各助手评分，并支持从档案页选择助手进入对比。

#### Scenario: 带有效参数访问对比

- **WHEN** 访客访问 `/compare?ids=assistant-a,assistant-b`
- **THEN** 系统返回 200 并以矩阵形式并排展示两个助手的九维度评分

#### Scenario: 参数数量不足

- **WHEN** 访客访问 `/compare` 但 `ids` 参数助手数少于 2
- **THEN** 系统展示引导界面提示至少选择 2 个助手，不渲染空矩阵

#### Scenario: 参数数量超限

- **WHEN** 访客传入超过 4 个助手 slug
- **THEN** 系统仅取前 4 个渲染并提示上限，或拒绝并给出明确错误提示

#### Scenario: 参数含未发布或不存在的 slug

- **WHEN** `ids` 中含草稿状态或不存在的助手 slug
- **THEN** 系统忽略该项，仅对比剩余有效已发布助手；若有效项不足 2 则展示引导界面

#### Scenario: 演示数据标注

- **WHEN** 对比矩阵中包含演示评分
- **THEN** 矩阵上显示「演示数据」标识

#### Scenario: 助手无已发布真实评分

- **WHEN** 选中的助手只有 `demo=true` 的草稿评分、没有已发布真实评分
- **THEN** 该助手在矩阵中显示「待真实评测」而非演示分数，或整体展示空态引导
```

## openspec/changes/site-secondary-pages/specs/assistant-profiles/spec.md

- Source: openspec/changes/site-secondary-pages/specs/assistant-profiles/spec.md
- Lines: 1-39
- SHA256: 4a7f8145c704b0265a61626df96b461cbe6a74c9fc00c360ccf66e7d131e30fd

```md
## ADDED Requirements

### Requirement: 助手档案列表与详情

系统 SHALL 提供 `/assistants` 列表页与 `/assistants/[slug]` 详情页，列表展示已发布的助手档案卡片（名称、厂商、定位、综合分），详情展示厂商、入口、能力范围与九维度评分卡。

#### Scenario: 访问助手档案列表

- **WHEN** 访客访问 `/assistants`
- **THEN** 系统返回 200 并列出所有已发布助手档案，不展示草稿

#### Scenario: 访问助手档案详情

- **WHEN** 访客访问一个已发布助手的 `/assistants/[slug]`
- **THEN** 系统返回 200 并展示该助手的厂商、入口、能力范围与九维度评分卡

#### Scenario: 访问未发布助手详情

- **WHEN** 访客访问一个草稿状态助手的 `/assistants/[slug]`
- **THEN** 系统返回 404

### Requirement: 九维度评分卡

系统 SHALL 以共享九维度常量渲染助手评分卡，每个维度显示分数（0–100）、评分口径摘要与证据来源；演示数据须显式标注「演示数据」。

#### Scenario: 评分卡使用共享维度

- **WHEN** 渲染任一助手的评分卡
- **THEN** 九个维度名称与顺序来自 `lib/evaluation-dimensions.ts`，与首页罗盘一致

#### Scenario: 演示数据标注

- **WHEN** 展示一条标记为演示的评分
- **THEN** 评分卡上显示「演示数据」标识，避免被误认为真实评测结论

#### Scenario: 无已发布评分时展示空态

- **WHEN** 一个已发布助手档案没有任何 `published` 且 `demo=false` 的评分记录
- **THEN** 评分卡位置显示「待真实评测」空态，不展示任何演示分数
```

## openspec/changes/site-secondary-pages/specs/content-repository/spec.md

- Source: openspec/changes/site-secondary-pages/specs/content-repository/spec.md
- Lines: 1-41
- SHA256: be5eee99478d0db19da44f50366584c241ddd47b22a8a6c067bd96d1406f28aa

```md
## MODIFIED Requirements

### Requirement: 内容公共基表结构与唯一 slug

系统 SHALL 提供 `content_items` 公共基表，包含 `id`、`type`、`slug`、`title`、`status`、`created_at`、`updated_at`、`published_at` 字段，并对 `slug` 施加唯一约束。系统 SHALL 额外提供可空的结构化元数据字段（`summary`、`tags`、`source`、`dataDate`、`aiGenerated`、`demo`），供各内容类型扩展表关联与前台筛选/溯源展示使用。`demo=true` 标记演示数据，前台评分卡/对比表 MUST 对其显式标注。

#### Scenario: 插入重复 slug

- **WHEN** 写入一条 slug 与既有记录相同的 `content_items` 记录
- **THEN** 写入失败并返回唯一约束冲突错误

#### Scenario: 按类型与状态查询

- **WHEN** 按 `type` 与 `status` 组合查询内容
- **THEN** 查询命中 `(type, status)` 复合索引并返回匹配记录

#### Scenario: 结构化元数据可空

- **WHEN** 写入一条未提供 `source`、`dataDate`、`aiGenerated`、`demo` 的内容记录
- **THEN** 记录写入成功，上述字段为 null，不影响既有查询

#### Scenario: 演示数据显式标注

- **WHEN** 前台渲染一条 `demo=true` 的已发布内容
- **THEN** 评分卡或对比表上显示「演示数据」标识，避免被误认为真实评测结论

## ADDED Requirements

### Requirement: 按类型查询扩展内容

系统 SHALL 提供按 `type` 关联查询扩展表（wiki_entries / assistant_profiles / review_articles）的能力，且查询入口统一封装于 `lib/queries.ts`，继续保证只返回 `published` 记录。

#### Scenario: 查询 wiki 类型内容含扩展字段

- **WHEN** 通过统一查询入口按 `type='wiki'` 查询
- **THEN** 返回记录包含基表字段与 wiki_entries 扩展字段，且仅含已发布记录

#### Scenario: 草稿扩展内容不返回

- **WHEN** 一条 wiki 扩展内容处于 draft 状态
- **THEN** 统一查询入口不返回该记录
```

## openspec/changes/site-secondary-pages/specs/evaluation-articles/spec.md

- Source: openspec/changes/site-secondary-pages/specs/evaluation-articles/spec.md
- Lines: 1-34
- SHA256: 9b0a8fbbee6d47bb94a12be65fdc19d0aa9dba22a35787dbf57b73082022756d

```md
## ADDED Requirements

### Requirement: 评测文章列表与详情

系统 SHALL 提供 `/reviews` 列表页与 `/reviews/[slug]` 详情页，列表展示已发布评测文章（标题、摘要、发布日期），详情展示正文、关联助手与关联维度。

#### Scenario: 访问评测文章列表

- **WHEN** 访客访问 `/reviews`
- **THEN** 系统返回 200 并列出所有已发布评测文章，按发布日期倒序

#### Scenario: 访问评测文章详情

- **WHEN** 访客访问一个已发布文章的 `/reviews/[slug]`
- **THEN** 系统返回 200 并展示正文与关联的助手链接、维度标签

#### Scenario: 访问未发布文章

- **WHEN** 访客访问草稿状态文章的 `/reviews/[slug]`
- **THEN** 系统返回 404

### Requirement: 文章与助手/维度互链

系统 SHALL 允许评测文章关联一个或多个助手 slug 与九维度中的若干维度，并在详情页以可点击形式呈现，指向对应助手档案与 wiki 维度词条。

#### Scenario: 点击文章中的关联助手

- **WHEN** 访客点击评测文章详情中的关联助手标签
- **THEN** 跳转到该助手的 `/assistants/[slug]` 页面

#### Scenario: 点击文章中的关联维度

- **WHEN** 访客点击评测文章详情中的关联维度标签
- **THEN** 跳转到对应的 wiki 维度筛选或词条页
```

## openspec/changes/site-secondary-pages/specs/evaluation-knowledge-base/spec.md

- Source: openspec/changes/site-secondary-pages/specs/evaluation-knowledge-base/spec.md
- Lines: 1-57
- SHA256: a984cce7fcc95625d51b01463962d8d139ea9d56f9a4230a37f7ffe13e144037

```md
## ADDED Requirements

### Requirement: 词条列表与多维标签分类

系统 SHALL 提供 `/wiki` 词条列表页，按四维标签（评测维度、评测方法、应用场景、指标术语）组织词条，并支持按应用场景 tab 与评测维度筛选。默认聚焦场景为电商导购、购物决策、售后客服。

#### Scenario: 访问知识库列表

- **WHEN** 访客访问 `/wiki`
- **THEN** 系统返回 200 并展示已发布词条列表，默认按场景「电商导购」筛选

#### Scenario: 按场景筛选

- **WHEN** 访客选择场景 tab「售后客服」
- **THEN** 列表仅展示 `scenario` 标签含「售后客服」的已发布词条

#### Scenario: 按维度筛选

- **WHEN** 访客在维度下拉选择「幻觉控制」
- **THEN** 列表仅展示 `dimension` 标签含「幻觉控制」的已发布词条

### Requirement: 词条详情与互链

系统 SHALL 提供 `/wiki/[slug]` 详情页，展示词条定义、评量口径、证据与来源数据日期，并展示相关词条链接。未发布词条 MUST 返回 404。

#### Scenario: 访问已发布词条

- **WHEN** 访客访问一个 `status=published` 的词条 slug
- **THEN** 页面展示定义、口径、证据卡与来源数据日期，并列出相关词条链接

#### Scenario: 访问草稿词条

- **WHEN** 访客直接访问一个 `status=draft` 的词条 slug
- **THEN** 系统返回 404，不展示任何内容

### Requirement: 词条结构化元数据

系统 SHALL 为每条 wiki 词条存储 `dimension`、`method`、`scenario`、`term` 四类标签、来源与数据日期，且这些元数据 SHALL 随内容一同发布与审核。

#### Scenario: 发布带标签的词条

- **WHEN** admin 审核发布一条带 `scenario=购物决策`、`dimension=决策质量` 的词条
- **THEN** 前台列表可按这两个标签检索到该词条

### Requirement: 种子内容的发布边界

系统 SHALL 允许 AI 生成的专业 wiki 词条（方法论/术语/场景指南）经审核发布，但 MUST NOT 将 `demo=true` 的演示评分或演示横评文章作为已发布内容对前台可见。

#### Scenario: 专业 wiki 词条可发布

- **WHEN** admin 审核一条 `aiGenerated=true, demo=false` 的专业 wiki 词条
- **THEN** 该词条可发布为 published 并在前台可见

#### Scenario: 演示内容默认留草稿

- **WHEN** seed 脚本生成 `demo=true` 的助手评分或横评文章
- **THEN** 该内容保持 draft 状态，前台不可见，直至人工替换为真实数据后发布
```

## openspec/changes/site-secondary-pages/specs/evaluation-transparency/spec.md

- Source: openspec/changes/site-secondary-pages/specs/evaluation-transparency/spec.md
- Lines: 1-43
- SHA256: 0795ea61405603051f0787d6bffc1b43d7d562ad621f3eff8c7b5bd62741a9b5

```md
## ADDED Requirements

### Requirement: 评测方法总纲页

系统 SHALL 提供 `/methodology` 页面，逐一解释九维度的评分口径与证据要求，口径内容 MUST 来自共享九维度常量，与首页罗盘、评分卡保持一致。

#### Scenario: 访问方法总纲

- **WHEN** 访客访问 `/methodology`
- **THEN** 系统返回 200 并展示九个维度，每个含名称、评分口径与证据要求

#### Scenario: 口径与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的维度名称
- **THEN** 两者名称与顺序完全一致（同源常量）

### Requirement: 数据说明与免责声明页

系统 SHALL 提供 `/about` 页面，说明数据来源、数据日期更新机制、内容审核流程、演示数据性质与免责声明。

#### Scenario: 访问数据说明

- **WHEN** 访客访问 `/about`
- **THEN** 系统返回 200 并展示数据来源说明、审核流程、演示数据声明与免责声明

#### Scenario: 演示数据声明可见

- **WHEN** 访客阅读 `/about`
- **THEN** 页面明确说明 AI 生成内容与演示评分不代表真实评测结论

### Requirement: AI 生成内容标注

系统 SHALL 对所有 AI 生成的种子内容施加「AI 生成·待人工复核」标记与数据日期，且该标记 SHALL 在前台内容上可见。

#### Scenario: 前台展示 AI 生成内容

- **WHEN** 访客查看一条标记为 AI 生成的内容
- **THEN** 页面显示「AI 生成·待人工复核」标识与数据日期

#### Scenario: 未标注内容不得作为种子发布

- **WHEN** seed 脚本生成的内容缺少数据日期或 AI 标记
- **THEN** 该内容以 draft 状态写入且不得被前台可见
```

## openspec/changes/site-secondary-pages/specs/site-navigation/spec.md

- Source: openspec/changes/site-secondary-pages/specs/site-navigation/spec.md
- Lines: 1-48
- SHA256: 1472fc9ce3b175558bc188b76476a691be7b4eec11e6ece0af9afddee995eec9

```md
## ADDED Requirements

### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航中提供指向 `/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口，桌面端与移动端一致，替换原有禁用态「即将上线」。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「评测知识库」
- **THEN** 跳转到 `/wiki` 并返回 200，不再显示禁用态

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击任一二级页面入口
- **THEN** 跳转到对应页面且菜单正确收起

### Requirement: 页脚权威评测站外链

系统 SHALL 在全局页脚展示 4 个权威中文大模型评测站外链（OpenCompass 司南、SuperCLUE、C-Eval、CMMLU），每项含名称与一句话说明，使用 `target="_blank" rel="noopener noreferrer"`。

#### Scenario: 页脚外链可点击

- **WHEN** 访客点击页脚「OpenCompass 司南」链接
- **THEN** 在新标签页打开 `opencompass.org.cn`，原页面保持不变

#### Scenario: 外链安全属性

- **WHEN** 渲染任一页脚外链
- **THEN** 该链接含 `rel="noopener noreferrer"` 属性

### Requirement: sitemap 与 robots

系统 SHALL 提供动态生成的 `/sitemap.xml` 与 `/robots.txt`，sitemap 仅收录 `status=published` 的页面且随内容发布自动更新，robots 允许主流爬虫抓取并指向 sitemap。

#### Scenario: sitemap 收录已发布内容

- **WHEN** 一条内容从 draft 发布为 published
- **THEN** `/sitemap.xml` 自动包含该内容对应 URL

#### Scenario: sitemap 排除草稿

- **WHEN** 数据库中存在草稿内容
- **THEN** `/sitemap.xml` 不包含任何草稿内容的 URL

#### Scenario: robots 指向 sitemap

- **WHEN** 爬虫访问 `/robots.txt`
- **THEN** 返回 200 且包含 sitemap 地址
```

