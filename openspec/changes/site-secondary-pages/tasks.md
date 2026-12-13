## 1. 数据模型与共享基础

- [x] 1.1 在 `lib/db/schema.ts` 为 `content_items` 增加可空元数据字段 `summary` / `tags` / `source` / `dataDate` / `aiGenerated`（含 design 阶段新增的 `demo`）
- [x] 1.2 新建扩展表 `wiki_entries`、`assistant_profiles`、`review_articles`，含 `content_id` 关联基表与类型专属字段（标签/评分/关联）
- [x] 1.3 编写增量迁移并验证可重复执行（对照 content-repository 迁移幂等需求）
- [x] 1.4 抽取 `lib/evaluation-dimensions.ts`：导出九维度的 id / 名称 / 评分口径 / 证据要求，作为单一真相源
- [x] 1.5 修改 `app/page.tsx` 引用共享九维度常量，确认首页视觉不变、构建通过

## 2. 查询层与内容组件

- [x] 2.1 扩展 `lib/queries.ts`：按 type 关联扩展表的统一查询入口，保持 `publishedOnly` 过滤
- [x] 2.2 新建 `components/content/definition-card.tsx`（定义卡：术语+一句话解释）
- [x] 2.3 新建 `components/content/criteria-card.tsx`（评分口径卡：维度+口径+证据要求）
- [x] 2.4 新建 `components/content/evidence-card.tsx`（证据卡：来源+数据日期）
- [x] 2.5 新建 `components/content/score-card.tsx`（九维度评分卡，演示数据标注）
- [x] 2.6 新建 `components/content/compare-table.tsx`（2–4 助手九维度对比表）
- [x] 2.7 实现轻量 Markdown 子集渲染器（标题/列表/链接/加粗），不引入 MDX 依赖

## 3. 评测知识库 /wiki

- [x] 3.1 实现 `/wiki` 列表页：场景 tab（电商导购/购物决策/售后客服）+ 维度下拉客户端筛选
- [x] 3.2 实现 `/wiki/[slug]` 详情页：定义/口径/证据卡 + 来源数据日期 + 相关词条互链
- [x] 3.3 未发布 slug 返回 404；草稿内容不出现在列表与 sitemap

## 4. 助手档案 /assistants 与对比 /compare

- [x] 4.1 实现 `/assistants` 列表页：助手卡片（名称/厂商/定位/综合分）
- [x] 4.2 实现 `/assistants/[slug]` 详情页：厂商/入口/能力范围 + 九维度评分卡（D5 演示标注）
- [x] 4.3 实现 `/compare`：解析 `ids` 参数，校验 2–4 个 slug，渲染九维度对比矩阵
- [x] 4.4 处理异常参数：少于 2 个展示引导、超过 4 个取前 4 并提示、无效 slug 忽略
- [x] 4.5 在档案页添加「加入对比」入口，可跳转到 `/compare?ids=...`

## 5. 评测文章 /reviews

- [x] 5.1 实现 `/reviews` 列表页：已发布文章按发布日期倒序
- [x] 5.2 实现 `/reviews/[slug]` 详情页：正文 + 关联助手链接 + 关联维度标签
- [x] 5.3 关联助手/维度标签可点击跳转到对应档案页与 wiki 筛选/词条页

## 6. 方法论 /methodology 与数据说明 /about

- [x] 6.1 实现 `/methodology`：九维度逐项评分口径与证据要求（来自共享常量）
- [x] 6.2 实现 `/about`：数据来源、审核流程、AI 生成/演示数据声明、免责声明

## 7. 导航、页脚与 SEO

- [x] 7.1 更新 `components/site-header.tsx`：点亮 `/wiki`、`/assistants`、`/reviews`，新增 `/compare`、`/methodology`、`/about` 入口，桌面与移动一致
- [x] 7.2 新建 `lib/authoritative-sites.ts`：配置 OpenCompass / SuperCLUE / C-Eval / CMMLU（名称/URL/说明），逐个联网验证可达性
- [x] 7.3 更新 `components/site-footer.tsx`：渲染 4 个权威外链，`target="_blank" rel="noopener noreferrer"`
- [x] 7.4 实现 `app/sitemap.ts`：动态收录 published 页面，排除草稿，随内容更新
- [x] 7.5 实现 `app/robots.ts`：允许主流爬虫并指向 sitemap

## 8. AI 种子内容

- [x] 8.1 新建 `scripts/seed-content.ts`：生成 18 条 wiki 词条草稿（九维度口径 + 核心术语 + 场景指南）
- [x] 8.2 扩展脚本生成 6 个助手档案草稿（演示评分显式标注）
- [x] 8.3 扩展脚本生成 3 篇评测文章草稿（电商横评/幻觉控制实测/售后场景对比）
- [x] 8.4 所有种子内容带 `aiGenerated=true`、数据日期与固定 slug（upsert 语义，重复执行不重复写入）
- [ ] 8.5 在本地数据库执行 seed，经 admin 审核发布首批内容并验证前台可见

## 9. 验证与收尾

- [ ] 9.1 为每个新 capability 补单元测试（筛选逻辑、参数校验、404、sitemap 收录）
- [ ] 9.2 本地跑 lint / typecheck / 全量测试 / `next build`，确认无回归
- [ ] 9.3 启动本地服务逐页冒烟：所有二级路由 200、草稿 404、外链可达、评分标注正确
- [ ] 9.4 更新 README / DEPLOYMENT 文档（如有新增脚本或环境变量）
