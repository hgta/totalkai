---
comet_change: community-interactions-and-publishing
role: technical-design
canonical_spec: openspec
archived-with: 2026-12-29-community-interactions-and-publishing
status: final
---

# 社区互动、话题与众测 · 技术设计

## 1. 目标与边界

在 `community-identity-and-auth` 已落地的社区账号/会话体系与 `multimodal-evaluation-displays` 已落地的展示容器之上，补齐普通读者之间的互动与社区内容发布链路：评论与楼中回复、表情反应、收藏/关注、话题与提问、众测打分、分享卡片、首页社区动态流，以及 `/admin` 的社区内容审核。

- **硬边界**：不改 `lib/admin-session.ts` 与 `assertAdmin` 鉴权、不改 `content_items` 审核流转与 `lib/queries.ts` 的 `publishedOnly()`、不修改 `assistant_scores` / `ScoreCard` / 对比矩阵 / 榜单数值、不发布现有 demo 草稿、不新增运行时依赖、不引入实时推送或外部截图/二维码服务。
- **用户边界**：普通社区用户只能操作自己的内容与互动记录；审核、隐藏、恢复仅管理员在 `/admin` 执行；未登录访客只读并见登录引导。
- **视觉边界**：沿用 `tailwind.config.ts` 的 `theme.extend` token；互动区使用 `rounded-card` / `rounded-panel`、`surface-*`、`brand-*`、`focus-ring` 与 `min-h-11` 热区；众测区块与官方 `ScoreCard` 使用不同容器与标识，避免混淆。

## 2. 架构与数据流

```
详情页 / 社区页 (Server Component)
  └─ getCurrentUser() + lib/community-queries.ts（统一过滤 published）
        ├─ <InteractionSection>（服务端）：反应栏 / 收藏 / 关注 / 分享卡片 / 评论区
        ├─ <CommunityVotePanel>（服务端）：助手九维度社区聚合
        └─ 客户端小组件 ──► Server Actions（interaction-actions.ts）
                              ├─ getCurrentUser() 重新校验（未登录返回通用错误）
                              ├─ lib/community-validation.ts（长度 + 频率）
                              ├─ lib/community-targets.ts（目标必须 published）
                              ├─ lib/community-moderation.ts（敏感检查钩子）
                              ├─ lib/community-status.ts（审核状态流转）
                              └─ 写库 → revalidatePath
/admin (Server Component) ──► community-actions.ts（assertAdmin + 审计日志）
```

- **写入入口单一**：所有互动写操作走 `'use server'` 文件中的 Server Action，不在页面内联修改数据库；每个 action 入口重新调用 `getCurrentUser()`，不信任页面状态。
- **公开读取单一**：所有公开社区查询集中在 `lib/community-queries.ts`，统一要求互动记录 `status = 'published'` 且其关联内容 `content_items.status = 'published'`；`lib/queries.ts` 的官方查询不引入社区字段。
- **草稿隔离**：互动目标统一按 `content_items.id` 写入，写入前经 `lib/community-targets.ts` 校验存在、类型匹配且 `status = 'published'`，否则返回通用失败，不泄露草稿是否存在；话题关联内容、众测对象（助手档案）同样校验。

## 3. 数据模型与迁移

### 3.1 新枚举（`lib/db/schema.ts`）

- `COMMUNITY_CONTENT_STATUSES = ['in-review', 'published', 'hidden', 'deleted'] as const`（评论与话题共用，默认 `in-review`）。
- `COMMUNITY_REACTION_KINDS = ['useful', 'agree', 'question'] as const`（标签：有用 / 赞同 / 有疑问）。
- `COMMUNITY_FOLLOW_TARGET_TYPES = ['assistant', 'topic'] as const`。
- `COMMUNITY_TOPIC_KINDS = ['topic', 'question'] as const`。
- 其余复用现有类型：评论/话题关联内容类型复用 `ContentType`，反应目标类型为 `'content' | 'comment'`。

### 3.2 六张新表

| 表 | 列 | 约束与索引 |
| --- | --- | --- |
| `community_comments` | `id` text PK（UUID）、`target_type` text（`ContentType`）、`target_id` text（`content_items.id`）、`user_id` text FK → `community_users.id`（`ON DELETE CASCADE`）、`parent_id` text（可空，仅指向同目标顶层评论）、`body` text、`status` text（`CommunityContentStatus`，默认 `in-review`）、`edited_at` integer 可空、`created_at` integer、`updated_at` integer | `community_comments_target_idx` `(target_type, target_id, status, created_at)`；`community_comments_user_idx` `(user_id, status)`；`community_comments_parent_idx` `(parent_id)`；`community_comments_status_idx` `(status, created_at)` |
| `community_reactions` | `id` text PK、`user_id` text FK 级联、`target_type` text（`content` / `comment`）、`target_id` text、`kind` text（`CommunityReactionKind`）、`created_at` integer | `community_reactions_user_unique` `(user_id, target_type, target_id, kind)`；`community_reactions_target_idx` `(target_type, target_id, kind)` |
| `community_bookmarks` | `id` text PK、`user_id` text FK 级联、`content_id` text FK → `content_items.id`（`ON DELETE CASCADE`）、`created_at` integer | `community_bookmarks_user_unique` `(user_id, content_id)`；`community_bookmarks_user_idx` `(user_id, created_at)` |
| `community_follows` | `id` text PK、`user_id` text FK 级联、`target_type` text（`assistant` / `topic`）、`target_id` text、`created_at` integer | `community_follows_user_unique` `(user_id, target_type, target_id)`；`community_follows_target_idx` `(target_type, target_id)` |
| `community_topics` | `id` text PK、`user_id` text FK 级联、`kind` text（`topic` / `question`）、`title` text、`body` text、`dimension_id` text 可空、`related_content_id` text 可空 FK → `content_items.id`、`status` text（默认 `in-review`）、`created_at` integer、`updated_at` integer | `community_topics_status_idx` `(status, created_at)`；`community_topics_user_idx` `(user_id, status)`；`community_topics_dimension_idx` `(dimension_id, status)` |
| `community_votes` | `id` text PK、`user_id` text FK 级联、`assistant_id` text FK → `content_items.id`（`ON DELETE CASCADE`）、`dim_id` text、`score` integer（1–5）、`created_at` integer、`updated_at` integer | `community_votes_user_unique` `(user_id, assistant_id, dim_id)`；`community_votes_assistant_idx` `(assistant_id, dim_id)` |

- **外键与级联**：`lib/db/client.ts` 已显式开启 `foreign_keys = ON`；评论与话题不做物理删除（本人删除置 `status = 'deleted'`），仅在会话/用户或目标内容被物理删除时级联。
- **收藏与关注取消**：`community_bookmarks` / `community_follows` 取消即物理删除该用户自己的行；`community_reactions` 取消同理；保留区间由唯一索引兜底并发重复写入。
- **投票 upsert**：按 `(user_id, assistant_id, dim_id)` 查询既有行，存在则更新 `score` / `updated_at`，否则插入；唯一约束冲突兜底为更新，保证票数不重复。

### 3.3 迁移落地（沿用 `community-identity-and-auth` 模式）

1. `lib/db/schema.ts` 声明六张表、枚举与索引，作为类型单一真相源。
2. 新增 `drizzle/0003_community_interactions.sql` 与 `drizzle/meta/0003_snapshot.json`，`drizzle/meta/_journal.json` 增加 `idx: 3` 条目；`npx drizzle-kit generate` 验证无漂移。
3. `lib/db/migrate.ts` 导出 `ensureCommunityInteractionTables(db)`：以 `CREATE TABLE IF NOT EXISTS` 与 `CREATE INDEX IF NOT EXISTS` 补齐六张表及索引，并在 `runMigrations` 与 `instrumentation.ts` 启动迁移路径中调用；可重复执行、不含 DML。
4. 上线前备份 `data/totalkai.db`（`bash scripts/backup-db.sh`）；回退保留表或按备份恢复。

## 4. 领域模块与核心规则

### 4.1 状态机（`lib/community-status.ts`）

- 状态：`in-review`（待审，仅本人与管理员可见）、`published`（公开）、`hidden`（管理员隐藏，仅管理员可见）、`deleted`（本人删除，终态，不对外可见）。
- 管理员流转：`in-review → published`（通过）、`in-review → hidden`（拒绝/隐藏）、`published → hidden`（隐藏）、`hidden → published`（恢复）；其余流转拒绝。
- 纯函数：`isPublicCommunityStatus(status)`、`canModerate(from, to)`、`nextModerationStatus(from, action: 'approve' | 'hide' | 'restore')`；越权或非法流转返回 `null` 并在 action 中忽略。
- 本人删除：仅 `published` / `in-review` 状态可置 `deleted`；`deleted` 不可再恢复；被隐藏内容本人不可删除（避免绕过审核痕迹）。

### 4.2 校验与限流（`lib/community-validation.ts` 扩展）

- 评论/回复正文：`trim` 后 1–1000 字符；回复 `parentId` 必须指向同 `target_type/target_id` 且状态为 `published` 的顶层评论（`parent_id` 为空），不允许回复的回复。
- 话题：`kind` 属于 `topic | question`；标题 `trim` 后 1–80 字符；正文 `trim` 后 1–2000 字符；`dimensionId` 可空但非空时必须是 `EVALUATION_DIMENSIONS` 中的维度 id；`relatedContentId` 可空但非空时必须是已发布内容。
- 反应：`kind` 属于三枚举；目标为已发布内容或已公开评论。
- 众测：`dimId` 合法、`score` 为 1–5 整数；目标助手必须是已发布 `assistant_profile`。
- 频率限制：进程内 `Map` 固定窗口，键为 `动作:用户id`，上限 5000 键并惰性清理过期项（沿用登录限流实现风格）：
  - 评论/回复：3 次 / 60 秒；话题：2 次 / 10 分钟；反应切换 / 收藏 / 关注：60 次 / 60 秒；众测投票或撤销：30 次 / 60 秒。
  - 超限统一返回「操作过于频繁，请稍后再试」；输入校验失败不消耗配额（先校验后计数）。

### 4.3 目标校验与敏感内容钩子

- `lib/community-targets.ts`：`requirePublishedContent(db, id, expectedType?)`、`requirePublishedAssistant(db, id)`、`requirePublishedComment(db, id)`、`requirePublishedTopic(db, id)`；未命中返回 `null`，调用方统一返回通用错误「内容不存在或不可互动」，不区分草稿/隐藏/不存在。
- `lib/community-moderation.ts`：`checkCommunityContent(input: { kind: 'comment' | 'topic'; body: string; title?: string }): { ok: true } | { ok: false; reason: string }` 同步钩子，默认放行；先审后显已由人工审核队列兜底，预留此位供后续接入词表或外部检测。

### 4.4 查询层（`lib/community-queries.ts`）

- **评论**：`listCommentThread(db, targetType, targetId, viewerId)` 返回顶层公开评论（最新在前）及其公开回复（时间升序），附作者视图（`id/username/nickname/avatarSeed`）、`editedAt`、每种反应计数与当前用户已选反应；`viewerId` 存在时附加本人 `in-review` 评论并标记 `pending: true`（`hidden`/`deleted` 不返回）。
- **反映聚合**：`getReactionSummaries(db, targetType, targetIds)` → `Map<targetId, Record<kind, number>>`，只统计目标公开且目标内容公开的记录；`listUserReactions(db, userId, targetType, targetIds)`。
- **收藏/关注**：`isBookmarked` / `isFollowing`；`listBookmarksByUser` 仅返回仍为 `published` 的内容；`listFollowsByUser` 仅返回仍为已发布的助手与话题；`countAssistantFollowers(db, assistantId)`。
- **话题**：`listPublishedTopics(db, { dimensionId?, kind? })`、`getPublishedTopic(db, id)`、`listLatestPublishedTopics(db, limit)`（首页）；作者本人可用 `getTopicForAuthor(db, id, userId)` 读取自己的 `in-review` 话题详情。
- **众测**：`getCommunityVoteAggregates(db, assistantId)` → 各维度 `{ count, mean（一位小数）, distribution: [c1..c5] }`；`getUserVotes(db, userId, assistantId)`；聚合只读 `community_votes`，不触碰 `assistant_scores`。
- **贡献数**：`getCommunityContributionStats(db, userId)` 返回 `{ commentCount, topicCount, total }`（`status = 'published'` 的评论含回复 + 话题）；`/members/[username]` 用 `total` 调用 `computeCommunityBadge` 并展示两项公开计数。
- **管理员队列**：`listCommunityCommentsByStatus(db, status, limit)`、`listCommunityTopicsByStatus(db, status, limit)`（`in-review` / `published` / `hidden`，`published` 取最近 50 条）。

### 4.5 Server Actions

- `app/(community)/interaction-state.ts`：`InteractionFormState`（`status: 'idle' | 'error' | 'success'`、`message`、`fieldErrors`）与初始值常量（非 `'use server'` 文件）。
- `app/(community)/interaction-actions.ts`（`'use server'`）：
  - 表单类（`useActionState`）：`createCommentAction`（FormData：`targetType`、`targetId`、`parentId?`、`body`）、`editCommentAction`（`commentId`、`body`）、`createTopicAction`（`kind`、`title`、`body`、`dimensionId?`、`relatedContentId?`）。
  - 切换类（类型化参数，返回 `{ ok: boolean; message?: string; count?: number; active?: boolean }`）：`toggleReactionAction`、`toggleBookmarkAction`、`toggleFollowAction`、`submitVoteAction`、`clearVoteAction`、`deleteCommentAction`。
  - 所有 action：`getCurrentUser()` → 未登录返回通用错误「请先登录」；长度/频率/目标/敏感检查；写库；`revalidatePath` 对应详情路径、`/community`、`/members/[username]` 与 `/admin`（仅需刷新处）；不抛出数据库错误原文。
- `app/admin/(protected)/community-actions.ts`（`'use server'`）：`moderateCommentAction` / `moderateTopicAction`，接收 `id` 与 `action`（`approve` / `hide` / `restore`）；复用 `assertAdmin`（`lib/admin-session.ts`）；校验目标存在与 `canModerate`；更新 `status` 与 `updated_at`；输出 `console.info('[community-audit]', JSON.stringify({ actor: 'admin', targetType, targetId, action, at: new Date().toISOString() }))`；`revalidatePath('/admin')` 与前台路径。

### 4.6 页面与组件

| 路由 / 组件 | 职责与交互 |
| --- | --- |
| `components/community/interaction-section.tsx`（服务端） | 详情页统一互动区容器：接收内容信息与当前用户；渲染反应栏、收藏、关注（助手）、分享卡片、评论区；未登录时写操作入口显示登录引导链接，不隐藏评论区只读内容 |
| `components/community/reaction-bar.tsx` / `bookmark-button.tsx` / `follow-button.tsx`（客户端） | 已登录调用切换 action 并乐观显示计数/状态，失败回退并显示错误；按钮 `aria-pressed`、`min-h-11` |
| `components/community/share-card.tsx`（服务端）+ `copy-link-button.tsx`（客户端） | 展示标题、摘要与规范 URL（`getEnv().SITE_URL` + 内容路径），复制成功显示「已复制」，失败提示手动复制；不含二维码 |
| `components/community/comment-section.tsx`（服务端）+ `comment-composer.tsx` / `comment-item.tsx`（客户端） | 顶层评论最新在前、回复时间升序；本人评论显示「编辑」「删除」与「待审核」标记；编辑提交后回到待审；表单用 `useActionState` 展示字段错误 |
| `components/community/community-vote-panel.tsx` + `vote-control.tsx` | 助手详情页独立区块，固定徽标「社区众测 · 非官方评分」；每维度显示均分（一位小数）、票数、1–5 分布条与投票控件；不进入 `ScoreCard` 与对比矩阵 |
| `app/wiki/[slug]/page.tsx`、`app/assistants/[slug]/page.tsx`、`app/reviews/[slug]/page.tsx` | 追加 `<InteractionSection>`；助手页另加 `<CommunityVotePanel>`；不修改既有评分/证据/关联区块 |
| `app/community/page.tsx` | 已发布话题列表（标题、摘要、作者、时间、类型与维度标签）、维度/类型筛选（查询参数服务端过滤）、发帖入口（未登录引导登录） |
| `app/community/new/page.tsx` | 已登录发帖表单（话题/提问、标题、正文、可选维度、可选关联已发布内容）；未登录重定向 `/login`；提交成功显示待审提示与返回列表链接 |
| `app/community/[id]/page.tsx` | 已发布话题详情（完整正文、作者、关联维度/内容链接、关注按钮与关注数）；本人可查看自己的 `in-review` 话题并见待审提示；隐藏/删除/不存在返回 `notFound()` |
| `components/home/community-feed.tsx` | 首页「社区热议」模块，只展示最新已发布话题，空态显示引导文案；挂载到 `editorial-home.tsx` |
| `components/site-header.tsx` | `NAV_ITEMS` 增加 `{ href: '/community', label: '社区' }`，复用现有激活态与移动端菜单 |
| `app/members/[username]/page.tsx` | 徽章改用真实贡献数；展示公开评论数/话题数；仅本人访问时加载并展示收藏与关注列表（他人视角不查询、不渲染） |
| `app/admin/(protected)/page.tsx` | 保留内容审核，新增「社区评论」「社区话题」分区，各含待审 / 已公开（最近 50 条）/ 已隐藏列表与通过、隐藏、恢复按钮 |
| `app/about/page.tsx` | 新增「社区内容与众测口径」小节：先审后显、管理员隐藏/恢复、众测独立表不计入官方评分、徽章贡献口径 |

### 4.7 格式化辅助

- `lib/community-format.ts`：`formatCommunityDateTime(ms)` 使用 `Asia/Shanghai` 的 `Intl.DateTimeFormat` 输出 `YYYY-MM-DD HH:mm`，避免服务端/客户端时区不一致。

## 5. 权限、隐私与风险处置

- **鉴权**：互动写操作以 `getCurrentUser()` 为准，社区账号无法获得 `/admin` 权限；`app/admin` 布局与 `assertAdmin` 未改动。
- **归属校验**：编辑/删除评论只允许作者本人（服务端按 `user_id = 当前用户 id` 过滤）；本人只能删除自己的话题；他人的内容只能由管理员在 `/admin` 隐藏/恢复。
- **隐私**：个人主页收藏/关注仅本人可见，他人访问不触发查询；公开查询不返回邮箱、密码哈希、会话 token；`deleted`/`hidden` 评论窗口与计数均不计入。
- **隔离**：众测独立存取，不改 `assistant_scores`、榜单、对比矩阵；隐藏评论不给公开评论计数加一，草稿目标写入一律拒绝。
- **并发与幂等**：唯一索引（反应/收藏/关注/投票）由数据库兜底，冲突映射为已存在状态（切换语义）或更新（投票）；写操作单条语句在同步 SQLite 事务语义内完成。
- **内存限流**：单实例有效、重启重置，与登录限流同档风险，多实例部署时再替换共享存储（与既有约定一致，不因本次扩大改造范围）。
- **性能**：详情页查询为定点索引查询；首页只取最新 6 条；`/admin` 待审与已公开列表限制上限。

## 6. 测试策略

- **纯函数单测**：`lib/community-status.ts` 全部合法/非法流转；`lib/community-validation.ts` 长度/枚举/维度校验与限流（超限、窗口过期、键上限、校验失败不计数）；众测聚合（票数重算、均值一位小数、分布）；`lib/community-format.ts` 时区日期。
- **迁移与查询测试**（临时 SQLite）：`ensureCommunityInteractionTables` 重复执行幂等且不影响既有表；六表索引/唯一约束存在；草稿目标写入被拒绝且不泄露；隐藏评论不计入公开列表与计数；草稿内容收藏/关注列表过滤；投票 upsert 不重复计票。
- **Server Action 测试**：未登录被拒；评论默认 `in-review`、编辑后回 `in-review`、本人删除置 `deleted`、他人编辑/删除被拒；回复仅允许顶层且同目标；话题创建与关联校验；反应/收藏/关注切换幂等；`/admin` 动作校验 `assertAdmin`、非法流转忽略并输出 `[community-audit]` 日志。
- **页面与隔离测试**：三类详情页未登录只读加登录引导；`/community` 未登录可读、发帖引导登录；`/community/[id]` 隐藏/待审（非本人）404；首页动态流只含 `published`；个人主页他人视角不渲染收藏/关注、本人视角展示；`ScoreCard` 与对比矩阵输出不受众测数据影响；`/about` 含众测口径说明。
- **全量验证**：`npm test`、`npm run typecheck`、`npm run lint`、`npm run build` 全绿；1280×800 与 375×812 无横向溢出；普通登录用户与管理员两种视角复核。

## 7. Spec Patch

1. `openspec/changes/community-interactions-and-publishing/design.md`
   - Decision 1 细化为六张表字段、索引、唯一约束与 `community-*` 状态机（含 `hidden`/`deleted`）。
   - Decision 2 补充本人编辑评论回 `in-review`、话题不可编辑、频率限制与长度阈值。
   - Decision 3 明确 1–5 分制、助手 × 九维度、可改可撤销、均值为一位小数并按分布展示。
   - Decision 4 明确内嵌图文卡 + 复制链接、不含二维码、规范 URL 来自 `SITE_URL`。
   - Decision 5 补充管理员流转（通过/隐藏/恢复）、结构化 `[community-audit]` 日志、个人主页收藏/关注仅本人可见。
   - Open Questions 收敛为已确认的全量先审后显。
2. `specs/community-interactions/spec.md`：补充「评论编辑后重新进入待审」「收藏/关注仅本人可见」「分享卡片为图文卡 + 复制链接」「贡献数与徽章口径（公开评论含回复 + 话题）」。
3. `specs/community-topics/spec.md`：补充「话题详情页与维度/类型筛选」「本人可见待审话题，隐藏/删除对非本人 404」「首页动态流最新已发布话题」。
4. `specs/content-repository/spec.md`：补充「评论、反应、收藏、关注、投票、话题关联写入前均校验目标已发布」「隐藏/已删除互动不进入公开查询与计数」「话题关联内容必须已发布」。
5. `specs/crowdsourced-voting/spec.md`：明确 1–5 分制、目标为已发布助手档案、可撤销、均值/票数/分布展示。
6. `specs/evaluation-transparency/spec.md`：补充 `/about` 社区口径小节（审核流、众测免责、徽章口径）。
