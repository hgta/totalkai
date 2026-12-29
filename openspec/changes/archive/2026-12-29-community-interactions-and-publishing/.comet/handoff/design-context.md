# Comet Design Handoff

- Change: community-interactions-and-publishing
- Phase: design
- Mode: compact
- Context hash: acb10ce36a8b16682e72f368e7dce3dc85586bec6823606a0cf9365de02755bb

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/community-interactions-and-publishing/proposal.md

- Source: openspec/changes/community-interactions-and-publishing/proposal.md
- Lines: 1-34
- SHA256: 8a6b8b8f23f1013cb2e7d701cce6baf7d0edd8e16f4334af57d5bc4eb0747143

```md
## Why

当站点具备视觉表现力与用户身份后，仍缺少用户之间围绕评测信息交流与共建的通道。本变更把「评测信息发布平台」升级为「评测信息发布及交流分享平台」：读者可评论、表态、收藏、发起话题与众测打分，形成可审核、可溯源的社区共识，且绝不污染官方评测口径。

## What Changes

- 评论与楼中回复：针对已发布词条/文章/助手档案发表评论与回复，支持编辑与删除本人内容，列表按时间展示。
- 点赞与表情反应：对内容与评论做「有用 / 赞同 / 有疑问」等反应，按目标聚合计数并支持取消。
- 收藏、关注与分享卡片：收藏内容、关注助手或话题，生成带标题/摘要/二维码或链接的分享卡片并支持复制链接。
- 社区话题与提问：登录用户发起话题/提问帖（含关联维度或内容），可在社区列表浏览与筛选；新增贡献等级与徽章触发口径由本变更产出数据。
- 众测投票/打分：用户对助手维度或评测结论提交体验评分与投票，仅展示社区聚合分布，不计入、不覆盖官方评分卡与榜单。
- 社区动态流与发布入口：首页增加社区热议/最新讨论模块；`/admin` 审核后台扩展社区评论与话题的审核、隐藏与恢复操作。
- 所有写操作强制登录鉴权、内容长度与频率校验、敏感内容审核位；未登录只读并引导登录；只引用 `status=published` 的内容作为互动目标。

## Capabilities

### New Capabilities
- `community-interactions`: 评论回复、点赞反应、收藏关注、分享卡片
- `community-topics`: 社区话题/提问发帖、社区动态流与审核
- `crowdsourced-voting`: 众测投票/打分及其与官方评分隔离的聚合展示

### Modified Capabilities
- `content-repository`: 社区互动实体与已发布内容的关联、审核态约束
- `evaluation-transparency`: 明确区分官方评分与众测社区聚合分数及数据来源标注

## Impact

- 涉及新增社区互动数据表、Server Actions/API、首页社区模块、内容详情页互动区、`/community` 与 `/admin` 扩展。
- 不发布现有 demo 草稿、不改变官方评分口径、不向普通用户开放内容发布权限。
- 依赖 `community-identity-and-auth`（身份）与 `multimodal-evaluation-displays`（展示容器）。

## 不拆分说明（承接拆分预检）

四类互动共享同一套社区数据模型、审核流与身份鉴权，拆开会导致重复建表与权限分裂；作为一个变更统一设计并用任务清单分期交付。
```

## openspec/changes/community-interactions-and-publishing/design.md

- Source: openspec/changes/community-interactions-and-publishing/design.md
- Lines: 1-37
- SHA256: e214300a984d5d762a5c8b7391aea0d97897ebabbded4aee980c5bfe032c0c6f

```md
## Context

站点已有内容审核闭环（`draft → in-review → published`）与 `publishedOnly()` 前台门禁。在 `community-identity-and-auth` 提供用户主体、`multimodal-evaluation-displays` 提供展示容器后，需要补齐用户之间的互动与社区内容发布链路。

## Goals / Non-Goals

**Goals:**
- 评论/回复、反应、收藏/关注、话题提问、众测投票打分与分享卡片
- 社区动态流与后台审核能力，互动只在已发布内容上开放
- 众测聚合与官方评分物理隔离

**Non-Goals:**
- 不改官方评分卡与榜单计算、不让普通用户发布或修改官方内容
- 不发布现有 demo 草稿、不引入实时推送服务、不引入二维码或外部截图服务

## Decisions

1. **统一互动数据模型**：`community_comments`（含 `target_type`、`target_id`、`parent_id`、`status`）、`community_reactions`、`community_bookmarks`、`community_follows`、`community_topics`、`community_votes`，六表经 Drizzle `0003` 迁移与 `lib/db/migrate.ts` 启动期幂等守护落地。所有指向内容的 `target_id` 在写入前校验 `content_items.status = 'published'`；评论与话题共用四态 `in-review / published / hidden / deleted`；回复仅允许指向同目标顶层评论。
2. **写操作统一经 Server Action + 当前会话**：与管理员鉴权同样的边界防护；单用户频率限制（评论 3 次/60 秒、话题 2 次/10 分钟、反应/收藏/关注 60 次/60 秒、投票 30 次/60 秒）、长度上限（评论 1000 字、话题标题 80 字、正文 2000 字）、评论本人可编辑且编辑后回到 `in-review`、评论与话题本人可删除（置 `deleted`），话题不提供编辑；敏感内容预留同步检查钩子（默认放行，人工审核兜底）；他人内容由管理员在 `/admin` 隐藏或恢复。
3. **众测分数独立表 `community_votes`，只做聚合展示**：对象为已发布助手档案 × 九维度，1–5 分制，单用户单维度一票，可修改或撤销；按维度展示票数、均值（一位小数）与分布，标注「社区众测 · 非官方评分」，不写入 `assistant_scores`，不改变 `ScoreCard` 与对比矩阵的官方数值。
4. **分享卡片由服务端渲染内嵌图文卡**：展示标题、摘要与基于 `SITE_URL` 的规范 URL，客户端一键复制链接并反馈，不含二维码，不依赖外部截图服务。
5. **审核态沿用先审后显**：评论、回复与话题新发为 `in-review`（本人可见待审提示 + 管理员队列），审核通过后公开；`/admin` 同页分区提供通过、隐藏、恢复操作并输出 `[community-audit]` 结构化日志；已发布被隐藏的记录对前台不可见。个人主页收藏与关注列表仅本人可见，徽章贡献数按公开评论（含回复）+ 话题计算。

## Risks / Trade-offs

- [互动表增多导致查询复杂] → 通过 `lib/community-queries.ts` 统一封装聚合查询，避免页面直接拼 SQL。
- [社区内容与官方评分混淆] → 众测区块固定独立视觉容器与免责标注，官方评分卡不展示众测数值。
- [垃圾评论与灌票] → 登录门槛、频率限制、审核队列与同用户单次投票唯一约束。
- [进程内限流单实例有效] → 与登录限流同档风险，多实例部署时再替换共享存储。

## Migration Plan

新增六张互动表并通过幂等迁移落地；先上线身份，再分任务启用评论→反应/收藏→话题→众测，任一模块可独立关闭。回退按模块隐藏入口并保留数据。

## Open Questions

无（审核采用全量先审后显已确认）。
```

## openspec/changes/community-interactions-and-publishing/tasks.md

- Source: openspec/changes/community-interactions-and-publishing/tasks.md
- Lines: 1-28
- SHA256: ba8b79952e68468bf3f770a69641d941a8945983caa1966b30a67386a362ba75

```md
## 1. 互动数据模型与查询门禁

- [ ] 1.1 在 `lib/db/schema.ts` 新增评论、反应、收藏、关注、话题、众测投票表与状态/唯一约束
- [ ] 1.2 幂等迁移并在 `lib/queries.ts` 统一封装聚合查询，过滤非公开互动记录
- [ ] 1.3 新增通用校验：所有互动写入前确认目标 `content_items.status = 'published'`

## 2. 评论、反应与收藏

- [ ] 2.1 实现评论/楼中回复 Server Actions（鉴权、长度与频率限制、本人编辑删除、默认 `in-review`）
- [ ] 2.2 实现「有用 / 赞同 / 有疑问」反应与取消、按目标聚合计数的 Server Actions
- [ ] 2.3 实现收藏/取消收藏与关注/取消关注，并在详情页与 `/members/[username]` 展示

## 3. 话题、动态流与分享

- [ ] 3.1 新增 `/community` 列表与发帖页，支持维度筛选与登录引导
- [ ] 3.2 首页增加社区最新热议/讨论模块（仅已审核通过内容）
- [ ] 3.3 新增图文分享卡片组件与复制链接反馈

## 4. 众测投票与审核扩展

- [ ] 4.1 实现众测投票/打分 Server Actions 与唯一约束，独立表聚合展示（票数、均值、分布）
- [ ] 4.2 众测区块与 `/about` 增加「社区众测 · 非官方评分」标注，不改动 `assistant_scores` 与官方榜单
- [ ] 4.3 扩展 `/admin` 审核队列，支持评论与话题的通过、隐藏与恢复，并记录审计

## 5. 验证与回归

- [ ] 5.1 补充草稿拒写、未登录只读、隐藏不可见、众测隔离与审核流转测试
- [ ] 5.2 运行 `npm test`、`npm run typecheck`、`npm run lint`，并复核普通登录用户与管理员两种视角
```

## openspec/changes/community-interactions-and-publishing/specs/community-interactions/spec.md

- Source: openspec/changes/community-interactions-and-publishing/specs/community-interactions/spec.md
- Lines: 1-87
- SHA256: 3e457cbd0a71177ff75fcaf4ecd4a8b3f5d36deb2c94b1c6e68b536a034b61b0

[TRUNCATED]

```md
## ADDED Requirements

### Requirement: 评论与楼中回复

系统 SHALL 允许已登录用户对 `status=published` 的内容发表评论与对评论回复，支持本人编辑/删除，记录长度上限与频率限制；未登录用户只读并见登录引导。

#### Scenario: 登录用户发表评论

- **WHEN** 已登录用户在已发布词条详情页提交合规评论
- **THEN** 评论以 `in-review` 状态写入并进入审核队列，本人可见待审提示

#### Scenario: 对草稿内容发起评论

- **WHEN** 已登录用户尝试对未发布内容提交评论
- **THEN** 系统拒绝写入，不泄露该草稿存在

#### Scenario: 未登录用户查看评论区

- **WHEN** 未登录访客浏览已审核通过的评论
- **THEN** 评论正常只读展示，写操作入口显示登录引导

#### Scenario: 本人编辑评论后重新审核

- **WHEN** 作者编辑一条已公开的评论并提交
- **THEN** 评论回到 `in-review` 状态，仅本人可见待审提示，经管理员通过后重新公开

#### Scenario: 回复仅允许指向顶层评论

- **WHEN** 已登录用户尝试回复一条回复，或回复其他目标下的评论
- **THEN** 系统拒绝写入并返回通用错误

#### Scenario: 本人删除评论

- **WHEN** 作者删除自己的评论
- **THEN** 该评论标记为 `deleted`，不再出现在任何公开评论列表与计数中

### Requirement: 点赞与表情反应

系统 SHALL 允许已登录用户对已发布内容与已公开评论添加或取消「有用 / 赞同 / 有疑问」反应，按目标聚合计数且每用户每目标每类型至多一次。

#### Scenario: 添加与取消反应

- **WHEN** 用户点击「有用」后再点击一次取消
- **THEN** 聚合计数先加 1 后减 1，不产生重复计数

#### Scenario: 对草稿内容或待审评论添加反应

- **WHEN** 已登录用户对草稿内容或未公开评论提交反应
- **THEN** 系统拒绝写入且不泄露该目标存在

### Requirement: 收藏、关注与分享卡片

系统 SHALL 允许已登录用户收藏已发布内容、关注助手或话题，并提供带标题、摘要与规范链接的图文分享卡片及复制链接操作；收藏与关注列表仅本人可见。

#### Scenario: 收藏与取消收藏

- **WHEN** 用户收藏一条已发布内容并在本人访问的个人主页查看
- **THEN** 收藏列表包含该内容；取消收藏后移除

#### Scenario: 他人访问个人主页不展示收藏与关注

- **WHEN** 其他访客或未登录用户访问某成员的个人主页
- **THEN** 页面不展示该成员的收藏与关注列表，仅展示资料、徽章与公开统计

#### Scenario: 分享卡片生成

- **WHEN** 访客点击分享操作
- **THEN** 展示包含标题、摘要与可复制规范链接的图文卡片，复制成功有明确反馈

#### Scenario: 关注助手或话题

- **WHEN** 已登录用户在已发布助手档案或已发布话题页面点击关注
- **THEN** 关注记录写入并在助手或话题页面更新关注计数；取消关注后移除

### Requirement: 贡献数与徽章等级

系统 SHALL 按用户处于 `published` 状态的评论（含楼中回复）与话题数量计算贡献数，并用其计算个人主页徽章等级；`in-review`、`hidden`、`deleted` 记录不计入。

#### Scenario: 贡献数驱动徽章

```

Full source: openspec/changes/community-interactions-and-publishing/specs/community-interactions/spec.md

## openspec/changes/community-interactions-and-publishing/specs/community-topics/spec.md

- Source: openspec/changes/community-interactions-and-publishing/specs/community-topics/spec.md
- Lines: 1-54
- SHA256: 548b4500f44ad6e2ea76b38832147b7cf69cd6a508c1823d352d1fb0583a5425

```md
## ADDED Requirements

### Requirement: 社区话题与提问

系统 SHALL 提供 `/community` 社区列表、话题详情页与发帖入口，允许已登录用户发起话题/提问帖（可关联已发布内容或评测维度），帖子默认进入审核队列，审核通过后公开展示并可按维度或类型筛选。

#### Scenario: 发起并审核话题

- **WHEN** 已登录用户提交合规话题
- **THEN** 话题以 `in-review` 状态进入管理审核队列；管理员通过后出现在社区列表

#### Scenario: 未登录访问社区

- **WHEN** 未登录访客访问 `/community`
- **THEN** 可只读浏览已审核话题，发帖按钮引导登录

#### Scenario: 按维度与类型筛选列表

- **WHEN** 访客在 `/community` 选择某个评测维度或「提问」类型
- **THEN** 列表只展示已发布且匹配该维度或类型的话题

#### Scenario: 本人查看待审话题详情

- **WHEN** 作者访问自己处于 `in-review` 的话题详情
- **THEN** 页面展示话题内容与待审提示；其他用户（包括未登录访客）访问同一地址返回 404

#### Scenario: 隐藏或删除的话题不可见

- **WHEN** 话题被管理员 `hidden` 或作者删除为 `deleted`
- **THEN** 任何访客访问其详情页均返回 404

### Requirement: 首页社区动态流与后台审核扩展

系统 SHALL 在首页展示社区最新热议/讨论模块（仅已审核通过内容，取最新已发布话题），并在 `/admin` 同页分区提供评论与话题的通过、隐藏与恢复操作；隐藏后前台不可见。

#### Scenario: 首页社区动态只含审核通过内容

- **WHEN** 社区中存在待审与被隐藏的帖子
- **THEN** 首页社区动态流不展示这两类内容

#### Scenario: 管理员隐藏已公开话题

- **WHEN** 管理员在后台隐藏一条已公开话题
- **THEN** 该话题从社区列表与首页动态流消失，后台可恢复

#### Scenario: 管理员审核操作留痕

- **WHEN** 管理员对评论或话题执行通过、隐藏或恢复
- **THEN** 状态按合法流转更新并输出包含操作者、动作、对象与时间的 `[community-audit]` 结构化日志

#### Scenario: 导航提供社区入口

- **WHEN** 用户查看站点导航（桌面端与移动端）
- **THEN** 导航包含指向 `/community` 的「社区」入口并正确显示当前激活态
```

## openspec/changes/community-interactions-and-publishing/specs/content-repository/spec.md

- Source: openspec/changes/community-interactions-and-publishing/specs/content-repository/spec.md
- Lines: 1-25
- SHA256: 949b5c0989b84afba36277ed9171668481c4e04b2e154edcb31ea30d771ad340

```md
## ADDED Requirements

### Requirement: 社区互动目标必须引用已发布内容

系统 SHALL 在写入评论、回复、反应、收藏、关注、投票、话题关联与众测投票前校验目标 `content_items.status = 'published'`，且所有社区互动查询 SHALL 过滤 `status` 非公开的互动记录，不得绕过既有前台 `publishedOnly()` 门禁。

#### Scenario: 草稿内容上的互动写入被拒绝

- **WHEN** 通过任何 Server Action 对 draft 内容提交互动
- **THEN** 写入被拒绝且返回通用错误，前台不暴露该草稿

#### Scenario: 已隐藏评论不出现在公开列表

- **WHEN** 一条评论被管理员隐藏
- **THEN** 公开评论列表与计数均不包含该评论

#### Scenario: 话题关联草稿内容被拒绝

- **WHEN** 已登录用户创建话题时关联一条未发布内容
- **THEN** 系统拒绝写入并返回通用错误

#### Scenario: 已下架内容从收藏与关注列表消失

- **WHEN** 用户收藏的内容或关注的话题之后被隐藏、删除或不再是已发布状态
- **THEN** 该记录不出现在个人主页的收藏或关注列表中，公开查询同样不返回
```

## openspec/changes/community-interactions-and-publishing/specs/crowdsourced-voting/spec.md

- Source: openspec/changes/community-interactions-and-publishing/specs/crowdsourced-voting/spec.md
- Lines: 1-34
- SHA256: c5bff72ed33f8c94fd0f6af8dd51dca416f3eb5649192a3552c4cfd10c85cb77

```md
## ADDED Requirements

### Requirement: 众测投票与打分

系统 SHALL 允许已登录用户对已发布助手档案的九个评测维度提交 1–5 分体验评分，同一用户对同一助手同一维度仅计一票，可修改或撤销；聚合结果 SHALL 以票数、均值（保留一位小数）与 1–5 分布形式在独立「社区众测」区块展示。

#### Scenario: 用户提交并修改众测评分

- **WHEN** 已登录用户对某助手的「决策质量」提交 4 分后改为 5 分
- **THEN** 聚合均值按最新 5 分重算，票数仍为 1

#### Scenario: 用户撤销众测评分

- **WHEN** 已登录用户撤销自己对某维度的评分
- **THEN** 该用户的票从聚合中移除，票数减 1，无剩余票时该维度显示暂无评分

#### Scenario: 未登录用户尝试投票

- **WHEN** 未登录访客点击众测投票
- **THEN** 系统引导登录，不写入任何投票数据

#### Scenario: 对草稿或非助手内容投票被拒绝

- **WHEN** 已登录用户尝试向未发布助手或其他类型内容提交众测评分
- **THEN** 系统拒绝写入且不泄露该内容存在

### Requirement: 社区众测与官方评分物理隔离

系统 SHALL 将众测数据存储在独立表中，不得写入 `assistant_scores`，不得改变官方评分卡、榜单与对比矩阵数值；展示时 SHALL 标注「社区众测 · 非官方评分」。

#### Scenario: 众测均分与官方分不同

- **WHEN** 社区众测均分与 `assistant_scores` 官方分存在差异
- **THEN** 官方评分卡与对比矩阵仍显示官方分，众测区块单独显示社区均分与免责标注
```

## openspec/changes/community-interactions-and-publishing/specs/evaluation-transparency/spec.md

- Source: openspec/changes/community-interactions-and-publishing/specs/evaluation-transparency/spec.md
- Lines: 1-15
- SHA256: 1ce4672d79ea77d1db35ec18155e5bccb524bbb467ffb6ce676e3e2330ccd700

```md
## ADDED Requirements

### Requirement: 社区众测来源标注

系统 SHALL 在展示社区众测结果时明确标注「社区众测 · 非官方评分」，并在 `/about` 数据说明页补充社区互动内容的审核与口径说明，使读者可区分官方评分、演示数据与社区观点。

#### Scenario: 查看众测区块与数据说明

- **WHEN** 访客查看社区众测区块并阅读 `/about`
- **THEN** 两处均说明社区众测不计入官方评分且社区内容需审核后公开

#### Scenario: 了解社区内容审核与众测口径

- **WHEN** 访客阅读 `/about` 的「社区内容与众测口径」小节
- **THEN** 页面说明评论与话题先审后显、管理员可隐藏与恢复、众测为独立表的 1–5 分社区聚合且不计入官方评分，以及徽章贡献数计算口径
```

