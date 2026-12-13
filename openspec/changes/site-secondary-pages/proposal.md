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
