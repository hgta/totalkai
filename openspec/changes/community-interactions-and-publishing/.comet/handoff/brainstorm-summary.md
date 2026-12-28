# Brainstorming 澄清记录：community-interactions-and-publishing

- 变更：`community-interactions-and-publishing`
- 日期：2026-12-27
- 语言约束：使用中文（zh-CN），保留代码/标识符英文

## 已确认的需求澄清

| # | 问题 | 用户选择 | 说明 |
| --- | --- | --- | --- |
| 1 | 评论、回复与话题的审核流 | 全量先审后显 | 评论、回复、话题一律以 `in-review` 写入并进入 `/admin` 审核队列，本人可见待审提示；管理员通过后公开；已发布内容被隐藏后前台不可见（与 OpenSpec 默认一致）。 |
| 2 | 分享卡片形态 | 内嵌图文卡 + 复制链接 | 服务端组件渲染标题、摘要与规范 URL 的引用卡片，客户端一键复制链接并反馈；零新依赖，不含二维码。 |
| 3 | 众测投票对象与分制 | 助手 × 九维度 1–5 分 | 已登录用户对已发布助手档案的每个维度打 1–5 分，可修改/撤销；单用户单维度一票（唯一约束）；按维度聚合票数、均值（一位小数）与分布；独立表，不写入 `assistant_scores`，展示标注「社区众测 · 非官方评分」。 |
| 4 | 个人主页收藏/关注可见性 | 仅本人可见 | 本人访问 `/members/[username]` 可查看自己的收藏与关注列表；他人访问只看到昵称、头像、徽章与公开发言统计。 |
| 5 | 徽章贡献数口径 | 公开评论 + 回复 + 话题 | 贡献数 = 用户 `published` 状态的评论（含楼中回复）+ 话题数；待审/隐藏/已删除不计；主页用该值调用 `computeCommunityBadge`。 |
| 6 | 互动区接入范围 | 三类详情页 + 助手众测 | wiki 词条、助手档案、评测文章三类已发布详情页均接入评论/回复、反应、收藏、分享卡片；助手档案页追加「社区众测」区块。 |
| 7 | `/admin` 审核扩展形态 | 同页分区扩展 | 现有内容审核保留，另增「社区评论」「社区话题」待审/已隐藏分区，支持通过、隐藏、恢复；复用现有管理员会话。 |
| 8 | 评论回复层级 | 仅一级回复 | 回复只能指向顶层评论，扁平楼中楼展示；被回复评论隐藏/删除不影响已公开回复。 |
| 9 | 六张互动表 Schema/迁移落地 | Drizzle 0003 + 启动守护 | `lib/db/schema.ts` 声明六张表 + `drizzle/0003_*.sql` 与快照 + `lib/db/migrate.ts` 导出幂等补表函数并在 `instrumentation.ts` 启动时调用（沿用 `ensureCommunityTables` 模式）。 |
| 10 | 互动写操作形式 | Server Actions | 评论区/话题/众测等写操作均经 Server Actions，提交后 `revalidatePath`；不新增 REST API。 |
| 11 | 本人编辑与再审核 | 评论编辑重审、话题只删 | 评论可编辑，编辑后重新回到 `in-review`；评论与话题本人均可删除；话题不提供编辑。 |
| 12 | 敏感内容审核位 | 预留检查位走人工 | 先审后显保证人工审核；服务层预留同步敏感内容检查钩子（默认空/通过实现），不引入词表与依赖。 |
| 13 | 已有约束（继承） | 零新依赖、服务端组件、`publishedOnly()` 门禁 | 所有互动目标写入前校验 `content_items.status = 'published'`；社区查询过滤非公开互动；不改官方评分与榜单。 |
| 14 | 实现架构 | 方案 A：六表 + 领域模块 | 六张互动表 + `lib/community-queries.ts` / 扩展 `lib/community-validation.ts` / `'use server'` actions / `components/community/*`；详情页嵌入 `<InteractionSection>`；`/community` 列表与详情发帖；首页动态流；`/admin` 同页分区。 |
| 15 | 审核审计落地 | 结构化日志 | 管理员通过/隐藏/恢复输出 `console.info('[community-audit]', …)` 结构化日志（操作者、动作、对象、时间），不新增审计表。 |

## 已确认的设计细节

- 架构与数据流：方案 A 六表字段/索引/唯一约束、四态状态机、`lib/community-*` 领域模块、敏感检查占位钩子、限流与长度阈值、`[community-audit]` 结构化日志、服务端组件互动区。
- 页面与交互：详情页 `<InteractionSection>` + 助手 `<CommunityVotePanel>`；`/community` 列表/详情/发帖页与导航「社区」入口；首页「社区热议」模块；个人主页本人专属收藏/关注；`/admin` 三块分区（待审/已公开最近 50 条/已隐藏）；`/about` 社区口径小节。
- 已写入 Design Doc：`docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md`。
- Spec Patch 已回写 `design.md` 与 5 份 delta spec。

## 决策依据与边界

- 沿用 `community-identity-and-auth` 的边界防护：写操作每次重新读取当前会话 `getCurrentUser()`，未登录返回通用错误并引导登录。
- 单用户频率限制沿用登录限流的内存滑动窗口模式（有上限与惰性清理），key 绑定用户 ID。
- 内容长度上限：评论 1000 字、话题标题 80 字、话题正文 2000 字、引用内容仅限 `published`。
- 与官方评分物理隔离：众测只在独立表与独立区块展示，`assistant_scores`、`ScoreCard`、对比矩阵不改动。
