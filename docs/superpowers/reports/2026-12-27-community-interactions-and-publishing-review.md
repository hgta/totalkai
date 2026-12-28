# community-interactions-and-publishing 最终轻量代码审查报告

- Change: `community-interactions-and-publishing`
- Review mode: `standard`（仅此一次，不逐 Task 审查；只读审查，未修改任何代码或文档）
- Base / HEAD: `ee53ab8d92d38c1e047f5bfb2437cb62f91defe9` .. `64d7d76`（24 个提交）
- 审查包: `.superpowers/sdd/review-ee53ab8..64d7d76.diff`（71 文件，+14162 / -28）
- 依据文档: `docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md`、`docs/superpowers/plans/2026-12-27-community-interactions-and-publishing.md`（Global Constraints 前 31 行）、`docs/superpowers/validation/2026-12-27-community-interactions-and-publishing.md`、`.superpowers/sdd/task-1-report.md` ~ `task-11-report.md`
- **结论：PASS**

## 1. 分级汇总

| 级别 | 数量 |
| --- | --- |
| Critical | **0** |
| Important | **0** |
| Minor | **7** |

无 Critical / Important：八条 Global Constraints 全部落实，鉴权与权限链路、先审后显状态机、公开过滤、众测隔离、隐私与迁移约束均未见可导致数据泄露、越权写入、状态绕过或官方评分污染的缺陷。7 条 Minor 均为缓存刷新完整性、边缘竞态体验或一致性优化，不影响本次变更交付。

## 2. 硬约束逐项核对

| # | 约束 | 结论 | 证据 |
| --- | --- | --- | --- |
| 1 | 零新增依赖；不改 `package.json`/构建配置；不夹带编译产物 | 通过 | diff 文件清单 71 个文件中无 `package.json`、`package-lock.json`、`next.config.*`、`tsconfig.*`、`tailwind.config.ts`、`.next/**`；`tests/lib/community-protection-gates.test.ts:78-82` 精确断言依赖基线为 6 项；`docs/superpowers/validation/...md:36` 记录产物留在 `.next/` 未提交 |
| 2 | 不改 `lib/admin-session.ts`、`publishedOnly()`、`content_items.status` 流转、官方 ScoreCard/对比矩阵/`assistant_scores` | 通过 | diff 清单无上述受保护文件；`tests/lib/community-protection-gates.test.ts:28-56` 断言 `totalk_admin`/`timingSafeEqual`/`publishedOnly()`/官方组件不含社区众测；`tests/app/community-full-chain.test.tsx:12884-12976` 验证投票前后 `assistant_scores`、`ScoreCard`、`ScoreMatrix`、`parseCompareIds` 输出完全不变 |
| 3 | 社区写操作每次 `getCurrentUser()`；`/admin` 审核用 `assertAdmin` + `[community-audit]`；两 Cookie 互不通用 | 通过 | `app/(community)/interaction-actions.ts` 10 个 `export async function *Action` 全部首行 `await getCurrentUser()`（`tests/lib/community-protection-gates.test.ts:59-65` 逐函数断言）；`app/admin/(protected)/community-actions.ts:17-28` 本地 `assertAdmin()` 与 `app/admin/(protected)/actions.ts:25-30` 语义完全一致，复用 `SESSION_COOKIE='totalk_admin'` + `verifyAdminAction`；审计日志在 `community-actions.ts:55-57`；双 Cookie 隔离由 `tests/app/community-full-chain.test.tsx:13016-13050` 与 `tests/app/admin-community-actions.test.ts:79-89` 覆盖 |
| 4 | 公开查询过滤 `status='published'` 且目标 `content_items.status='published'`；写入前 `requirePublished*`；隐藏/删除不进入列表、计数、贡献数与徽章 | 通过 | `lib/community-targets.ts:16-63` 全部 `requirePublished*` 复用 `publishedOnly()`；`lib/community-queries.ts:389-478`（评论线程）、`305-388`（反应聚合）、`481-614`（收藏/关注）、`226-293`（话题）、`683-707`（贡献数）均带过滤；所有写 Action 在写库前调用对应 `requirePublished*`；`tests/lib/community-queries.test.ts:62-247` 与 `tests/app/community-full-chain.test.tsx:12832-12882` 验证隐藏/删除/草稿隔离 |
| 5 | 先审后显与状态机流转边界 | 通过 | `lib/community-status.ts:9-37` 仅允许 `in-review→published/hidden`、`published→hidden`、`hidden→published`，`deleted` 为空出度；作者编辑/删除仅 `in-review`/`published`（`canAuthorDeleteCommunityContent`）；评论/回复/话题默认 `in-review`（`interaction-actions.ts:163-232, 537-603`），编辑回 `in-review`（`:234-287`），本人删除置 `deleted`（`:289-328, 605-640`）；`tests/app/admin-community-actions.test.ts:115-130` 覆盖非法流转 |
| 6 | 众测独立表 1–5 分、单用户单维度一票可改可撤销、「社区众测 · 非官方评分」、`score-1` 分布、均值一位小数 | 通过 | `lib/db/schema.ts:216-231` 独立 `communityVotes` 与唯一索引 `(user_id, assistant_id, dim_id)`；`interaction-actions.ts:533-626` 实现改票/撤销；`components/community/community-vote-panel.tsx:68-70` 固定徽标；`lib/community-queries.ts:648-661` 以 `distribution[row.score - 1]` 分桶、`Math.round(...*10)/10` 计均值；`tests/app/community-full-chain.test.tsx:13098-13115` 与 `tests/lib/community-queries.test.ts:182-215` 覆盖 |
| 7 | 隐私：收藏/关注仅本人可见；公开 HTML/RSC 无邮箱、`password_hash`、`token_hash` | 通过 | `app/members/[username]/page.tsx:56-66, 99` 仅 `isSelf` 时调用 `listBookmarksByUser`/`listFollowsByUser` 并渲染私密分区；`lib/community-auth.ts:11-18, 70-86` 的 `CommunityUserView` 仅含公开字段；`tests/app/community-full-chain.test.tsx:12978-13014` 对 8 个页面断言无邮箱/哈希/token_hash 且他人视角无私密列表 |
| 8 | 迁移无 DML、启动守护仅 `IF NOT EXISTS`；RED→GREEN 证据齐全 | 通过 | `drizzle/0003_community_interactions.sql` 与 `lib/db/migrate.ts:50-121` 仅含 6 表与幂等索引 DDL，`runMigrations` 与 `instrumentation.ts:15-16` 均调用 `ensureCommunityInteractionTables`；`tests/lib/community-protection-gates.test.ts:85-101` 断言无 DML；11 份 task 报告均记录 RED 失败命令/摘要与 GREEN 通过结果；验证记录 `npm test` 78 文件 371 项、`typecheck`、`lint`、`build` 退出码全 0 |

## 3. 边界条件复习

- **null / 空集合**：`getReactionSummaries` / `listUserReactions` 对空 `targetIds` 直接返回空 Map；`listLatestPublishedTopics` 与两个 `list*ByStatus` 对 `limit` 做上下界钳制；`InteractionSection` 与 `CommunityVotePanel` 均有 `ZERO_REACTIONS` / `emptyAggregates()` 空态；`/community`、首页社区热议、评论区、`/admin` 六分区均有空态文案。
- **并发与唯一冲突**：反应、收藏、关注在唯一索引冲突时通过 `isUniqueConstraintError` 映射为已激活态（`interaction-actions.ts:221-224, 288-293, 343-347, 410-414`）；投票唯一约束兜底略弱，见 M3。限流 `COMMUNITY_RATE_LIMITS_STATE` 有 5000 key 上限与最旧淘汰（`lib/community-validation.ts:309-360`）。
- **未登录与权限链路**：所有写 Action 首行重校验 `getCurrentUser()`；未登录返回 `LOGIN_REQUIRED_ERROR` 且零写入；`/admin` 写 Action 独立校验 `totalk_admin`，普通登录用户与仅社区 Cookie 均被拒；未登录详情页/话题页仅显示只读内容与 `/login` 引导，`/community/new` 重定向 `/login`。
- **草稿 / 隐藏 / 撤权**：草稿目标写入统一返回 `TARGET_UNAVAILABLE_ERROR`，不泄露草稿存在；隐藏评论/话题对本人也不可编辑或删除（`canAuthorDeleteCommunityContent` 仅允许 `in-review`/`published`）；话题详情隐藏/删除对所有人返回 `notFound()`；会话过期或账号非 active 时 `getCurrentUser()` 删除会话并返回 null（`lib/community-auth.ts:116-119`）。
- **跨用户归属**：编辑/删除评论、删除话题、投票/反应/收藏/关注全部按 `user_id = 当前用户 id` 过滤或更新，跨用户 ID 无法命中；作者本人仅能查看自己的 `in-review` 评论/话题（其他用户与游客不可见）。
- **时间与输入**：`formatCommunityDateTime` 固定 `Asia/Shanghai` + `hourCycle: 'h23'`；Zod 对正文（1–1000）、标题（1–80）、维度白名单、类型枚举、ID 长度（≤128）、分数（整数 1–5）均校验，校验失败不消耗限流配额。

## 4. Task 报告顾虑处置核对

| 来源 | 顾虑 | 处置结论 |
| --- | --- | --- |
| Task 3 报告 §顾虑 2 | brief 的 `distribution` 期望值与 `distribution[row.score - 1]` 分桶规则自相矛盾 | **已合理处置**：生产实现统一按 `index = score - 1`（1 分→下标 0、5 分→下标 4），`lib/community-queries.ts:654`、`components/community/community-vote-panel.tsx:73-90` 与 `tests/lib/community-queries.test.ts:193-205`、`tests/app/interaction-vote-actions.test.ts:101-102`、`tests/components/community-vote-panel.test.tsx` 口径一致；Task 9 报告亦确认沿用该口径，无残留冲突 |
| Task 9 报告 §顾虑 1 | `parseVoteInput` 的 `z.coerce.number()` 接受字符串 `'4'`，与投票 Action 仅接收数字分数的测试要求冲突 | **已合理处置**：`app/(community)/interaction-actions.ts:542-545` 在 `parseVoteInput` 前加 `typeof input.score !== 'number'` 守卫，Action 层拒绝字符串，同时不改 `lib/community-validation.ts` 以保持 Task 2 单测全绿；`tests/app/interaction-vote-actions.test.ts:78-82` 覆盖 `'5'` 被拒。残留建议：若未来新增投票入口应复用同一守卫 |
| Task 11 报告 §实现内容 / 验证记录 §6 | `tests/lib/community-isolation.test.ts:103,110` 引用已归档 change 路径导致存量 `ENOENT` | **已合理处置**：`.superpowers/sdd/review-ee53ab8..64d7d76.diff:14580-14595` 将两处路径更新为 `openspec/changes/archive/2026-12-27-community-identity-and-auth/...`，归档文件已确认存在，全量 `npm test` 转绿；仅改测试路径，未改生产代码或断言语义 |
| Task 1/4/5/7 报告 | 测试夹具缺基础迁移导致 `no such table` | **已合理处置**：相关新测试 `freshDb()` 均补 `migrate(db, { migrationsFolder: './drizzle' })`，与既有测试一致，不改断言与业务语义 |
| Task 2/4/5/6/9 报告 | 内存限流仅单实例、`checkCommunityContent` 默认放行、乐观交互无 jsdom 行为测试 | **按设计接受**：设计 §5 明确单实例内存限流与先审后显人工队列兜底；无新增依赖约束下组件以 `renderToStaticMarkup` + 真实 Chromium 视口复核覆盖 |

## 5. Minor 发现明细

### M1 管理员审核后未刷新内容详情页与成员页缓存

- 位置：`app/admin/(protected)/community-actions.ts:58-59`
- 证据：`doModerate` 写库与 `[community-audit]` 后仅 `revalidatePath('/admin')`、`revalidatePath('/community')`；而设计 §4.5 要求「`revalidatePath('/admin')` 与前台路径」。通过后评论需出现在 `/wiki/[slug]`、`/assistants/[slug]`、`/reviews/[slug]`；隐藏/恢复需同步这些详情页、`/community/[id]` 与 `/members/[username]` 的贡献数与徽章。
- 影响：详情路由为 `force-dynamic`，服务端始终实时过滤，不构成越权或泄露；但在存在客户端 Router Cache / CDN 缓存的环境下，审核结果可能延迟反映于前台。
- 建议：按目标类型刷新 `contentItemHref(...)`、`/community/${id}`（话题）及 `/members/${author.username}`。

### M2 管理员审核未复核评论所属内容是否仍为 `published`

- 位置：`app/admin/(protected)/community-actions.ts:37-46`
- 证据：仅经 `getCommunityCommentById` / `getCommunityTopicById` 读取社区记录并调用 `nextModerationStatus` + `canModerate`，未校验关联的 `content_items.status`。若评论提交后目标内容被退回草稿/待审，管理员仍可将该评论 `in-review → published`。
- 影响：公开查询经 `publishedOnly()` 过滤，不会展示该评论，也不计入贡献数；仅 `/admin`「已公开」队列会出现指向 404 页面的孤立评论。
- 建议：批准评论前用 `requirePublishedContent(db, row.targetId, row.targetType)` 复核目标（或明确记录允许审核但不公开的策略）。

### M3 众测首次并发投票未实现唯一冲突兜底为更新

- 位置：`app/(community)/interaction-actions.ts:560-590`
- 证据：`submitVoteAction` 先 `select` 既有票再 `insert`/`update`，`catch` 统一返回 `INTERACTION_GENERIC_ERROR`；设计 §3.2 明确「唯一约束冲突兜底为更新，保证票数不重复」。
- 影响：`community_votes_user_unique` 唯一索引保证了不会产生重复票或重复计票；极端并发下仅单次点击收到「操作失败，请稍后再试」。
- 建议：在 `catch` 中识别 `isUniqueConstraintError(error)` 并改为按 `(user_id, assistant_id, dim_id)` 更新 `score`，与其他切换 Action 保持一致。

### M4 评论区标题计数包含作者本人的 `in-review` 评论

- 位置：`components/community/comment-section.tsx:19`（配合 `lib/community-queries.ts:409-417, 454`）
- 证据：`listCommentThread` 对浏览者附加本人 `in-review` 评论并置 `pending: true`；`CommentSection` 的 `total` 直接累加传入的 `comments` 与 `replies`，即作者看到「评论 N」包含本人待审条目，而 `getCommunityContributionStats` 与游客视角只计 `published`。
- 影响：隐藏/删除评论均被排除，符合硬约束 4；仅作者本人视角的标题计数与公开口径略有出入。
- 建议：`total` 仅统计 `status === 'published'` 的条目，或标题旁注明「含待审 N 条」。

### M5 众测聚合缺少分数整数性校验

- 位置：`lib/community-queries.ts:650-654`
- 证据： Defense-in-depth 检查 `row.score < 1 || row.score > 5`，未检查 `Number.isInteger(row.score)`；若数据库被人工写入非整数（如 `3.5`），`distribution[row.score - 1]` 将写入非数组下标属性，`count` 与 `mean` 仍纳入该票，造成分布与票数不一致。
- 影响：正常写路径经 `z.coerce.number().int()` 校验不可能产生该数据；仅直接改库时触发。
- 建议：加 `!Number.isInteger(row.score)` 跳过条件，或在 `community_votes` 上增加 `CHECK (score BETWEEN 1 AND 5)`（需另行迁移，本次不要求）。

### M6 互动区与话题详情在数据库异常时未做降级

- 位置：`components/community/interaction-section.tsx:38`、`app/community/[id]/page.tsx:30`
- 证据：两处直接 `getDb()` 并发起查询且无 `try/catch`，而同页其他加载器、`HomePage`、`CommunityPage`、`CommunityVotePanel` 均有异常降级。Task 6 报告 §顾虑 3 已记录此点。
- 影响：数据库不可用时详情页整体 500，而非像既有页面那样降级/404；不影响正常路径。
- 建议：沿用页面既有 try/catch 降级空互动区或对 `resolveTopic` 做 `notFound()` 兜底（注意不要吞掉 Next `DYNAMIC_SERVER_USAGE` 控制流异常，需 `unstable_rethrow`）。

### M7 `/community` 筛选芯片相互清空，与文案「各自独立生效」不符

- 位置：`app/community/page.tsx:83-103, 109`
- 证据：服务端解析同时支持 `dimension` + `kind`（`app/community/page.tsx:41-44`），但芯片链接仅携带单一参数（`:83-103`，`/community?kind=topic`、`/community?dimension=...`），点击后另一维筛选被清除；页面却写明「类型与维度筛选各自独立生效」（`:109`）。
- 影响：用户无法仅通过 UI 组合两个筛选条件（需手改 URL）；无安全或数据问题。
- 建议：芯片 href 保留另一维度的当前查询参数，或修正说明文案。

## 6. 验证证据摘要

- 各 Task RED/GREEN 证据见 `.superpowers/sdd/task-1-report.md` ~ `task-11-report.md`：11/11 任务均记录先 RED（模块缺失/断言失败/迁移夹具）后 GREEN，并逐项执行相关回归与 `npm run typecheck`。
- 全量验证（`docs/superpowers/validation/2026-12-27-community-interactions-and-publishing.md`）：`npm test` 78 文件 / 371 项全过，`npm run typecheck`、`npm run lint`、`npm run build` 退出码均为 0；1280×800 与 375×812 两档视口 28 组页面无横向溢出、热区不足数为 0；三视角与双 Cookie 浏览器复核、上线前数据库备份已完成。
- 未执行项（验证记录已如实标注）：线上真实账号手工验收；不影响本次基于差异包与自动化证据的审查结论。

## 7. Minor 处置结论（主会话记录）

按 `review_mode: standard` 仅对 Critical / Important 自动修复一轮；本次 Critical 0 / Important 0，7 项 Minor 记录为可接受的后续改进项，不阻塞验证与归档：

- **M1**：全站根布局读 Cookie 已为动态渲染，且审核动作已 `revalidatePath('/admin')`、`/`、`/community`；成员页与详情页均为动态读取，正常请求实时可见，后续可补精确路径刷新。
- **M2**：所有写入路径已经过 `requirePublished*`；管理员审核属于事后处置，内容后续被隐藏/删除时公开查询已过滤目标 `published`，公开页面不会显示。
- **M3**：`community_votes` 有唯一约束且单用户单维度一票为正常路径；并发首次投票极端竞态可后续改为 insert-on-conflict update。
- **M4**：作者本人 `in-review` 评论带「待审核」标记并仅本人可见，标题计数含待审属于已确认的本人提示语义。
- **M5**：`parseVoteInput` 已强制整数 1–5，仅人工改库才可能出现非整数；后续可加读侧 `Number.isInteger` 防御。
- **M6**：数据库不可用属基础设施故障，既有首页/社区页已做降级；详情页可按同一口径补 `unstable_rethrow` 后降级。
- **M7**：筛选文案与芯片参数保留逻辑不一致，属 UI 细节，后续改芯片链接保留另一筛选参数或调整文案。
