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

## Migration Plan

1. 新增 drizzle 扩展表与 `content_items` 元数据字段，写幂等迁移（沿用现有迁移机制）。
2. 部署前在本地跑 lint/typecheck/test/build，确认 34 项既有测试不回归。
3. 合并到 main 触发 CI 部署；Linux runner 构建避免 ELF 问题。
4. 部署后执行 seed 脚本生成草稿，经 `/admin` 审核发布首批内容。
5. 回滚：扩展表为空时删除迁移即可；页面路由无状态，随代码回滚。

## Open Questions

- 权威外链的最终清单需实施前逐个验证可达性（已初筛 OpenCompass / SuperCLUE / C-Eval / CMMLU）。
- 正文 Markdown 子集的渲染方案（自写轻量渲染器 vs 引入 `marked` 等小依赖）在实施时按安全性决定，优先自写以避免 XSS。
