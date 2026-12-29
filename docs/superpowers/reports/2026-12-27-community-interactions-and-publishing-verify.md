# community-interactions-and-publishing 完整验证报告（verify_mode: full）

- Change：`community-interactions-and-publishing`（`spec-driven`）
- 分支：`feature/20261227/community-interactions-and-publishing`；base-ref：`ee53ab8d92d38c1e047f5bfb2437cb62f91defe9`
- 依据产物：`openspec status --change community-interactions-and-publishing --json`（`isComplete: true`，`artifacts` 全部 `done`）、`openspec instructions apply --change community-interactions-and-publishing --json`（`progress: 14/14`，`state: all_done`）
- 已读取上下文：`proposal.md`、`design.md`、`tasks.md`、5 份 delta spec（`community-interactions`、`community-topics`、`content-repository`、`crowdsourced-voting`、`evaluation-transparency`）、`docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md`
- 参考已有验证证据：`docs/superpowers/validation/2026-12-27-community-interactions-and-publishing.md`、`docs/superpowers/reports/2026-12-27-community-interactions-and-publishing-review.md`、主会话复跑 `npm test` / `npm run typecheck` / `npm run lint`
- 本次验证为只读核查：未修改源代码、未执行 `git commit` / `git push`、未重跑全量测试

## 1. Summary Scorecard

| Dimension | Status | 关键指标 |
| --- | --- | --- |
| Completeness | PASS | `tasks.md` 14/14 `[x]`；delta spec 10/10 Requirement、34/34 Scenario 均落地并有对应测试 |
| Correctness | PASS（含 1 项非阻塞 WARNING） | 10/10 Requirement 有实现与测试映射；34/34 Scenario 有实现与测试映射；无未覆盖/偏离 |
| Coherence | PASS | `design.md` 5/5 Decision 全部遵循；delta spec 与 Design Doc 无矛盾；代码模式与既有项目一致 |
| Issues | — | CRITICAL 0 / WARNING 1 / SUGGESTION 6 |
| 最终结论 | **PASS** | 可归档；1 项 WARNING 与 6 项 SUGGESTION 均为已评估的非阻塞改进项 |

> 分级说明：最终轻量审查（`review.md`）给出 Critical 0 / Important 0 / Minor 7。本次完整验证按 OpenSpec verify 口径将其中 **M3**（首次并发投票未实现 Design Doc §3.2 的唯一冲突兜底为更新）列为 **WARNING**（与 Design Doc 有文字偏离），其余 **M1、M2、M4、M5、M6、M7** 列为 **SUGGESTION**；7 项合计与审查的 Minor 7 一一对应，且均已在审查 §7 记录接受理由，不构成归档阻塞。

## 2. Issues by Priority

### 2.1 CRITICAL（必须修复后方可归档）：0 项

无。`tasks.md` 无未完成项；10 个 Requirement 均有实现与测试，无缺失能力。

### 2.2 WARNING（建议修复，非阻塞）：1 项

- **W1 — 众测首次并发投票未实现唯一冲突兜底为更新（对应审查 M3）**
  - 位置：`app/(community)/interaction-actions.ts:559-589`
  - 证据：`submitVoteAction` 先 `select` 既有票再 `insert`/`update`，`catch` 统一返回 `INTERACTION_GENERIC_ERROR`；而 Design Doc `docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md:61` 规定「唯一约束冲突兜底为更新，保证票数不重复」。`design.md:20` 的 Decision 3 本身未规定该兜底，故不违反 5 条 Decision。
  - 影响：`lib/db/schema.ts:246-260` 的 `community_votes_user_unique` 唯一索引保证不会产生重复票或重复计票；极端并发下仅单次点击收到通用错误「操作失败，请稍后再试」。
  - 建议：在 `catch` 中识别 `isUniqueConstraintError(error)`（`app/(community)/interaction-actions.ts:221-224`），按 `(user_id, assistant_id, dim_id)` 更新 `score`，与其他切换 Action 一致。已由审查 §5 M3 / §7 接受为非阻塞项。

### 2.3 SUGGESTION（可选改进）：6 项

- **S1 — 管理员审核后未刷新内容详情页与成员页缓存（审查 M1）**
  - 位置：`app/admin/(protected)/community-actions.ts:58-59`；对照 Design Doc `:111`
  - 证据：仅 `revalidatePath('/admin')`、`revalidatePath('/community')`；详情页与成员页为 `force-dynamic`（`app/community/[id]/page.tsx:22`、`app/members/[username]/page.tsx`），正常请求实时过滤，不构成越权或泄露。
  - 建议：按目标类型追加刷新 `contentItemHref(...)`、`/community/${id}` 与 `/members/${author.username}`，避免客户端 Router Cache / CDN 延迟。

- **S2 — 管理员审核未复核评论所属内容是否仍为 `published`（审查 M2）**
  - 位置：`app/admin/(protected)/community-actions.ts:37-46`
  - 证据：仅经 `getCommunityCommentById` / `getCommunityTopicById` 校验流转，未复核关联 `content_items.status`；若目标内容事后下架，管理队列可能出现孤立评论，但公开查询经 `publishedOnly()` 过滤不会展示，也不计入贡献数。
  - 建议：批准评论前用 `requirePublishedContent(db, row.targetId, row.targetType)`（`lib/community-targets.ts:14`）复核，或明确记录允许审核但不公开的策略。

- **S3 — 评论区标题计数包含作者本人的 `in-review` 评论（审查 M4）**
  - 位置：`components/community/comment-section.tsx:19`；`lib/community-queries.ts:389-478`
  - 证据：`listCommentThread` 为作者附加本人 `in-review` 并标记 `pending: true`，`total` 直接累加传入条目；公开贡献统计仅计 `published`（`lib/community-queries.ts:683-707`）。隐藏/删除均已排除。
  - 建议：`total` 仅统计 `status === 'published'`，或标题旁注明「含待审 N 条」。当前语义已确认为本人待审提示。

- **S4 — 众测聚合缺少分数整数性防御校验（审查 M5）**
  - 位置：`lib/community-queries.ts:648-656`
  - 证据：仅检查 `row.score < 1 || row.score > 5`，未检查 `Number.isInteger(row.score)`；正常写路径经 `parseVoteInput`（`lib/community-validation.ts:238-241, 292`）与 `typeof input.score !== 'number'` 守卫（`interaction-actions.ts:542-545`）不可能写入非整数，仅人工改库时可能触发。
  - 建议：在跳过条件中加入 `!Number.isInteger(row.score)`。

- **S5 — 互动区与话题详情在数据库异常时未降级（审查 M6）**
  - 位置：`components/community/interaction-section.tsx:38`、`app/community/[id]/page.tsx:29-41`
  - 证据：两处直接 `getDb()` 发起查询且无 `try/catch`，而首页/社区页/众测区块均有降级；数据库不可用时详情页整体 500，不影响正常路径。
  - 建议：沿用既有页面 `try/catch` 降级空互动区，注意 `unstable_rethrow` 放行 Next 控制流异常。

- **S6 — `/community` 筛选芯片相互清空，与文案「各自独立生效」不符（审查 M7）**
  - 位置：`app/community/page.tsx:83-109`
  - 证据：服务端解析同时支持 `dimension` + `kind`（`:41-44`）并传给 `listPublishedTopics`（`:49`），但芯片 href 仅携带单一参数（`:86, :89, :101`）；`:109` 却写「类型与维度筛选各自独立生效」。Scenario「按维度与类型筛选列表」使用「或」语义，服务端组合筛选亦已实现，故不影响规格符合性。
  - 建议：芯片 href 保留另一维度当前查询参数，或修正说明文案。

## 3. Completeness（完整性）

### 3.1 Task 完成情况（14/14）

`openspec instructions apply --json` 返回 `total: 14, complete: 14, remaining: 0, state: all_done`；`tasks.md:1-28` 逐条核对，全部为 `- [x]`：

| # | tasks.md 行号 | 任务摘要 |
| --- | --- | --- |
| 1 | `tasks.md:3` | 1.1 `lib/db/schema.ts` 六表与状态/唯一约束 |
| 2 | `tasks.md:4` | 1.2 幂等迁移与聚合查询封装 |
| 3 | `tasks.md:5` | 1.3 目标 `content_items.status = 'published'` 通用校验 |
| 4 | `tasks.md:9` | 2.1 评论/楼中回复 Server Actions |
| 5 | `tasks.md:10` | 2.2 反应与取消、聚合计数 |
| 6 | `tasks.md:11` | 2.3 收藏/关注与详情页、成员页展示 |
| 7 | `tasks.md:15` | 3.1 `/community` 列表与发帖页 |
| 8 | `tasks.md:16` | 3.2 首页社区热议模块 |
| 9 | `tasks.md:17` | 3.3 图文分享卡片与复制链接反馈 |
| 10 | `tasks.md:21` | 4.1 众测投票/打分与独立聚合展示 |
| 11 | `tasks.md:22` | 4.2 众测与 `/about` 免责标注 |
| 12 | `tasks.md:23` | 4.3 `/admin` 评论与话题审核队列及审计 |
| 13 | `tasks.md:27` | 5.1 草稿拒写、未登录只读、隐藏不可见、众测隔离与审核流转测试 |
| 14 | `tasks.md:28` | 5.2 `npm test` / `typecheck` / `lint` 与双视角复核 |

### 3.2 Spec 覆盖统计（10 Requirement / 34 Scenario）

| Delta spec | Requirement 数 | Scenario 数 | 实现与测试覆盖 |
| --- | --- | --- | --- |
| `community-interactions/spec.md` | 4（`:3, :37, :51, :75`） | 14 | 4/4、14/14 |
| `community-topics/spec.md` | 2（`:3, :32`） | 9 | 2/2、9/9 |
| `content-repository/spec.md` | 1（`:3`） | 4 | 1/1、4/4 |
| `crowdsourced-voting/spec.md` | 2（`:3, :27`） | 5 | 2/2、5/5 |
| `evaluation-transparency/spec.md` | 1（`:3`） | 2 | 1/1、2/2 |
| **合计** | **10** | **34** | **10/10、34/34** |

## 4. Correctness（正确性：Requirement / Scenario 映射）

### 4.1 Requirement → 实现与测试映射（10/10）

| ID | Requirement（delta spec） | 实现证据（路径 + 行号） | 测试证据（路径 + 行号） | 结论 |
| --- | --- | --- | --- | --- |
| R1 | 评论与楼中回复（`community-interactions/spec.md:3`） | `app/(community)/interaction-actions.ts:54-219`；`lib/community-queries.ts:389-478`；`lib/community-validation.ts:206-220, 264-272, 302-309`；`components/community/comment-section.tsx`、`comment-composer.tsx`、`comment-item.tsx`；`components/community/interaction-section.tsx` | `tests/app/interaction-comment-actions.test.ts:69-186`；`tests/app/community-full-chain.test.tsx:203-255, 308-401`；`tests/components/community-interactions.test.tsx:72-159`；`tests/lib/community-queries.test.ts:63-91` | 符合 |
| R2 | 点赞与表情反应（`:37`） | `app/(community)/interaction-actions.ts:226-301`；`lib/community-queries.ts:305-388`；`lib/community-targets.ts:14-63`；`components/community/reaction-bar.tsx` | `tests/app/interaction-toggle-actions.test.ts:80-120`；`tests/lib/community-queries.test.ts:92-120`；`tests/lib/community-targets.test.ts:51-76` | 符合 |
| R3 | 收藏、关注与分享卡片（`:51`） | `app/(community)/interaction-actions.ts:303-426`；`lib/community-queries.ts:481-614`；`components/community/share-card.tsx:1-25`、`copy-link-button.tsx:5-33`、`bookmark-button.tsx`、`follow-button.tsx`；`app/members/[username]/page.tsx:56-66, 99-135`；`app/community/[id]/page.tsx:70-71, 127-140` | `tests/app/interaction-toggle-actions.test.ts:121-157`；`tests/app/members-page.test.tsx:109-135`；`tests/app/community-full-chain.test.tsx:402-439`；`tests/components/community-interactions.test.tsx:83-95` | 符合 |
| R4 | 贡献数与徽章等级（`:75`） | `lib/community-queries.ts:683-707`；`app/members/[username]/page.tsx:61-71, 93-94`；`lib/community-badge.ts`（`computeCommunityBadge`） | `tests/lib/community-queries.test.ts:219-236`；`tests/app/members-page.test.tsx:94-108`；`tests/lib/community-badge.test.ts:4-29`；`tests/app/community-full-chain.test.tsx:256-307` | 符合 |
| R5 | 社区话题与提问（`community-topics/spec.md:3`） | `app/(community)/interaction-actions.ts:428-531`；`app/community/page.tsx:35-151`、`new/page.tsx`、`[id]/page.tsx:29-143`；`components/community/topic-form.tsx`、`topic-owner-actions.tsx`；`lib/community-queries.ts:226-293` | `tests/app/interaction-topic-actions.test.ts:79-175`；`tests/app/community-pages.test.tsx:76-173`；`tests/lib/community-queries.test.ts:155-182` | 符合 |
| R6 | 首页社区动态流与后台审核扩展（`:32`） | `app/page.tsx:30, 38-49`；`components/home/community-feed.tsx:1-55`、`editorial-home.tsx:219`；`app/admin/(protected)/page.tsx:37-66, 95, 138, 195-197`；`app/admin/(protected)/community-actions.ts:17-68`；`lib/community-status.ts:9-37`；`lib/community-queries.ts:709-797` | `tests/app/admin-community-actions.test.ts:80-142`；`tests/app/admin-community-page.test.tsx:67-145`；`tests/components/community-feed.test.tsx:15-33`；`tests/components/editorial-home.test.tsx:54-74`；`tests/app/community-full-chain.test.tsx:308-401` | 符合 |
| R7 | 社区互动目标必须引用已发布内容（`content-repository/spec.md:3`） | `lib/community-targets.ts:14-63`；`lib/community-queries.ts:226-293, 305-478, 481-614`；`app/(community)/interaction-actions.ts:74-77, 153-156, 202-205, 241-257, 313-316, 369-380, 449-459, 551-554, 607-610`；`lib/queries.ts` 的 `publishedOnly()` 未改 | `tests/app/community-full-chain.test.tsx:256-307`；`tests/lib/community-targets.test.ts:25-77`；`tests/lib/community-queries.test.ts:63-247`；`tests/lib/community-protection-gates.test.ts:9-85` | 符合 |
| R8 | 众测投票与打分（`crowdsourced-voting/spec.md:3`） | `lib/db/schema.ts:246-260`；`app/(community)/interaction-actions.ts:533-628`；`lib/community-queries.ts:616-681`；`components/community/community-vote-panel.tsx:44-115`、`vote-control.tsx` | `tests/app/interaction-vote-actions.test.ts:61-121`；`tests/lib/community-queries.test.ts:183-218`；`tests/components/community-vote-panel.test.tsx:46-81`；`tests/app/community-full-chain.test.tsx:308-401` | 符合（见 W1） |
| R9 | 社区众测与官方评分物理隔离（`:27`） | `lib/db/schema.ts:246-260`（独立 `communityVotes`）；`components/community/community-vote-panel.tsx:45-59`；`app/assistants/[slug]/page.tsx`（独立挂载）；`lib/queries.ts` 与 `components/content/score-card.tsx` 未改 | `tests/app/community-full-chain.test.tsx:308-401`；`tests/lib/community-vote-isolation.test.tsx`；`tests/lib/community-protection-gates.test.ts:28-56` | 符合 |
| R10 | 社区众测来源标注（`evaluation-transparency/spec.md:3`） | `components/community/community-vote-panel.tsx:53-59`；`app/about/page.tsx:40-54` | `tests/app/about-page.test.tsx:5-12`；`tests/components/community-vote-panel.test.tsx:55-70`；`tests/app/community-full-chain.test.tsx:308-401` | 符合 |

### 4.2 Scenario → 实现与测试映射（34/34）

| ID | Scenario（delta spec 行号） | 实现证据 | 测试证据 | 结论 |
| --- | --- | --- | --- | --- |
| S01 | 登录用户发表评论（`community-interactions:7`） | `interaction-actions.ts:54-123`（`status: 'in-review'` `:111`，提示 `:122`）；`comment-item.tsx:67` | `tests/app/interaction-comment-actions.test.ts:95-113`；`tests/components/community-interactions.test.tsx:119-146` | PASS |
| S02 | 对草稿内容发起评论（`:12`） | `interaction-actions.ts:74-77`；`lib/community-targets.ts:14-28` | `tests/app/interaction-comment-actions.test.ts:95-113`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S03 | 未登录用户查看评论区（`:17`） | `components/community/interaction-section.tsx:38-94`；`comment-section.tsx` | `tests/components/community-interactions.test.tsx:96-118`；`tests/app/community-full-chain.test.tsx:203-255` | PASS |
| S04 | 本人编辑评论后重新审核（`:22`） | `interaction-actions.ts:125-178`（`:167` 回到 `in-review`） | `tests/app/interaction-comment-actions.test.ts:149-168`；`tests/app/admin-community-actions.test.ts:103-126` | PASS |
| S05 | 回复仅允许指向顶层评论（`:27`） | `interaction-actions.ts:78-94`（同目标、`published`、`parent_id IS NULL`） | `tests/app/interaction-comment-actions.test.ts:114-132` | PASS |
| S06 | 本人删除评论（`:32`） | `interaction-actions.ts:180-219`（置 `deleted` `:208`）；`lib/community-status.ts:36-38`；`lib/community-queries.ts:389-478` | `tests/app/interaction-comment-actions.test.ts:169-186`；`tests/lib/community-queries.test.ts:63-91` | PASS |
| S07 | 添加与取消反应（`:41`） | `interaction-actions.ts:226-301`（`:273-295`）；`lib/community-queries.ts:305-360` | `tests/app/interaction-toggle-actions.test.ts:104-120`；`tests/lib/community-queries.test.ts:92-120` | PASS |
| S08 | 对草稿内容或待审评论添加反应（`:46`） | `interaction-actions.ts:241-257`；`lib/community-targets.ts:14-63` | `tests/app/interaction-toggle-actions.test.ts:104-120`；`tests/lib/community-targets.test.ts:65-71` | PASS |
| S09 | 收藏与取消收藏（`:55`） | `interaction-actions.ts:303-353`；`lib/community-queries.ts:496-513`；`app/members/[username]/page.tsx:62-66, 99-119` | `tests/app/interaction-toggle-actions.test.ts:121-130`；`tests/app/members-page.test.tsx:121-135` | PASS |
| S10 | 他人访问个人主页不展示收藏与关注（`:60`） | `app/members/[username]/page.tsx:56, 62-66, 99, 121`；`lib/community-auth.ts:11-18, 70-86` | `tests/app/members-page.test.tsx:109-120`；`tests/app/community-full-chain.test.tsx:402-439` | PASS |
| S11 | 分享卡片生成（`:65`） | `components/community/share-card.tsx:13-23`；`copy-link-button.tsx:8-31`；`app/community/[id]/page.tsx:70-71, 140`；`app/(community)/interaction-section.tsx` | `tests/components/community-interactions.test.tsx:83-95`；`tests/app/community-pages.test.tsx:138-156` | PASS |
| S12 | 关注助手或话题（`:70`） | `interaction-actions.ts:355-426`；`lib/community-queries.ts:281-294, 514-614`；`components/community/follow-button.tsx` | `tests/app/interaction-toggle-actions.test.ts:131-149`；`tests/app/community-pages.test.tsx:138-156` | PASS |
| S13 | 贡献数驱动徽章（`:79`） | `lib/community-queries.ts:683-707`；`app/members/[username]/page.tsx:61-71` | `tests/lib/community-queries.test.ts:219-236`；`tests/app/members-page.test.tsx:94-108`；`tests/lib/community-badge.test.ts:5-17` | PASS |
| S14 | 未通过或被隐藏内容不计贡献（`:84`） | `lib/community-queries.ts:687-706`（`status = 'published'`、`publishedOnly()`） | `tests/lib/community-queries.test.ts:219-236`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S15 | 发起并审核话题（`community-topics:7`） | `interaction-actions.ts:428-494`（`:482` `in-review`）；`app/admin/(protected)/community-actions.ts:27-67`；`app/community/[id]/page.tsx:106-113` | `tests/app/interaction-topic-actions.test.ts:98-117`；`tests/app/community-full-chain.test.tsx:308-401` | PASS |
| S16 | 未登录访问社区（`:12`） | `app/community/page.tsx:45, 63-77` | `tests/app/community-pages.test.tsx:89-101`；`tests/app/community-full-chain.test.tsx:203-255` | PASS |
| S17 | 按维度与类型筛选列表（`:17`） | `app/community/page.tsx:41-49`；`lib/community-queries.ts:226-243` | `tests/app/community-pages.test.tsx:102-118`；`tests/lib/community-queries.test.ts:155-182` | PASS（见 S6） |
| S18 | 本人查看待审话题详情（`:22`） | `app/community/[id]/page.tsx:29-41, 59-62, 106-113`；`lib/community-queries.ts:265-280` | `tests/app/community-pages.test.tsx:157-173`；`tests/app/interaction-topic-actions.test.ts:98-117` | PASS |
| S19 | 隐藏或删除的话题不可见（`:27`） | `app/community/[id]/page.tsx:29-41, 59-62`；`lib/community-queries.ts:257-264, 265-280` | `tests/app/community-pages.test.tsx:157-173`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S20 | 首页社区动态只含审核通过内容（`:36`） | `app/page.tsx:30, 38-49`；`lib/community-queries.ts:244-256`；`components/home/community-feed.tsx` | `tests/components/community-feed.test.tsx:15-33`；`tests/components/editorial-home.test.tsx:54-74`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S21 | 管理员隐藏已公开话题（`:41`） | `app/admin/(protected)/community-actions.ts:43-59`；`lib/community-status.ts:6-37`；`lib/community-queries.ts:226-256` | `tests/app/admin-community-actions.test.ts:103-126`；`tests/app/community-full-chain.test.tsx:308-401` | PASS |
| S22 | 管理员审核操作留痕（`:46`） | `app/admin/(protected)/community-actions.ts:55-57`（`[community-audit]` JSON 含 `actor/targetType/targetId/action/at`） | `tests/app/admin-community-actions.test.ts:103-126`；`tests/app/community-full-chain.test.tsx:308-401` | PASS |
| S23 | 导航提供社区入口（`:51`） | `components/site-header.tsx:14, 20-22, 92-108, 117-135` | `tests/components/site-header.test.tsx:69-81, 83-98` | PASS |
| S24 | 草稿内容上的互动写入被拒绝（`content-repository:7`） | `lib/community-targets.ts:14-63`；全部写 Action（同上 R7） | `tests/app/community-full-chain.test.tsx:256-307`；`tests/lib/community-targets.test.ts:25-77` | PASS |
| S25 | 已隐藏评论不出现在公开列表（`:12`） | `lib/community-queries.ts:389-478, 683-707` | `tests/lib/community-queries.test.ts:63-91`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S26 | 话题关联草稿内容被拒绝（`:17`） | `interaction-actions.ts:449-459`（`publishedOnly()`） | `tests/app/interaction-topic-actions.test.ts:131-141`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S27 | 已下架内容从收藏与关注列表消失（`:22`） | `lib/community-queries.ts:496-599` | `tests/lib/community-queries.test.ts:121-154`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S28 | 用户提交并修改众测评分（`crowdsourced-voting:7`） | `interaction-actions.ts:533-592`；`lib/db/schema.ts:246-260`；`lib/community-queries.ts:616-664` | `tests/app/interaction-vote-actions.test.ts:98-113`；`tests/lib/community-queries.test.ts:183-218` | PASS |
| S29 | 用户撤销众测评分（`:12`） | `interaction-actions.ts:594-628`；`lib/community-queries.ts:616-664`；`components/community/vote-control.tsx` | `tests/app/interaction-vote-actions.test.ts:98-113`；`tests/lib/community-queries.test.ts:183-218`；`tests/components/community-vote-panel.test.tsx:71-81` | PASS |
| S30 | 未登录用户尝试投票（`:17`） | `interaction-actions.ts:538-541, 598-601`；`components/community/community-vote-panel.tsx:60-67` | `tests/app/interaction-vote-actions.test.ts:73-80`；`tests/components/community-vote-panel.test.tsx:55-70`；`tests/app/community-full-chain.test.tsx:203-255` | PASS |
| S31 | 对草稿或非助手内容投票被拒绝（`:22`） | `interaction-actions.ts:542-554, 602-610`；`lib/community-targets.ts:30-32` | `tests/app/interaction-vote-actions.test.ts:81-97`；`tests/app/community-full-chain.test.tsx:256-307` | PASS |
| S32 | 众测均分与官方分不同（`:31`） | `lib/community-queries.ts:616-664`；`components/community/community-vote-panel.tsx:44-59`；`components/content/score-card.tsx` 未改 | `tests/app/community-full-chain.test.tsx:308-401`；`tests/lib/community-vote-isolation.test.tsx`；`tests/lib/community-protection-gates.test.ts:28-56` | PASS |
| S33 | 查看众测区块与数据说明（`evaluation-transparency:7`） | `components/community/community-vote-panel.tsx:53-59`；`app/about/page.tsx:40-54` | `tests/app/about-page.test.tsx:5-12`；`tests/components/community-vote-panel.test.tsx:55-70` | PASS |
| S34 | 了解社区内容审核与众测口径（`:12`） | `app/about/page.tsx:40-54`（先审后显、隐藏恢复、独立表 1–5 分不计入官方、徽章贡献数、收藏关注私密） | `tests/app/about-page.test.tsx:5-12` | PASS |

## 5. Coherence（一致性）

### 5.1 `design.md` 5 条 Decision 逐项核对

| # | Decision（`design.md` 行号） | 落地证据 | 结论 |
| --- | --- | --- | --- |
| 1 | 统一互动数据模型、六表 `0003` 迁移 + `migrate.ts` 幂等守护、目标 `published` 校验、四态共用、回复仅顶层（`:18`） | `lib/db/schema.ts:137-260`；`drizzle/0003_community_interactions.sql`；`lib/db/migrate.ts:50-121`；`instrumentation.ts:15-16`；`lib/community-targets.ts:14-63`；`interaction-actions.ts:78-94`；`tests/lib/db/community-interactions-schema.test.ts:46-146` | 遵循 |
| 2 | Server Action + 当前会话、限流/长度阈值、编辑回 `in-review`、本人删除、话题不编辑、敏感钩子默认放行、管理员隐藏/恢复（`:19`） | 10 个 Action 首行 `getCurrentUser()`（`interaction-actions.ts:58, 129, 183, 231, 304, 359, 432, 499, 538, 598`）；`lib/community-validation.ts:12-14, 206-243, 302-360`；`interaction-actions.ts:125-178, 180-219`；`lib/community-moderation.ts:14`；`app/admin/(protected)/community-actions.ts:27-68`；`tests/lib/community-interaction-validation.test.ts:22-107` | 遵循 |
| 3 | `community_votes` 独立表、已发布助手 × 九维度、1–5、单用户单维度一票可改可撤销、票数/一位小数均值/分布、「社区众测 · 非官方评分」、不改 `assistant_scores`（`:20`） | `lib/db/schema.ts:246-260`；`interaction-actions.ts:533-628`；`lib/community-queries.ts:616-664`；`components/community/community-vote-panel.tsx:44-115`；`tests/lib/community-queries.test.ts:183-218`；`tests/app/community-full-chain.test.tsx:308-401` | 遵循（Design Doc §3.2 冲突兜底见 W1） |
| 4 | 服务端内嵌图文分享卡（标题、摘要、`SITE_URL` 规范 URL）+ 复制链接反馈、不含二维码（`:21`） | `components/community/share-card.tsx:3-25`；`copy-link-button.tsx:5-33`；`app/community/[id]/page.tsx:70-71, 140`；`tests/components/community-interactions.test.tsx:83-95` | 遵循 |
| 5 | 先审后显、管理员同页分区通过/隐藏/恢复 + `[community-audit]`、已发布隐藏前台不可见、个人收藏关注仅本人可见、徽章按公开评论（含回复）+ 话题（`:22`） | `lib/community-status.ts:6-38`；`app/admin/(protected)/page.tsx:37-66, 95, 138, 195-197`；`community-actions.ts:55-57`；`app/members/[username]/page.tsx:56-66, 99, 121`；`lib/community-queries.ts:683-707`；`tests/app/admin-community-actions.test.ts:103-142`；`tests/app/members-page.test.tsx:94-135` | 遵循 |

### 5.2 Design Doc 与 delta spec 一致性

- Design Doc `docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md:154-167` 的 Spec Patch 清单与 5 份 delta spec 逐项对应：六表状态机、评论编辑回待审、收藏关注私密、分享卡片图文 + 复制链接、贡献数与徽章口径、话题筛选与作者待审/他人 404、目标已发布与公开过滤、众测 1–5 分与均值分布、`/about` 口径小节均已写入对应 spec；无互相矛盾条款。
- 唯一文字偏离为 Design Doc `:61`「投票唯一约束冲突兜底为更新」与 `interaction-actions.ts:586-589` 实现（见 W1）；`design.md` 的 5 条 Decision 未受影响。
- `tasks.md:4`（1.2）措辞写「在 `lib/queries.ts` 统一封装聚合查询」，而实际按 Design Doc `:35, :94` 落在 `lib/community-queries.ts`（`lib/queries.ts` 属受保护文件，未改动）。这是任务措辞与既定设计的口径差异，实现遵循 Design Doc 且满足保护边界，非功能偏离。

### 5.3 代码模式与既有项目一致性

- 新表/迁移沿用 `community-identity-and-auth` 模式：Drizzle `sqliteTable` + `drizzle/0003` + `lib/db/migrate.ts` 启动幂等守护（`lib/db/schema.ts:137-260`、`drizzle/0003_community_interactions.sql`、`lib/db/migrate.ts:50-121`），测试断言仅含幂等 DDL、无 DML（`tests/lib/community-protection-gates.test.ts:69-85`）。
- 查询层隔离：所有公开社区查询集中 `lib/community-queries.ts`，沿用 `publishedOnly()`（`lib/queries.ts`）；官方 `ScoreCard`、对比矩阵、`assistant_scores`、`lib/admin-session.ts` 均未修改（`git diff --name-only ee53ab8..HEAD -- <受保护文件>` 仅返回 `lib/db/schema.ts` 的新增社区表）。
- UI 沿用 `tailwind.config.ts` token（`rounded-card` / `rounded-panel` / `surface-*` / `brand-*` / `focus-ring` / `min-h-11`），`formatCommunityDateTime` 固定 `Asia/Shanghai`（`lib/community-format.ts:1-17`）；时间与响应式热区经 28 组 Chromium 视口复核通过。
- 权限边界与既有双 Cookie 体系一致：`totalk_community` 与 `totalk_admin` 互不通用，普通用户无法进入 `/admin` 或审核（`tests/app/admin-community-actions.test.ts:91-102`、`tests/app/community-full-chain.test.tsx:440-475`）。

## 6. 验证证据核对与未执行项

### 6.1 已引用并核对的证据（未重复跑全量测试）

| 证据来源 | 核对结果 |
| --- | --- |
| `docs/superpowers/validation/2026-12-27-community-interactions-and-publishing.md:27-36` | `npm test` 78 文件 / 371 用例全绿、`npm run typecheck`、`npm run lint`（0 警告）、`npm run build` 退出码全 0 |
| 同上 `:7-25` | RED→GREEN 证据：指定两测试文件从 `No test files found` 到 `2 passed / 8 passed`；11 份 task 报告均有 RED→GREEN 记录（review.md:105） |
| 同上 `:38-45` | Chromium 1280×800 与 375×812 各 14 URL，共 28 组全部 200 OK、无横向溢出、可见热区不足数 0 |
| 同上 `:47-61` | 双 Cookie 三视角（访客/普通登录用户/管理员）与隐私隔离断言 + 真实浏览器复核 |
| 同上 `:63-68` | `bash scripts/backup-db.sh` 备份成功、`PRAGMA integrity_check = ok`、8 张 `community_*` 表齐备；迁移仅幂等 DDL |
| `docs/superpowers/reports/2026-12-27-community-interactions-and-publishing-review.md:8-18, 109-119` | 最终轻量审查 PASS，Critical 0 / Important 0 / Minor 7 及 8 条 Global Constraints 通过、Minor 接受理由 |
| 主会话复跑 | `npm test`（78/371 全绿）、`npm run typecheck`、`npm run lint`（0 警告），退出码均为 0 |

### 6.2 未执行项（如实标注）

1. **线上生产环境真实账号手工验收未执行**：以本地 Next.js 生产构建（`npm run build`）+ 真实 Chromium 三视角与双 Cookie 复核、自动化测试断言替代（validation.md:61、review.md:107）。
2. **本次验证未重新执行 `npm test` / `typecheck` / `lint` / `build`**：按任务要求直接引用并核对已有产物与主会话刚刚复跑的结果，避免重复全量测试。
3. **静态分析 / Sonar 类扫描未执行**：项目为 Next.js + TypeScript，已有 `typecheck` 与 ESLint（`npm run lint` 0 警告）作为质量门禁；无额外静态扫描工具执行记录。
4. **多实例部署下的共享限流验证未执行**：进程内 `Map` 限流按 Design Doc `:143` 接受为单实例有效。

## 7. 最终结论

**PASS — 可归档。**

- Completeness：14/14 任务完成；10/10 Requirement、34/34 Scenario 均有实现与测试覆盖。
- Correctness：0 项 CRITICAL；1 项 WARNING（W1，与 Design Doc §3.2 的并发冲突兜底文字偏离，已有唯一索引兜底，审查已接受）；6 项 SUGGESTION（对应的 6 项 Minor，均为缓存刷新、边缘体验或防御性优化）。
- Coherence：5/5 Decision 遵循，delta spec 与 Design Doc 无实质矛盾，代码模式与既有项目一致。
- 后续若安排优化，建议优先处理 W1（`app/(community)/interaction-actions.ts:586-589` 唯一冲突兜底为更新）与 S6（`app/community/page.tsx:83-109` 筛选芯片参数保留或文案修正）；均不阻塞本次归档。

## 主会话复核补充

主会话在最终代码（`64d7d76` 及之后仅文档/状态提交）上重新执行 `npm test`（78 文件 / 371 用例全绿）、`npm run typecheck`（退出码 0）、`npm run lint`（0 警告 0 错误）。子代理报告中「本次重复全量测试未执行」仅指子代理内未重复运行，主会话已完成独立复验。
