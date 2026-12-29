---
change: community-interactions-and-publishing
design-doc: docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md
base-ref: ee53ab8d92d38c1e047f5bfb2437cb62f91defe9
archived-with: 2026-12-29-community-interactions-and-publishing
---

# 社区互动、话题与众测 实施计划

> **给 agentic worker：** REQUIRED SUB-SKILL: 使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐个实施。步骤用 `- [ ]` 勾选框跟踪。
> 本计划基于 `base-ref: ee53ab8d92d38c1e047f5bfb2437cb62f91defe9`，把 `openspec/changes/community-interactions-and-publishing/tasks.md` 的 5 大项、12 条子任务（1.1–5.2）拆成 11 个可独立执行、带 TDD 红绿证据的任务，对齐技术设计 `docs/superpowers/specs/2026-12-27-community-interactions-and-publishing-design.md` 与 5 个 delta spec（`community-interactions`、`community-topics`、`content-repository`、`crowdsourced-voting`、`evaluation-transparency`）。

**Goal:** 在社区身份与展示容器之上交付评论/楼中回复、反应、收藏/关注、话题与提问、众测打分、分享卡片、首页社区动态流与 `/admin` 社区内容审核；所有互动目标必须是已发布内容，所有社区内容先审后显，众测与官方评分物理隔离。

**Architecture:** SQLite + Drizzle 新增六张互动表（评论、反应、收藏、关注、话题、众测投票），以 `drizzle/0003_community_interactions.sql` + 启动期 `ensureCommunityInteractionTables` 幂等落地。业务分四层：`lib/community-status.ts` / `lib/community-targets.ts` / `lib/community-moderation.ts` / `lib/community-validation.ts` 纯规则与目标校验；`lib/community-queries.ts` 统一公开查询与过滤；`app/(community)/interaction-actions.ts` 全部互动 Server Actions 每次通过 `getCurrentUser()` 重校验；`app/admin/(protected)/community-actions.ts` 管理员审核复用 `totalk_admin` 鉴权并输出 `[community-audit]` 日志。页面只消费查询层结果，详情页挂载 `<InteractionSection>`，助手页额外挂载 `<CommunityVotePanel>`，`/admin` 同页追加评论/话题审核分区。

**Tech Stack:** Next.js 15.5.28 App Router / React 19 / TypeScript strict / Drizzle ORM 0.45.4 + better-sqlite3 / zod 4.6.7 / Tailwind CSS 3.4.17 / Vitest 2.1（`environment: 'node'`，`npm test = vitest run`，组件用 `renderToStaticMarkup`）。不新增任何运行时或测试依赖。

## Global Constraints

- **每个 Task 完成后本地 `git commit`（不推送远端）**；commit message 用简体中文说明意图，提交前 `git status --short` 核对文件清单，不夹带编译产物、`pom.xml` 或构建无关文件。
- **不新增运行时/测试依赖**；不修改 `package.json`、`package-lock.json`、构建配置或部署脚本。`tests/components/visual-gates.test.tsx` 的零依赖门禁保持通过。
- **硬边界**：不改 `lib/admin-session.ts`（`totalk_admin` 与 HMAC 鉴权）、不改 `lib/queries.ts` 的 `publishedOnly()`、不改 `content_items.status` 审核流转、不改 `components/content/score-card.tsx` 与对比矩阵/榜单/`assistant_scores` 数值；不发布现有 demo 草稿；不接入实时推送、二维码或外部截图服务。
- **鉴权**：社区互动写操作只以 `getCurrentUser()` 为准；`/admin` 审核只以 `totalk_admin` 的 `verifyAdminAction` / `assertAdmin` 为准，两个 Cookie 互不通用。未登录访客可只读浏览并见登录引导。
- **公开查询**：统一经 `lib/community-queries.ts`；互动记录必须 `status = 'published'`，其关联内容必须 `content_items.status = 'published'`；评论/话题隐藏、删除记录不进入公开列表、公开计数、贡献数与徽章统计。
- **先审后显**：评论/回复/话题新建默认 `in-review`；评论编辑后回到 `in-review`；本人删除置 `deleted` 终态；管理员只允许 `in-review→published/hidden`、`published→hidden`、`hidden→published`；`deleted` 不可恢复；被隐藏内容本人不可删除或编辑。
- **众测隔离**：`community_votes` 独立读写，1–5 分、单用户单助手单维度一票、可修改可撤销；展示固定标注「社区众测 · 非官方评分」，绝不写入 `assistant_scores`。
- **视觉**：颜色只来自 `tailwind.config.ts` 的 `theme.extend` token，使用 `rounded-card` / `rounded-panel` / `surface-*` / `brand-*` / `focus-ring` / `min-h-11`；不引入字面色值、内置白色工具类或外链图片。
- **隐私**：个人主页收藏/关注仅本人访问时查询与展示；公开 HTML 与 RSC 载荷不得出现邮箱、`password_hash`、`token_hash`。
- **迁移**：增量脚本不含 DML；启动期守护只用 `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`；上线前备份 `data/totalkai.db`（`bash scripts/backup-db.sh`）。
- **测试**：沿用仓库现有 Vitest + `renderToStaticMarkup` 模式；每个任务先写失败测试并实际看到 RED，再最小实现看到 GREEN；不引入 jsdom 或 Testing Library。

## tasks.md 映射

| 计划任务 | 对应 tasks.md | 大项描述 / 覆盖内容 |
|---|---|---|
| Task 1 | 1.1、1.2（迁移） | 互动数据模型、0003 迁移、幂等补表守卫 |
| Task 2 | 1.3、4.1（规则） | 状态机、目标 `published` 校验、敏感钩子、输入校验/限流、时间格式化 |
| Task 3 | 1.2（查询）、5.1（查询测试） | 统一查询层与过滤（评论、反应、收藏、关注、话题、众测、贡献、管理队列） |
| Task 4 | 2.1（评论） | 评论/回复创建、本人编辑/删除 Server Actions（默认 `in-review`、校验限流） |
| Task 5 | 2.2、2.3（写操作） | 反应、收藏、关注切换 Server Actions 与唯一约束幂等 |
| Task 6 | 2.1、2.2、2.3（展示）、3.3 | 互动区组件、分享卡片/复制链接、三类详情页接入 |
| Task 7 | 2.3（个人主页）、3.1 | 话题/提问发布与 `/community` 列表/详情、导航入口、个人主页贡献/收藏/关注 |
| Task 8 | 3.2、4.2（口径） | 首页社区热议动态流、`/about` 社区内容与众测口径 |
| Task 9 | 4.1、4.2（隔离） | 众测投票/撤销 Actions、独立众测区块、官方评分离线验证 |
| Task 10 | 4.3 | `/admin` 社区评论/话题审核动作、审计日志与同页分区 |
| Task 11 | 5.1、5.2 | 页面链路回归、保护文件与隔离门禁、全量验证与验证报告 |

## File Structure（本次变更）

| 路径 | 职责 |
|---|---|
| `lib/db/schema.ts` | 追加六张社区互动表、四组枚举、类型导出与索引/唯一约束 |
| `drizzle/0003_community_interactions.sql` | Drizzle 增量迁移（六表 + 索引，无 DML） |
| `drizzle/meta/0003_snapshot.json` / `drizzle/meta/_journal.json` | Drizzle 快照与 `idx: 3` 日志条目（由 `drizzle-kit generate` 生成） |
| `lib/db/migrate.ts` / `instrumentation.ts` | `ensureCommunityInteractionTables(db)` 幂等补表并在启动/CLI 迁移路径调用 |
| `lib/community-status.ts` | 社区四态、管理员流转、`nextModerationStatus`、本人可删/改判断 |
| `lib/community-targets.ts` | `requirePublishedContent/Assistant/Comment/Topic` 目标校验 |
| `lib/community-moderation.ts` | `checkCommunityContent` 同步敏感内容钩子（默认放行） |
| `lib/community-format.ts` | `formatCommunityDateTime(ms)`（`Asia/Shanghai`，`YYYY-MM-DD HH:mm`） |
| `lib/community-validation.ts` | 扩展互动输入 zod 解析与进程内固定窗口限流（评论/话题/切换/投票） |
| `lib/community-queries.ts` | 所有公开互动查询、聚合、贡献统计、管理员队列与单条读取 |
| `app/(community)/interaction-state.ts` | `InteractionFormState`、`InteractionToggleResult`、通用文案常量（非 `'use server'`） |
| `app/(community)/interaction-actions.ts` | 全部社区互动 Server Actions（评论、话题、切换、投票） |
| `components/community/interaction-section.tsx` | 详情页统一互动区容器（反应/收藏/助手关注/分享卡/评论区） |
| `components/community/reaction-bar.tsx` / `bookmark-button.tsx` / `follow-button.tsx` | 客户端乐观切换组件（`aria-pressed`、`min-h-11`） |
| `components/community/share-card.tsx` / `copy-link-button.tsx` | 图文分享卡片（标题、摘要、规范 URL）与复制反馈（无二维码） |
| `components/community/comment-section.tsx` / `comment-composer.tsx` / `comment-item.tsx` | 评论区、发表/回复表单、本人编辑删除与待审标记 |
| `components/community/topic-form.tsx` | `/community/new` 客户端发帖表单（`useActionState`） |
| `components/community/community-vote-panel.tsx` / `vote-control.tsx` | 助手页独立众测区块与 1–5 分投票/撤销控件 |
| `components/home/community-feed.tsx` | 首页「社区热议」展示组件（仅接收已发布话题，含空态） |
| `app/community/page.tsx` / `new/page.tsx` / `[id]/page.tsx` | 社区列表与维度/类型筛选、发帖页（未登录重定向）、话题详情/本人待审可见 |
| `app/wiki/[slug]/page.tsx` / `app/assistants/[slug]/page.tsx` / `app/reviews/[slug]/page.tsx` | 详情页挂载互动区；助手页额外挂载众测区块，不动既有评分/证据/关联 |
| `components/home/editorial-home.tsx` / `app/page.tsx` | 首页挂载社区动态流，仅查询最新已发布话题 |
| `app/members/[username]/page.tsx` | 徽章改用真实贡献数，展示公开统计；仅本人加载收藏与关注 |
| `components/site-header.tsx` | 导航新增 `/community`「社区」入口 |
| `app/admin/(protected)/community-actions.ts` / `page.tsx` | 管理员审核 Actions（审计日志）与同页评论/话题待审、已公开、已隐藏分区 |
| `app/about/page.tsx` | 新增「社区内容与众测口径」小节 |
| `tests/**` | 上述模块的 schema/纯函数/查询/Actions/组件/页面/隔离/验证测试 |

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 1: 互动数据模型、0003 迁移与幂等补表守卫（tasks 1.1 + 1.2 迁移）
- [x] Task 1: 互动数据模型、0003 迁移与幂等补表守卫（tasks 1.1 + 1.2 迁移）

**Files:**
- Modify: `lib/db/schema.ts`
- Create: `drizzle/0003_community_interactions.sql`
- Create: `drizzle/meta/0003_snapshot.json`（由 `drizzle-kit generate` 生成）
- Modify: `drizzle/meta/_journal.json`
- Modify: `lib/db/migrate.ts`
- Modify: `instrumentation.ts`
- Test: `tests/lib/db/community-interactions-schema.test.ts`

**Interfaces:**
- Consumes: 既有 `contentItems`、`communityUsers`、`AppDb`（`lib/db/client.ts`）、`ensureCommunityTables` 与 `runMigrations`（`lib/db/migrate.ts`）。
- Produces: 枚举 `COMMUNITY_CONTENT_STATUSES` / `CommunityContentStatus`、`COMMUNITY_REACTION_KINDS` / `CommunityReactionKind`、`COMMUNITY_REACTION_TARGET_TYPES` / `CommunityReactionTargetType`、`COMMUNITY_FOLLOW_TARGET_TYPES` / `CommunityFollowTargetType`、`COMMUNITY_TOPIC_KINDS` / `CommunityTopicKind`；表对象 `communityComments`、`communityReactions`、`communityBookmarks`、`communityFollows`、`communityTopics`、`communityVotes`；行类型 `CommunityCommentRow`、`CommunityReactionRow`、`CommunityBookmarkRow`、`CommunityFollowRow`、`CommunityTopicRow`、`CommunityVoteRow`；函数 `ensureCommunityInteractionTables(db: AppDb): void`。Task 2–11 全部消费这些表与枚举。

- [x] **Step 1: 写失败的 schema / 迁移 / 幂等测试**

```ts
// tests/lib/db/community-interactions-schema.test.ts
import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables } from '@/lib/db/migrate'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  return drizzle(sqlite, { schema })
}

function tableNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
    .map((row) => row.name)
    .sort()
}

function indexNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as { name: string }[])
    .map((row) => row.name)
    .sort()
}

const user = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
  createdAt: 100,
  updatedAt: 100,
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values(user).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'published-entry', title: '已发布词条', status: 'published', createdAt: 100, updatedAt: 100 },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '助手', status: 'published', createdAt: 100, updatedAt: 100 },
  ]).run()
}

describe('社区互动 schema 与 0003 迁移', () => {
  it('0000–0003 顺序迁移后六张表与全部索引存在', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    expect(tableNames(db)).toEqual(expect.arrayContaining([
      'community_comments',
      'community_reactions',
      'community_bookmarks',
      'community_follows',
      'community_topics',
      'community_votes',
    ]))
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_comments_target_idx',
      'community_comments_user_idx',
      'community_comments_parent_idx',
      'community_comments_status_idx',
      'community_reactions_user_unique',
      'community_reactions_target_idx',
      'community_bookmarks_user_unique',
      'community_bookmarks_user_idx',
      'community_follows_user_unique',
      'community_follows_target_idx',
      'community_topics_status_idx',
      'community_topics_user_idx',
      'community_topics_dimension_idx',
      'community_votes_user_unique',
      'community_votes_assistant_idx',
    ]))
  })

  it('默认状态、唯一约束与级联行为符合设计', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    seed(db)

    db.insert(schema.communityComments).values({
      id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '评论', createdAt: 100, updatedAt: 100,
    }).run()
    expect(db.select().from(schema.communityComments).all()[0].status).toBe('in-review')

    const reaction = { id: 'r1', userId: 'u1', targetType: 'content' as const, targetId: 'c1', kind: 'useful' as const, createdAt: 100 }
    db.insert(schema.communityReactions).values(reaction).run()
    expect(() => db.insert(schema.communityReactions).values({ ...reaction, id: 'r2' }).run()).toThrow()

    db.insert(schema.communityBookmarks).values({ id: 'b1', userId: 'u1', contentId: 'c1', createdAt: 100 }).run()
    expect(() => db.insert(schema.communityBookmarks).values({ id: 'b2', userId: 'u1', contentId: 'c1', createdAt: 101 }).run()).toThrow()

    db.insert(schema.communityFollows).values({ id: 'f1', userId: 'u1', targetType: 'assistant', targetId: 'a1', createdAt: 100 }).run()
    expect(() => db.insert(schema.communityFollows).values({ id: 'f2', userId: 'u1', targetType: 'assistant', targetId: 'a1', createdAt: 101 }).run()).toThrow()

    db.insert(schema.communityTopics).values({
      id: 't1', userId: 'u1', kind: 'question', title: '标题', body: '正文', dimensionId: null, relatedContentId: 'c1', createdAt: 100, updatedAt: 100,
    }).run()
    expect(db.select().from(schema.communityTopics).all()[0].status).toBe('in-review')

    db.insert(schema.communityVotes).values({
      id: 'v1', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 4, createdAt: 100, updatedAt: 100,
    }).run()
    expect(() => db.insert(schema.communityVotes).values({
      id: 'v2', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 5, createdAt: 101, updatedAt: 101,
    }).run()).toThrow()

    db.delete(schema.communityUsers).run()
    expect(db.select().from(schema.communityComments).all()).toHaveLength(0)
    expect(db.select().from(schema.communityReactions).all()).toHaveLength(0)
    expect(db.select().from(schema.communityBookmarks).all()).toHaveLength(0)
    expect(db.select().from(schema.communityFollows).all()).toHaveLength(0)
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
    expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
  })

  it('ensureCommunityInteractionTables 在空库与已迁移库上重复执行幂等且不丢既有数据', () => {
    const empty = freshDb()
    ensureCommunityInteractionTables(empty)
    ensureCommunityInteractionTables(empty)
    expect(indexNames(empty)).toEqual(expect.arrayContaining([
      'community_comments_target_idx',
      'community_votes_user_unique',
    ]))

    const migrated = freshDb()
    migrate(migrated, { migrationsFolder: './drizzle' })
    seed(migrated)
    ensureCommunityInteractionTables(migrated)
    ensureCommunityInteractionTables(migrated)
    expect(migrated.select().from(schema.contentItems).all()).toHaveLength(2)
  })

  it('journal 含 idx 3 条目且 0003 SQL 含 breakpoint 与级联外键', () => {
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
      entries: { idx: number; tag: string; breakpoints: boolean }[]
    }
    expect(journal.entries.map((entry) => entry.idx)).toEqual([0, 1, 2, 3])
    expect(journal.entries[3]).toMatchObject({ tag: '0003_community_interactions', breakpoints: true })
    const sql = readFileSync('drizzle/0003_community_interactions.sql', 'utf8')
    expect(sql).toContain('--> statement-breakpoint')
    expect(sql).toContain('ON DELETE cascade')
    expect(sql).toContain('CREATE UNIQUE INDEX `community_votes_user_unique`')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/db/community-interactions-schema.test.ts`
Expected: FAIL（`ensureCommunityInteractionTables` 不存在或 `schema.communityComments` 为 `undefined`，且 `0003_community_interactions.sql` 尚未生成）。

- [x] **Step 3: 最小实现 schema、迁移、补表守护与启动接线**

在 `lib/db/schema.ts` 追加：

```ts
export const COMMUNITY_CONTENT_STATUSES = ['in-review', 'published', 'hidden', 'deleted'] as const
export type CommunityContentStatus = (typeof COMMUNITY_CONTENT_STATUSES)[number]

export const COMMUNITY_REACTION_KINDS = ['useful', 'agree', 'question'] as const
export type CommunityReactionKind = (typeof COMMUNITY_REACTION_KINDS)[number]

export const COMMUNITY_REACTION_TARGET_TYPES = ['content', 'comment'] as const
export type CommunityReactionTargetType = (typeof COMMUNITY_REACTION_TARGET_TYPES)[number]

export const COMMUNITY_FOLLOW_TARGET_TYPES = ['assistant', 'topic'] as const
export type CommunityFollowTargetType = (typeof COMMUNITY_FOLLOW_TARGET_TYPES)[number]

export const COMMUNITY_TOPIC_KINDS = ['topic', 'question'] as const
export type CommunityTopicKind = (typeof COMMUNITY_TOPIC_KINDS)[number]

/** 社区评论与楼中回复：默认待审，本人删除置 deleted，不物理删除。 */
export const communityComments = sqliteTable(
  'community_comments',
  {
    id: text('id').primaryKey(),
    targetType: text('target_type').$type<ContentType>().notNull(),
    targetId: text('target_id').notNull(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    parentId: text('parent_id'),
    body: text('body').notNull(),
    status: text('status').$type<CommunityContentStatus>().notNull().default('in-review'),
    editedAt: integer('edited_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('community_comments_target_idx').on(t.targetType, t.targetId, t.status, t.createdAt),
    index('community_comments_user_idx').on(t.userId, t.status),
    index('community_comments_parent_idx').on(t.parentId),
    index('community_comments_status_idx').on(t.status, t.createdAt),
  ],
)

/** 社区反应：同一用户对同一目标同一类型至多一条。 */
export const communityReactions = sqliteTable(
  'community_reactions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    targetType: text('target_type').$type<CommunityReactionTargetType>().notNull(),
    targetId: text('target_id').notNull(),
    kind: text('kind').$type<CommunityReactionKind>().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('community_reactions_user_unique').on(t.userId, t.targetType, t.targetId, t.kind),
    index('community_reactions_target_idx').on(t.targetType, t.targetId, t.kind),
  ],
)

/** 社区收藏：仅收藏已发布内容，取消即物理删除本人记录。 */
export const communityBookmarks = sqliteTable(
  'community_bookmarks',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    contentId: text('content_id').notNull().references(() => contentItems.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('community_bookmarks_user_unique').on(t.userId, t.contentId),
    index('community_bookmarks_user_idx').on(t.userId, t.createdAt),
  ],
)

/** 社区关注：关注已发布助手档案或话题，取消即物理删除本人记录。 */
export const communityFollows = sqliteTable(
  'community_follows',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    targetType: text('target_type').$type<CommunityFollowTargetType>().notNull(),
    targetId: text('target_id').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('community_follows_user_unique').on(t.userId, t.targetType, t.targetId),
    index('community_follows_target_idx').on(t.targetType, t.targetId),
  ],
)

/** 社区话题与提问：默认待审，关联内容可空，关联内容下架后公开查询按未发布处理。 */
export const communityTopics = sqliteTable(
  'community_topics',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<CommunityTopicKind>().notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    dimensionId: text('dimension_id'),
    relatedContentId: text('related_content_id').references(() => contentItems.id, { onDelete: 'set null' }),
    status: text('status').$type<CommunityContentStatus>().notNull().default('in-review'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('community_topics_status_idx').on(t.status, t.createdAt),
    index('community_topics_user_idx').on(t.userId, t.status),
    index('community_topics_dimension_idx').on(t.dimensionId, t.status),
  ],
)

/** 社区众测投票：用户 × 已发布助手档案 × 评测维度唯一，独立于 assistant_scores。 */
export const communityVotes = sqliteTable(
  'community_votes',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    assistantId: text('assistant_id').notNull().references(() => contentItems.id, { onDelete: 'cascade' }),
    dimId: text('dim_id').notNull(),
    score: integer('score').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('community_votes_user_unique').on(t.userId, t.assistantId, t.dimId),
    index('community_votes_assistant_idx').on(t.assistantId, t.dimId),
  ],
)

export type CommunityCommentRow = InferSelectModel<typeof communityComments>
export type CommunityReactionRow = InferSelectModel<typeof communityReactions>
export type CommunityBookmarkRow = InferSelectModel<typeof communityBookmarks>
export type CommunityFollowRow = InferSelectModel<typeof communityFollows>
export type CommunityTopicRow = InferSelectModel<typeof communityTopics>
export type CommunityVoteRow = InferSelectModel<typeof communityVotes>
```

Run `npx drizzle-kit generate --name community_interactions`，确认生成 `drizzle/0003_community_interactions.sql`、`drizzle/meta/0003_snapshot.json`，且 `drizzle/meta/_journal.json` 追加 `idx: 3`、`tag: "0003_community_interactions"`。生成 SQL 必须包含上述六张表、全部索引与唯一索引，字段默认值与 `ON DELETE cascade` / `ON DELETE set null` 和 schema 一致；不得手改 snapshot。

在 `lib/db/migrate.ts` 追加并调整导出：

```ts
/**
 * 社区互动六表启动期幂等补表守护。
 * 只包含 CREATE TABLE/INDEX IF NOT EXISTS，不含 DML，可安全重复执行。
 */
export function ensureCommunityInteractionTables(db: AppDb): void {
  db.$client.exec(`
    CREATE TABLE IF NOT EXISTS community_comments (
      id text PRIMARY KEY NOT NULL,
      target_type text NOT NULL,
      target_id text NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      parent_id text,
      body text NOT NULL,
      status text DEFAULT 'in-review' NOT NULL,
      edited_at integer,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE INDEX IF NOT EXISTS community_comments_target_idx ON community_comments (target_type, target_id, status, created_at);
    CREATE INDEX IF NOT EXISTS community_comments_user_idx ON community_comments (user_id, status);
    CREATE INDEX IF NOT EXISTS community_comments_parent_idx ON community_comments (parent_id);
    CREATE INDEX IF NOT EXISTS community_comments_status_idx ON community_comments (status, created_at);
    CREATE TABLE IF NOT EXISTS community_reactions (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      target_type text NOT NULL,
      target_id text NOT NULL,
      kind text NOT NULL,
      created_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_reactions_user_unique ON community_reactions (user_id, target_type, target_id, kind);
    CREATE INDEX IF NOT EXISTS community_reactions_target_idx ON community_reactions (target_type, target_id, kind);
    CREATE TABLE IF NOT EXISTS community_bookmarks (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      content_id text NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
      created_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_bookmarks_user_unique ON community_bookmarks (user_id, content_id);
    CREATE INDEX IF NOT EXISTS community_bookmarks_user_idx ON community_bookmarks (user_id, created_at);
    CREATE TABLE IF NOT EXISTS community_follows (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      target_type text NOT NULL,
      target_id text NOT NULL,
      created_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_follows_user_unique ON community_follows (user_id, target_type, target_id);
    CREATE INDEX IF NOT EXISTS community_follows_target_idx ON community_follows (target_type, target_id);
    CREATE TABLE IF NOT EXISTS community_topics (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      kind text NOT NULL,
      title text NOT NULL,
      body text NOT NULL,
      dimension_id text,
      related_content_id text REFERENCES content_items(id) ON DELETE SET NULL,
      status text DEFAULT 'in-review' NOT NULL,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE INDEX IF NOT EXISTS community_topics_status_idx ON community_topics (status, created_at);
    CREATE INDEX IF NOT EXISTS community_topics_user_idx ON community_topics (user_id, status);
    CREATE INDEX IF NOT EXISTS community_topics_dimension_idx ON community_topics (dimension_id, status);
    CREATE TABLE IF NOT EXISTS community_votes (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      assistant_id text NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
      dim_id text NOT NULL,
      score integer NOT NULL,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_votes_user_unique ON community_votes (user_id, assistant_id, dim_id);
    CREATE INDEX IF NOT EXISTS community_votes_assistant_idx ON community_votes (assistant_id, dim_id);
  `)
}

export function runMigrations(db: AppDb = getDb()): void {
  migrate(db, { migrationsFolder })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
}
```

在 `instrumentation.ts` 的 `ensureCommunityTables(db)` 后追加：

```ts
    const { ensureCommunityInteractionTables } = await import('./lib/db/migrate')
    ensureCommunityInteractionTables(db)
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/db/community-interactions-schema.test.ts tests/lib/db/community-schema.test.ts`
Expected: PASS（新增 4 项 + 既有 5 项）。

- [x] **Step 5: 验证迁移无漂移并运行相关回归**

Run: `npx drizzle-kit generate` → Expected: 输出 `No schema changes, nothing to migrate`，不产生新文件。`npm run typecheck` → Expected: 退出码 0。`npm test -- tests/lib/draft-isolation.test.ts` → PASS。

- [x] **Step 6: 本地提交**

```bash
git add lib/db/schema.ts drizzle/0003_community_interactions.sql drizzle/meta/0003_snapshot.json drizzle/meta/_journal.json lib/db/migrate.ts instrumentation.ts tests/lib/db/community-interactions-schema.test.ts
git commit -m "feat(community): 新增评论反应收藏关注话题众测六表与 0003 幂等迁移"
```

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 2: 状态机、目标校验、敏感钩子、互动校验限流与时间格式（tasks 1.3 + 4.1 规则）
- [x] Task 2: 状态机、目标校验、敏感钩子、互动校验限流与时间格式（tasks 1.3 + 4.1 规则）

**Files:**
- Create: `lib/community-status.ts`
- Create: `lib/community-targets.ts`
- Create: `lib/community-moderation.ts`
- Create: `lib/community-format.ts`
- Modify: `lib/community-validation.ts`
- Test: `tests/lib/community-status.test.ts`
- Test: `tests/lib/community-targets.test.ts`
- Test: `tests/lib/community-moderation.test.ts`
- Test: `tests/lib/community-format.test.ts`
- Test: `tests/lib/community-interaction-validation.test.ts`

**Interfaces:**
- Consumes: Task 1 的表/枚举、`AppDb`、`publishedOnly()`、`EVALUATION_DIMENSIONS` / `DIMENSION_BY_ID`、既有 `lib/community-validation.ts` 的登录校验与限流。
- Produces:
  - `community-status.ts`: `COMMUNITY_MODERATION_ACTIONS`、`CommunityModerationAction`、`isPublicCommunityStatus(status)`、`canModerate(from, to)`、`nextModerationStatus(from, action)`、`canAuthorDeleteCommunityContent(status)`。
  - `community-targets.ts`: `requirePublishedContent(db, id, expectedType?)`、`requirePublishedAssistant(db, id)`、`requirePublishedComment(db, id)`、`requirePublishedTopic(db, id)`。
  - `community-moderation.ts`: `CommunityModerationInput`、`CommunityModerationResult`、`checkCommunityContent(input)`。
  - `community-format.ts`: `formatCommunityDateTime(ms: number): string`。
  - `community-validation.ts` 追加：`COMMENT_MAX_LENGTH`、`TOPIC_TITLE_MAX_LENGTH`、`TOPIC_BODY_MAX_LENGTH`、`parseCommentInput`、`parseEditCommentInput`、`parseCommentIdInput`、`parseTopicInput`、`parseReactionInput`、`parseBookmarkInput`、`parseFollowInput`、`parseVoteInput`、`parseClearVoteInput`、`CommunityRateLimitAction`、`COMMUNITY_RATE_LIMITS`、`COMMUNITY_RATE_LIMIT_MAX_KEYS`、`communityRateLimitKey`、`consumeCommunityRateLimit`、`isCommunityRateLimited`、`getCommunityRateLimitCountForTests`、`getCommunityRateLimitSizeForTests`、`resetCommunityRateLimitsForTests`。Task 3–10 消费全部接口。

- [x] **Step 1: 写失败的状态机、目标校验、敏感钩子、格式化与校验限流测试**

```ts
// tests/lib/community-status.test.ts
import { describe, expect, it } from 'vitest'
import {
  canAuthorDeleteCommunityContent,
  canModerate,
  isPublicCommunityStatus,
  nextModerationStatus,
} from '@/lib/community-status'

describe('社区内容状态机', () => {
  it('仅 published 视为公开状态', () => {
    expect(isPublicCommunityStatus('published')).toBe(true)
    for (const status of ['in-review', 'hidden', 'deleted'] as const) {
      expect(isPublicCommunityStatus(status)).toBe(false)
    }
  })

  it('管理员仅允许 in-review→published/hidden、published→hidden、hidden→published', () => {
    expect(canModerate('in-review', 'published')).toBe(true)
    expect(canModerate('in-review', 'hidden')).toBe(true)
    expect(canModerate('published', 'hidden')).toBe(true)
    expect(canModerate('hidden', 'published')).toBe(true)
    expect(canModerate('published', 'in-review')).toBe(false)
    expect(canModerate('hidden', 'in-review')).toBe(false)
    expect(canModerate('deleted', 'published')).toBe(false)
    expect(canModerate('deleted', 'hidden')).toBe(false)
  })

  it('nextModerationStatus 映射 approve/hide/restore 并拒绝非法流转', () => {
    expect(nextModerationStatus('in-review', 'approve')).toBe('published')
    expect(nextModerationStatus('in-review', 'hide')).toBe('hidden')
    expect(nextModerationStatus('published', 'hide')).toBe('hidden')
    expect(nextModerationStatus('hidden', 'restore')).toBe('published')
    expect(nextModerationStatus('published', 'approve')).toBeNull()
    expect(nextModerationStatus('in-review', 'restore')).toBeNull()
    expect(nextModerationStatus('hidden', 'hide')).toBeNull()
    expect(nextModerationStatus('deleted', 'restore')).toBeNull()
  })

  it('本人仅可删除或编辑 in-review/published，hidden/deleted 不可绕过', () => {
    expect(canAuthorDeleteCommunityContent('in-review')).toBe(true)
    expect(canAuthorDeleteCommunityContent('published')).toBe(true)
    expect(canAuthorDeleteCommunityContent('hidden')).toBe(false)
    expect(canAuthorDeleteCommunityContent('deleted')).toBe(false)
  })
})
```

```ts
// tests/lib/community-targets.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'
import { ensureCommunityInteractionTables } from '@/lib/db/migrate'
import {
  requirePublishedAssistant,
  requirePublishedComment,
  requirePublishedContent,
  requirePublishedTopic,
} from '@/lib/community-targets'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

describe('社区互动目标校验', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    db.insert(schema.communityUsers).values({
      id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝',
      passwordHash: 'scrypt$aa$bb', avatarSeed: 'u1', createdAt: 1, updatedAt: 1,
    }).run()
    db.insert(schema.contentItems).values([
      { id: 'wiki-pub', type: 'wiki', slug: 'pub', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'wiki-draft', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
      { id: 'assistant-pub', type: 'assistant_profile', slug: 'pub-ai', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'assistant-draft', type: 'assistant_profile', slug: 'draft-ai', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'wiki-pub', userId: 'u1', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm-pending', targetType: 'wiki', targetId: 'wiki-pub', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: 1, updatedAt: 1 },
      { id: 'cm-draft-target', targetType: 'wiki', targetId: 'wiki-draft', userId: 'u1', body: '草稿下评论', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityTopics).values([
      { id: 'tp-pub', userId: 'u1', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'tp-hidden', userId: 'u1', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 1, updatedAt: 1 },
    ]).run()
  })

  it('requirePublishedContent 只命中 published 且类型匹配', async () => {
    expect((await requirePublishedContent(db, 'wiki-pub'))?.id).toBe('wiki-pub')
    expect((await requirePublishedContent(db, 'wiki-pub', 'wiki'))?.id).toBe('wiki-pub')
    expect(await requirePublishedContent(db, 'wiki-pub', 'assistant_profile')).toBeNull()
    expect(await requirePublishedContent(db, 'wiki-draft')).toBeNull()
    expect(await requirePublishedContent(db, 'missing')).toBeNull()
  })

  it('requirePublishedAssistant 只命中已发布 assistant_profile', async () => {
    expect((await requirePublishedAssistant(db, 'assistant-pub'))?.id).toBe('assistant-pub')
    expect(await requirePublishedAssistant(db, 'assistant-draft')).toBeNull()
    expect(await requirePublishedAssistant(db, 'wiki-pub')).toBeNull()
  })

  it('requirePublishedComment 同时要求评论 published 且所属内容 published', async () => {
    expect((await requirePublishedComment(db, 'cm-pub'))?.id).toBe('cm-pub')
    expect(await requirePublishedComment(db, 'cm-pending')).toBeNull()
    expect(await requirePublishedComment(db, 'cm-draft-target')).toBeNull()
    expect(await requirePublishedComment(db, 'missing')).toBeNull()
  })

  it('requirePublishedTopic 只命中 published 话题', async () => {
    expect((await requirePublishedTopic(db, 'tp-pub'))?.id).toBe('tp-pub')
    expect(await requirePublishedTopic(db, 'tp-hidden')).toBeNull()
    expect(await requirePublishedTopic(db, 'missing')).toBeNull()
  })
})
```

```ts
// tests/lib/community-moderation.test.ts
import { describe, expect, it } from 'vitest'
import { checkCommunityContent } from '@/lib/community-moderation'

describe('社区敏感内容同步钩子', () => {
  it('默认放行评论与话题输入', () => {
    expect(checkCommunityContent({ kind: 'comment', body: '正常评论' })).toEqual({ ok: true })
    expect(checkCommunityContent({ kind: 'topic', title: '正常标题', body: '正常正文' })).toEqual({ ok: true })
  })
})
```

```ts
// tests/lib/community-format.test.ts
import { describe, expect, it } from 'vitest'
import { formatCommunityDateTime } from '@/lib/community-format'

describe('社区时间格式化', () => {
  it('按 Asia/Shanghai 输出 YYYY-MM-DD HH:mm，避免跨时区偏移', () => {
    expect(formatCommunityDateTime(Date.UTC(2026, 11, 26, 17, 30))).toBe('2026-12-27 01:30')
    expect(formatCommunityDateTime(Date.UTC(2026, 11, 27, 16, 5))).toBe('2026-12-28 00:05')
  })
})
```

```ts
// tests/lib/community-interaction-validation.test.ts
import { beforeEach, describe, expect, it } from 'vitest'
import {
  COMMENT_MAX_LENGTH,
  COMMUNITY_RATE_LIMIT_MAX_KEYS,
  TOPIC_BODY_MAX_LENGTH,
  TOPIC_TITLE_MAX_LENGTH,
  communityRateLimitKey,
  consumeCommunityRateLimit,
  getCommunityRateLimitCountForTests,
  getCommunityRateLimitSizeForTests,
  parseBookmarkInput,
  parseClearVoteInput,
  parseCommentInput,
  parseEditCommentInput,
  parseFollowInput,
  parseReactionInput,
  parseTopicInput,
  parseVoteInput,
  resetCommunityRateLimitsForTests,
} from '@/lib/community-validation'

describe('社区互动输入校验', () => {
  it('评论正文 trim 后 1–1000 字符，parentId 可选并规范化为 null', () => {
    const ok = parseCommentInput({ targetType: 'wiki', targetId: 'c1', parentId: '', body: '  好评论  ' })
    expect(ok.success).toBe(true)
    if (ok.success) {
      expect(ok.data).toEqual({ targetType: 'wiki', targetId: 'c1', parentId: null, body: '好评论' })
    }
    expect(parseCommentInput({ targetType: 'wiki', targetId: 'c1', body: '   ' }).success).toBe(false)
    expect(parseCommentInput({ targetType: 'wiki', targetId: 'c1', body: '字'.repeat(COMMENT_MAX_LENGTH + 1) }).success).toBe(false)
    expect(parseCommentInput({ targetType: 'bad', targetId: 'c1', body: '内容' }).success).toBe(false)
  })

  it('编辑评论与评论 id 校验', () => {
    expect(parseEditCommentInput({ commentId: 'cm1', body: '  更新  ' })).toEqual({ success: true, data: { commentId: 'cm1', body: '更新' } })
    expect(parseEditCommentInput({ commentId: '', body: '更新' }).success).toBe(false)
    expect(parseBookmarkInput({ contentId: 'c1' }).success).toBe(true)
    expect(parseBookmarkInput({ contentId: '  ' }).success).toBe(false)
  })

  it('话题 kind/长度/维度校验，空维度规范化为 null', () => {
    const ok = parseTopicInput({ kind: 'question', title: '  标题  ', body: '  正文  ', dimensionId: 'decision-quality', relatedContentId: '' })
    expect(ok.success).toBe(true)
    if (ok.success) {
      expect(ok.data).toEqual({ kind: 'question', title: '标题', body: '正文', dimensionId: 'decision-quality', relatedContentId: null })
    }
    expect(parseTopicInput({ kind: 'other', title: '标题', body: '正文' }).success).toBe(false)
    expect(parseTopicInput({ kind: 'topic', title: '字'.repeat(TOPIC_TITLE_MAX_LENGTH + 1), body: '正文' }).success).toBe(false)
    expect(parseTopicInput({ kind: 'topic', title: '标题', body: '字'.repeat(TOPIC_BODY_MAX_LENGTH + 1) }).success).toBe(false)
    expect(parseTopicInput({ kind: 'topic', title: '标题', body: '正文', dimensionId: 'not-a-dim' }).success).toBe(false)
  })

  it('反应/关注枚举与投票 1–5 整数校验', () => {
    expect(parseReactionInput({ targetType: 'content', targetId: 'c1', kind: 'useful' }).success).toBe(true)
    expect(parseReactionInput({ targetType: 'topic', targetId: 'c1', kind: 'useful' }).success).toBe(false)
    expect(parseReactionInput({ targetType: 'content', targetId: 'c1', kind: 'like' }).success).toBe(false)
    expect(parseFollowInput({ targetType: 'assistant', targetId: 'a1' }).success).toBe(true)
    expect(parseFollowInput({ targetType: 'content', targetId: 'c1' }).success).toBe(false)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: 5 }).success).toBe(true)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: '4' }).success).toBe(true)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: 0 }).success).toBe(false)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: 3.5 }).success).toBe(false)
    expect(parseClearVoteInput({ assistantId: 'a1', dimId: 'decision-quality' }).success).toBe(true)
  })
})

describe('社区互动频率限制（固定窗口）', () => {
  beforeEach(() => {
    resetCommunityRateLimitsForTests()
  })

  it('评论 3 次/60 秒、话题 2 次/10 分钟、切换 60 次/60 秒、投票 30 次/60 秒', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < 3; i++) expect(consumeCommunityRateLimit('comment', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('comment', 'u1', now)).toBe(false)
    expect(consumeCommunityRateLimit('comment', 'u1', now + 60_000)).toBe(true)

    for (let i = 0; i < 2; i++) expect(consumeCommunityRateLimit('topic', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('topic', 'u1', now)).toBe(false)
    expect(consumeCommunityRateLimit('topic', 'u2', now)).toBe(true)

    for (let i = 0; i < 60; i++) expect(consumeCommunityRateLimit('toggle', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('toggle', 'u1', now)).toBe(false)

    for (let i = 0; i < 30; i++) expect(consumeCommunityRateLimit('vote', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('vote', 'u1', now)).toBe(false)
  })

  it('超过窗口后重新计数，key 为 动作:用户id', () => {
    const now = 1_700_000_000_000
    expect(communityRateLimitKey('comment', 'u1')).toBe('comment:u1')
    for (let i = 0; i < 3; i++) consumeCommunityRateLimit('comment', 'u1', now)
    expect(getCommunityRateLimitCountForTests('comment', 'u1', now)).toBe(3)
    expect(consumeCommunityRateLimit('comment', 'u1', now + 59_999)).toBe(false)
    expect(consumeCommunityRateLimit('comment', 'u1', now + 60_000)).toBe(true)
    expect(getCommunityRateLimitCountForTests('comment', 'u1', now + 60_000)).toBe(1)
  })

  it('key 数量上限 5000，超出时淘汰最旧条目', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < COMMUNITY_RATE_LIMIT_MAX_KEYS + 5; i++) {
      expect(consumeCommunityRateLimit('toggle', `user-${i}`, now)).toBe(true)
    }
    expect(getCommunityRateLimitSizeForTests(now)).toBe(COMMUNITY_RATE_LIMIT_MAX_KEYS)
    expect(getCommunityRateLimitCountForTests('toggle', 'user-0', now)).toBe(0)
    expect(getCommunityRateLimitCountForTests('toggle', `user-${COMMUNITY_RATE_LIMIT_MAX_KEYS + 4}`, now)).toBe(1)
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-status.test.ts tests/lib/community-targets.test.ts tests/lib/community-moderation.test.ts tests/lib/community-format.test.ts tests/lib/community-interaction-validation.test.ts`
Expected: FAIL（模块/导出不存在，`community-targets` 导入失败或断言为 `undefined`）。

- [x] **Step 3: 最小实现**

```ts
// lib/community-status.ts
import type { CommunityContentStatus } from './db/schema'

export const COMMUNITY_MODERATION_ACTIONS = ['approve', 'hide', 'restore'] as const
export type CommunityModerationAction = (typeof COMMUNITY_MODERATION_ACTIONS)[number]

const MODERATION_TRANSITIONS: Record<CommunityContentStatus, readonly CommunityContentStatus[]> = {
  'in-review': ['published', 'hidden'],
  published: ['hidden'],
  hidden: ['published'],
  deleted: [],
}

const NEXT_STATUS: Record<CommunityContentStatus, Partial<Record<CommunityModerationAction, CommunityContentStatus>>> = {
  'in-review': { approve: 'published', hide: 'hidden' },
  published: { hide: 'hidden' },
  hidden: { restore: 'published' },
  deleted: {},
}

export function isPublicCommunityStatus(status: CommunityContentStatus): boolean {
  return status === 'published'
}

export function canModerate(from: CommunityContentStatus, to: CommunityContentStatus): boolean {
  return MODERATION_TRANSITIONS[from]?.includes(to) ?? false
}

export function nextModerationStatus(
  from: CommunityContentStatus,
  action: CommunityModerationAction,
): CommunityContentStatus | null {
  const next = NEXT_STATUS[from]?.[action]
  return next && canModerate(from, next) ? next : null
}

export function canAuthorDeleteCommunityContent(status: CommunityContentStatus): boolean {
  return status === 'published' || status === 'in-review'
}
```

```ts
// lib/community-targets.ts
import { and, eq } from 'drizzle-orm'
import type { AppDb } from './db/client'
import {
  communityComments,
  communityTopics,
  contentItems,
  type CommunityCommentRow,
  type CommunityTopicRow,
  type ContentItem,
  type ContentType,
} from './db/schema'
import { publishedOnly } from './queries'

export async function requirePublishedContent(
  db: AppDb,
  id: string,
  expectedType?: ContentType,
): Promise<ContentItem | null> {
  if (!id) {
    return null
  }
  const conditions = [eq(contentItems.id, id), publishedOnly()]
  if (expectedType) {
    conditions.push(eq(contentItems.type, expectedType))
  }
  const rows = await db.select().from(contentItems).where(and(...conditions)).limit(1).all()
  return rows[0] ?? null
}

export async function requirePublishedAssistant(db: AppDb, id: string): Promise<ContentItem | null> {
  return requirePublishedContent(db, id, 'assistant_profile')
}

export async function requirePublishedComment(db: AppDb, id: string): Promise<CommunityCommentRow | null> {
  if (!id) {
    return null
  }
  const rows = await db
    .select()
    .from(communityComments)
    .where(and(eq(communityComments.id, id), eq(communityComments.status, 'published')))
    .limit(1)
    .all()
  const comment = rows[0]
  if (!comment) {
    return null
  }
  const content = await requirePublishedContent(db, comment.targetId, comment.targetType)
  return content ? comment : null
}

export async function requirePublishedTopic(db: AppDb, id: string): Promise<CommunityTopicRow | null> {
  if (!id) {
    return null
  }
  const rows = await db
    .select()
    .from(communityTopics)
    .where(and(eq(communityTopics.id, id), eq(communityTopics.status, 'published')))
    .limit(1)
    .all()
  return rows[0] ?? null
}
```

```ts
// lib/community-moderation.ts
export interface CommunityModerationInput {
  kind: 'comment' | 'topic'
  body: string
  title?: string
}

export type CommunityModerationResult = { ok: true } | { ok: false; reason: string }

/**
 * 敏感内容同步检查钩子。
 * 当前策略为先审后显，人工审核队列兜底；本函数默认放行，后续可在此接入词表或外部检测，
 * 调用方必须在写入数据库前同步检查返回结果。
 */
export function checkCommunityContent(_input: CommunityModerationInput): CommunityModerationResult {
  return { ok: true }
}
```

```ts
// lib/community-format.ts
const COMMUNITY_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** 按站点时区输出 YYYY-MM-DD HH:mm，避免服务端/客户端时区不一致。 */
export function formatCommunityDateTime(ms: number): string {
  const parts = COMMUNITY_DATE_TIME_FORMATTER.formatToParts(new Date(ms))
  const valueOf = (type: 'year' | 'month' | 'day' | 'hour' | 'minute') =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${valueOf('year')}-${valueOf('month')}-${valueOf('day')} ${valueOf('hour')}:${valueOf('minute')}`
}
```

在 `lib/community-validation.ts` 顶部补充 `EVALUATION_DIMENSIONS` 与 schema 枚举导入，追加常量、字段并扩展 `CommunityField`：

```ts
import { EVALUATION_DIMENSIONS } from './evaluation-dimensions'
import {
  COMMUNITY_FOLLOW_TARGET_TYPES,
  COMMUNITY_REACTION_KINDS,
  COMMUNITY_REACTION_TARGET_TYPES,
  COMMUNITY_TOPIC_KINDS,
  CONTENT_TYPES,
} from './db/schema'

export const COMMENT_MAX_LENGTH = 1000
export const TOPIC_TITLE_MAX_LENGTH = 80
export const TOPIC_BODY_MAX_LENGTH = 2000
```

```ts
export type CommunityField =
  | 'email'
  | 'username'
  | 'nickname'
  | 'password'
  | 'account'
  | 'targetType'
  | 'targetId'
  | 'parentId'
  | 'body'
  | 'commentId'
  | 'kind'
  | 'title'
  | 'dimensionId'
  | 'relatedContentId'
  | 'contentId'
  | 'assistantId'
  | 'dimId'
  | 'score'
```

```ts
const DIMENSION_IDS = EVALUATION_DIMENSIONS.map((dimension) => dimension.id) as [string, ...string[]]
const BLANK_TO_NULL = (value: unknown): unknown =>
  value == null || (typeof value === 'string' && value.trim() === '') ? null : String(value).trim()

const targetIdSchema = z.string().trim().min(1, '目标不存在').max(128, '目标不存在')
const optionalParentIdSchema = z.preprocess(
  BLANK_TO_NULL,
  z.string().min(1, '评论不存在').max(128, '评论不存在').nullable(),
)
const optionalContentIdSchema = z.preprocess(
  BLANK_TO_NULL,
  z.string().min(1, '内容不存在').max(128, '内容不存在').nullable(),
)
const dimensionIdSchema = z.preprocess(
  BLANK_TO_NULL,
  z.enum(DIMENSION_IDS, { message: '评测维度不存在' }).nullable(),
)
const requiredDimensionIdSchema = z.enum(DIMENSION_IDS, { message: '评测维度不存在' })
const commentBodySchema = z.string().trim().min(1, '评论不能为空').max(COMMENT_MAX_LENGTH, '评论不超过 1000 个字符')

const commentSchema = z.object({
  targetType: z.enum(CONTENT_TYPES),
  targetId: targetIdSchema,
  parentId: optionalParentIdSchema,
  body: commentBodySchema,
})
const editCommentSchema = z.object({
  commentId: z.string().trim().min(1, '评论不存在').max(128, '评论不存在'),
  body: commentBodySchema,
})
const commentIdSchema = z.object({
  commentId: z.string().trim().min(1, '评论不存在').max(128, '评论不存在'),
})
const topicSchema = z.object({
  kind: z.enum(COMMUNITY_TOPIC_KINDS),
  title: z.string().trim().min(1, '标题不能为空').max(TOPIC_TITLE_MAX_LENGTH, '标题不超过 80 个字符'),
  body: z.string().trim().min(1, '正文不能为空').max(TOPIC_BODY_MAX_LENGTH, '正文不超过 2000 个字符'),
  dimensionId: dimensionIdSchema,
  relatedContentId: optionalContentIdSchema,
})
const reactionSchema = z.object({
  targetType: z.enum(COMMUNITY_REACTION_TARGET_TYPES),
  targetId: targetIdSchema,
  kind: z.enum(COMMUNITY_REACTION_KINDS),
})
const bookmarkSchema = z.object({ contentId: targetIdSchema })
const followSchema = z.object({
  targetType: z.enum(COMMUNITY_FOLLOW_TARGET_TYPES),
  targetId: targetIdSchema,
})
const voteSchema = z.object({
  assistantId: targetIdSchema,
  dimId: requiredDimensionIdSchema,
  score: z.coerce.number().int('评分必须为整数').min(1, '评分需为 1–5 分').max(5, '评分需为 1–5 分'),
})
const clearVoteSchema = z.object({
  assistantId: targetIdSchema,
  dimId: requiredDimensionIdSchema,
})

export type CommentInput = z.infer<typeof commentSchema>
export type EditCommentInput = z.infer<typeof editCommentSchema>
export type TopicInput = z.infer<typeof topicSchema>
export type ReactionInput = z.infer<typeof reactionSchema>
export type BookmarkInput = z.infer<typeof bookmarkSchema>
export type FollowInput = z.infer<typeof followSchema>
export type VoteInput = z.infer<typeof voteSchema>
export type ClearVoteInput = z.infer<typeof clearVoteSchema>

function parseWith<T>(schema: z.ZodType<T>, raw: unknown): ParseResult<T> {
  const parsed = schema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export function parseCommentInput(raw: { targetType?: unknown; targetId?: unknown; parentId?: unknown; body?: unknown }): ParseResult<CommentInput> {
  return parseWith(commentSchema, raw)
}

export function parseEditCommentInput(raw: { commentId?: unknown; body?: unknown }): ParseResult<EditCommentInput> {
  return parseWith(editCommentSchema, raw)
}

export function parseCommentIdInput(raw: { commentId?: unknown }): ParseResult<{ commentId: string }> {
  return parseWith(commentIdSchema, raw)
}

export function parseTopicInput(raw: { kind?: unknown; title?: unknown; body?: unknown; dimensionId?: unknown; relatedContentId?: unknown }): ParseResult<TopicInput> {
  return parseWith(topicSchema, raw)
}

export function parseReactionInput(raw: { targetType?: unknown; targetId?: unknown; kind?: unknown }): ParseResult<ReactionInput> {
  return parseWith(reactionSchema, raw)
}

export function parseBookmarkInput(raw: { contentId?: unknown }): ParseResult<BookmarkInput> {
  return parseWith(bookmarkSchema, raw)
}

export function parseFollowInput(raw: { targetType?: unknown; targetId?: unknown }): ParseResult<FollowInput> {
  return parseWith(followSchema, raw)
}

export function parseVoteInput(raw: { assistantId?: unknown; dimId?: unknown; score?: unknown }): ParseResult<VoteInput> {
  return parseWith(voteSchema, raw)
}

export function parseClearVoteInput(raw: { assistantId?: unknown; dimId?: unknown }): ParseResult<ClearVoteInput> {
  return parseWith(clearVoteSchema, raw)
}

export type CommunityRateLimitAction = 'comment' | 'topic' | 'toggle' | 'vote'

export const COMMUNITY_RATE_LIMITS: Record<CommunityRateLimitAction, { limit: number; windowMs: number }> = {
  comment: { limit: 3, windowMs: 60_000 },
  topic: { limit: 2, windowMs: 10 * 60_000 },
  toggle: { limit: 60, windowMs: 60_000 },
  vote: { limit: 30, windowMs: 60_000 },
}

export const COMMUNITY_RATE_LIMIT_MAX_KEYS = 5000

interface CommunityRateWindow {
  action: CommunityRateLimitAction
  startedAt: number
  count: number
}

/**
 * 社区互动限流：进程内固定窗口 Map，键为「动作:用户id」。
 * 每次调用惰性清理过期窗口，并在 key 数超过上限时按插入顺序淘汰最旧条目。
 * 限制：仅适用于单实例部署；多实例部署时须替换为共享存储（如 SQLite/Redis）。
 */
const COMMUNITY_RATE_LIMITS_STATE = new Map<string, CommunityRateWindow>()

export function communityRateLimitKey(action: CommunityRateLimitAction, userId: string): string {
  return `${action}:${userId}`
}

function pruneCommunityRateLimits(now: number): void {
  for (const [key, window] of COMMUNITY_RATE_LIMITS_STATE) {
    if (now - window.startedAt >= COMMUNITY_RATE_LIMITS[window.action].windowMs) {
      COMMUNITY_RATE_LIMITS_STATE.delete(key)
    }
  }
}

function evictCommunityRateLimits(): void {
  while (COMMUNITY_RATE_LIMITS_STATE.size > COMMUNITY_RATE_LIMIT_MAX_KEYS) {
    const oldest = COMMUNITY_RATE_LIMITS_STATE.keys().next().value
    if (oldest === undefined) {
      break
    }
    COMMUNITY_RATE_LIMITS_STATE.delete(oldest)
  }
}

/** 校验通过后调用：命中配额返回 true 并计数，超限返回 false 且不增加计数。 */
export function consumeCommunityRateLimit(
  action: CommunityRateLimitAction,
  userId: string,
  now: number = Date.now(),
): boolean {
  pruneCommunityRateLimits(now)
  const key = communityRateLimitKey(action, userId)
  const existing = COMMUNITY_RATE_LIMITS_STATE.get(key)
  if (!existing || now - existing.startedAt >= COMMUNITY_RATE_LIMITS[action].windowMs) {
    COMMUNITY_RATE_LIMITS_STATE.delete(key)
    COMMUNITY_RATE_LIMITS_STATE.set(key, { action, startedAt: now, count: 1 })
    evictCommunityRateLimits()
    return true
  }
  if (existing.count >= COMMUNITY_RATE_LIMITS[action].limit) {
    return false
  }
  existing.count += 1
  return true
}

export function isCommunityRateLimited(
  action: CommunityRateLimitAction,
  userId: string,
  now: number = Date.now(),
): boolean {
  pruneCommunityRateLimits(now)
  const window = COMMUNITY_RATE_LIMITS_STATE.get(communityRateLimitKey(action, userId))
  return window ? window.count >= COMMUNITY_RATE_LIMITS[action].limit : false
}

export function getCommunityRateLimitCountForTests(
  action: CommunityRateLimitAction,
  userId: string,
  now: number = Date.now(),
): number {
  pruneCommunityRateLimits(now)
  return COMMUNITY_RATE_LIMITS_STATE.get(communityRateLimitKey(action, userId))?.count ?? 0
}

export function getCommunityRateLimitSizeForTests(now: number = Date.now()): number {
  pruneCommunityRateLimits(now)
  return COMMUNITY_RATE_LIMITS_STATE.size
}

export function resetCommunityRateLimitsForTests(): void {
  COMMUNITY_RATE_LIMITS_STATE.clear()
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-status.test.ts tests/lib/community-targets.test.ts tests/lib/community-moderation.test.ts tests/lib/community-format.test.ts tests/lib/community-interaction-validation.test.ts`
Expected: PASS（5 个测试文件全部通过）。

- [x] **Step 5: 相关回归**

Run: `npm test -- tests/lib/community-validation.test.ts tests/lib/community-auth.test.ts && npm run typecheck`
Expected: PASS（既有注册/登录校验与 15 分钟登录限流不受影响；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-status.ts lib/community-targets.ts lib/community-moderation.ts lib/community-format.ts lib/community-validation.ts tests/lib/community-status.test.ts tests/lib/community-targets.test.ts tests/lib/community-moderation.test.ts tests/lib/community-format.test.ts tests/lib/community-interaction-validation.test.ts
git commit -m "feat(community): 新增社区状态机、目标校验、敏感钩子、互动校验与固定窗口限流"
```

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 3: 社区查询层与公开过滤门禁（task 1.2 查询 + task 5.1 查询测试）
- [x] Task 3: 社区查询层与公开过滤门禁（task 1.2 查询 + task 5.1 查询测试）

**Files:**
- Create: `lib/community-queries.ts`
- Test: `tests/lib/community-queries.test.ts`

**Interfaces:**
- Consumes: Task 1 的表/枚举、Task 2 的 `requirePublished*`（查询层不反向依赖 targets，避免循环）、`AppDb`、`publishedOnly()`、`EVALUATION_DIMENSIONS`。
- Produces:
  - 视图类型 `CommunityAuthorView`、`CommunityReactionSummary`、`CommunityCommentView`、`CommunityBookmarkView`、`CommunityFollowView`、`CommunityTopicView`、`CommunityVoteAggregate`、`CommunityContributionStats`、`CommunityModerationCommentView`、`CommunityModerationTopicView`。
  - 查询函数：`listCommentThread`、`getReactionSummaries`、`listUserReactions`、`isBookmarked`、`listBookmarksByUser`、`isFollowing`、`listFollowsByUser`、`countAssistantFollowers`、`listPublishedTopics`、`getPublishedTopic`、`listLatestPublishedTopics`、`getTopicForAuthor`、`countTopicFollowers`、`getCommunityVoteAggregates`、`getUserVotes`、`getCommunityContributionStats`、`listCommunityCommentsByStatus`、`listCommunityTopicsByStatus`、`getCommunityCommentById`、`getCommunityTopicById`。Task 4–11 均消费这些函数。

- [x] **Step 1: 写失败的查询层测试**

```ts
// tests/lib/community-queries.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import {
  countAssistantFollowers,
  countTopicFollowers,
  getCommunityContributionStats,
  getCommunityTopicById,
  getCommunityVoteAggregates,
  getPublishedTopic,
  getReactionSummaries,
  getTopicForAuthor,
  getUserVotes,
  isBookmarked,
  isFollowing,
  listBookmarksByUser,
  listCommentThread,
  listCommunityCommentsByStatus,
  listCommunityTopicsByStatus,
  listFollowsByUser,
  listLatestPublishedTopics,
  listPublishedTopics,
  listUserReactions,
} from '@/lib/community-queries'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
    { id: 'u3', email: 'cara@example.com', username: 'cara_01', nickname: '卡拉', passwordHash: 'h', avatarSeed: 'u3', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'a2', type: 'assistant_profile', slug: 'draft-helper', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
    { id: 'r1', type: 'review_article', slug: 'article', title: '公开文章', status: 'published', createdAt: 1, updatedAt: 1 },
  ]).run()
}

describe('社区查询层与公开过滤', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    seed(db)
  })

  it('评论线程仅返回公开评论和本人待审评论，回复时间升序，隐藏/删除/他人待审不返回', async () => {
    db.insert(schema.communityComments).values([
      { id: 'top-pub-old', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '较早公开评论', status: 'published', createdAt: 100, updatedAt: 100 },
      { id: 'top-pub-new', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: null, body: '最新公开评论', status: 'published', createdAt: 300, updatedAt: 300 },
      { id: 'reply-1', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: 'top-pub-old', body: '回复一', status: 'published', createdAt: 110, updatedAt: 110 },
      { id: 'reply-2', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: 'top-pub-old', body: '回复二', status: 'published', createdAt: 120, updatedAt: 120 },
      { id: 'top-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '被隐藏评论', status: 'hidden', createdAt: 400, updatedAt: 400 },
      { id: 'top-deleted', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '被删除评论', status: 'deleted', createdAt: 500, updatedAt: 500 },
      { id: 'own-pending', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '本人待审评论', status: 'in-review', createdAt: 600, updatedAt: 600 },
      { id: 'other-pending', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: null, body: '他人待审评论', status: 'in-review', createdAt: 700, updatedAt: 700 },
    ]).run()

    const viewerThread = await listCommentThread(db, 'wiki', 'c1', 'u1')
    expect(viewerThread.map((comment) => comment.id)).toEqual(['own-pending', 'top-pub-new', 'top-pub-old'])
    expect(viewerThread[0].pending).toBe(true)
    expect(viewerThread[0].status).toBe('in-review')
    const old = viewerThread.find((comment) => comment.id === 'top-pub-old')!
    expect(old.replies.map((reply) => reply.id)).toEqual(['reply-1', 'reply-2'])
    expect(old.author).toEqual({ id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' })
    const html = JSON.stringify(viewerThread)
    expect(html).not.toContain('被隐藏评论')
    expect(html).not.toContain('他人待审评论')
    expect(html).not.toContain('被删除评论')

    const guestThread = await listCommentThread(db, 'wiki', 'c1', null)
    expect(guestThread.map((comment) => comment.id)).toEqual(['top-pub-new', 'top-pub-old'])
    expect(await listCommentThread(db, 'wiki', 'c2', 'u1')).toEqual([])
  })

  it('反应聚合只统计公开目标，隐藏评论/草稿内容不计入；用户已选反应可查询', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏评论', status: 'hidden', createdAt: 1, updatedAt: 1 },
      { id: 'cm-draft', targetType: 'wiki', targetId: 'c2', userId: 'u1', body: '草稿下评论', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityReactions).values([
      { id: 'r1', userId: 'u1', targetType: 'content', targetId: 'c1', kind: 'useful', createdAt: 1 },
      { id: 'r2', userId: 'u2', targetType: 'content', targetId: 'c1', kind: 'useful', createdAt: 1 },
      { id: 'r3', userId: 'u3', targetType: 'content', targetId: 'c1', kind: 'agree', createdAt: 1 },
      { id: 'r4', userId: 'u1', targetType: 'content', targetId: 'c2', kind: 'useful', createdAt: 1 },
      { id: 'r5', userId: 'u1', targetType: 'comment', targetId: 'cm-pub', kind: 'question', createdAt: 1 },
      { id: 'r6', userId: 'u2', targetType: 'comment', targetId: 'cm-hidden', kind: 'useful', createdAt: 1 },
      { id: 'r7', userId: 'u2', targetType: 'comment', targetId: 'cm-draft', kind: 'useful', createdAt: 1 },
    ]).run()

    const contentSummaries = await getReactionSummaries(db, 'content', ['c1', 'c2'])
    expect(contentSummaries.get('c1')).toEqual({ useful: 2, agree: 1, question: 0 })
    expect(contentSummaries.has('c2')).toBe(false)

    const commentSummaries = await getReactionSummaries(db, 'comment', ['cm-pub', 'cm-hidden', 'cm-draft'])
    expect(commentSummaries.get('cm-pub')).toEqual({ useful: 0, agree: 0, question: 1 })
    expect(commentSummaries.has('cm-hidden')).toBe(false)
    expect(commentSummaries.has('cm-draft')).toBe(false)

    const selected = await listUserReactions(db, 'u1', 'content', ['c1', 'c2'])
    expect(selected.get('c1')).toEqual(['useful'])
  })

  it('收藏与关注查询过滤已下架/未发布目标；关注计数只含公开目标', async () => {
    db.insert(schema.communityTopics).values([
      { id: 'tp-pub', userId: 'u1', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 100, updatedAt: 100 },
      { id: 'tp-hidden', userId: 'u1', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 100, updatedAt: 100 },
    ]).run()
    db.insert(schema.communityBookmarks).values([
      { id: 'b1', userId: 'u1', contentId: 'c1', createdAt: 100 },
      { id: 'b2', userId: 'u1', contentId: 'c2', createdAt: 200 },
    ]).run()
    db.insert(schema.communityFollows).values([
      { id: 'f1', userId: 'u1', targetType: 'assistant', targetId: 'a1', createdAt: 100 },
      { id: 'f2', userId: 'u1', targetType: 'assistant', targetId: 'a2', createdAt: 200 },
      { id: 'f3', userId: 'u1', targetType: 'topic', targetId: 'tp-pub', createdAt: 300 },
      { id: 'f4', userId: 'u2', targetType: 'assistant', targetId: 'a1', createdAt: 400 },
      { id: 'f5', userId: 'u1', targetType: 'topic', targetId: 'tp-hidden', createdAt: 500 },
    ]).run()

    expect(await isBookmarked(db, 'u1', 'c1')).toBe(true)
    expect(await isBookmarked(db, 'u1', 'c2')).toBe(false)
    expect((await listBookmarksByUser(db, 'u1')).map((item) => item.contentId)).toEqual(['c1'])

    expect(await isFollowing(db, 'u1', 'assistant', 'a1')).toBe(true)
    expect(await isFollowing(db, 'u1', 'assistant', 'a2')).toBe(false)
    expect(await isFollowing(db, 'u1', 'topic', 'tp-hidden')).toBe(false)
    const follows = await listFollowsByUser(db, 'u1')
    expect(follows.map((item) => `${item.targetType}:${item.targetId}`)).toEqual(['topic:tp-pub', 'assistant:a1'])
    expect(follows[0].href).toBe('/community/tp-pub')
    expect(follows[1].href).toBe('/assistants/helper')
    expect(await countAssistantFollowers(db, 'a1')).toBe(2)
    expect(await countAssistantFollowers(db, 'a2')).toBe(0)
    expect(await countTopicFollowers(db, 'tp-pub')).toBe(1)
    expect(await countTopicFollowers(db, 'tp-hidden')).toBe(0)
  })

  it('话题列表/详情/最新/作者待审查询只暴露允许状态并支持维度与类型筛选', async () => {
    db.insert(schema.communityTopics).values([
      { id: 'tp1', userId: 'u1', kind: 'topic', title: '决策讨论', body: '正文一', dimensionId: 'decision-quality', relatedContentId: 'c1', status: 'published', createdAt: 100, updatedAt: 100 },
      { id: 'tp2', userId: 'u2', kind: 'question', title: '价格提问', body: '正文二', dimensionId: 'price-and-discount-calculation', relatedContentId: 'c2', status: 'published', createdAt: 300, updatedAt: 300 },
      { id: 'tp3', userId: 'u1', kind: 'topic', title: '我的待审', body: '正文三', status: 'in-review', createdAt: 400, updatedAt: 400 },
      { id: 'tp4', userId: 'u1', kind: 'topic', title: '被隐藏', body: '正文四', status: 'hidden', createdAt: 500, updatedAt: 500 },
      { id: 'tp5', userId: 'u1', kind: 'topic', title: '已删除', body: '正文五', status: 'deleted', createdAt: 600, updatedAt: 600 },
    ]).run()

    expect((await listPublishedTopics(db)).map((topic) => topic.id)).toEqual(['tp2', 'tp1'])
    expect((await listPublishedTopics(db, { dimensionId: 'decision-quality' })).map((topic) => topic.id)).toEqual(['tp1'])
    expect((await listPublishedTopics(db, { kind: 'question' })).map((topic) => topic.id)).toEqual(['tp2'])
    expect((await listLatestPublishedTopics(db, 1)).map((topic) => topic.id)).toEqual(['tp2'])

    const detail = await getPublishedTopic(db, 'tp1')
    expect(detail?.author.nickname).toBe('爱丽丝')
    expect(detail?.relatedContent).toMatchObject({ id: 'c1', href: '/wiki/entry', title: '公开词条' })
    // 关联草稿内容不返回标题或链接
    expect((await getPublishedTopic(db, 'tp2'))?.relatedContent).toBeNull()
    expect(await getPublishedTopic(db, 'tp3')).toBeNull()
    expect(await getPublishedTopic(db, 'tp4')).toBeNull()

    expect((await getTopicForAuthor(db, 'tp3', 'u1'))?.status).toBe('in-review')
    expect(await getTopicForAuthor(db, 'tp3', 'u2')).toBeNull()
    expect(await getTopicForAuthor(db, 'tp4', 'u1')).toBeNull()
    expect(await getTopicForAuthor(db, 'tp5', 'u1')).toBeNull()
  })

  it('众测聚合按维度计算票数、一位小数均值与分布，修改/撤销后重算且不触碰官方表', async () => {
    db.insert(schema.assistantScores).values([
      { id: 's1', assistantId: 'a1', dimId: 'decision-quality', score: 91, evidence: '官方证据' },
    ]).run()
    db.insert(schema.communityVotes).values([
      { id: 'v1', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 4, createdAt: 1, updatedAt: 1 },
      { id: 'v2', userId: 'u2', assistantId: 'a1', dimId: 'decision-quality', score: 5, createdAt: 1, updatedAt: 1 },
      { id: 'v3', userId: 'u3', assistantId: 'a1', dimId: 'decision-quality', score: 3, createdAt: 1, updatedAt: 1 },
      { id: 'v4', userId: 'u1', assistantId: 'a1', dimId: 'task-completion', score: 4, createdAt: 1, updatedAt: 1 },
    ]).run()

    let aggregates = await getCommunityVoteAggregates(db, 'a1')
    expect(aggregates['decision-quality']).toEqual({
      dimId: 'decision-quality',
      count: 3,
      mean: 4,
      distribution: [0, 1, 1, 1, 0],
    })
    expect(aggregates['task-completion']).toMatchObject({ count: 1, mean: 4, distribution: [0, 0, 0, 1, 0] })
    expect(aggregates['safety-and-compliance']).toMatchObject({ count: 0, mean: null, distribution: [0, 0, 0, 0, 0] })
    expect(await getUserVotes(db, 'u1', 'a1')).toEqual({ 'decision-quality': 4, 'task-completion': 4 })

    db.update(schema.communityVotes).set({ score: 5, updatedAt: 2 }).where((await import('drizzle-orm')).eq(schema.communityVotes.id, 'v1')).run()
    aggregates = await getCommunityVoteAggregates(db, 'a1')
    expect(aggregates['decision-quality']).toMatchObject({ count: 3, mean: 4.3, distribution: [0, 0, 1, 1, 1] })

    db.delete(schema.communityVotes).where((await import('drizzle-orm')).eq(schema.communityVotes.id, 'v4')).run()
    aggregates = await getCommunityVoteAggregates(db, 'a1')
    expect(aggregates['task-completion']).toMatchObject({ count: 0, mean: null })

    // 草稿助手不暴露投票聚合
    expect((await getCommunityVoteAggregates(db, 'a2'))['decision-quality']).toMatchObject({ count: 0, mean: null })
    expect(db.select().from(schema.assistantScores).all()[0].score).toBe(91)
  })

  it('贡献数只统计 published 评论（含回复）与话题，排除待审/隐藏/删除', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm2', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: 'cm1', body: '公开回复', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm3', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: 1, updatedAt: 1 },
      { id: 'cm4', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏评论', status: 'hidden', createdAt: 1, updatedAt: 1 },
      { id: 'cm5', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '删除评论', status: 'deleted', createdAt: 1, updatedAt: 1 },
      { id: 'cm6', targetType: 'wiki', targetId: 'c2', userId: 'u1', body: '草稿下公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityTopics).values([
      { id: 'tp1', userId: 'u1', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'tp2', userId: 'u1', kind: 'topic', title: '待审话题', body: '正文', status: 'in-review', createdAt: 1, updatedAt: 1 },
    ]).run()

    expect(await getCommunityContributionStats(db, 'u1')).toEqual({ commentCount: 2, topicCount: 1, total: 3 })
    expect(await getCommunityContributionStats(db, 'u2')).toEqual({ commentCount: 0, topicCount: 0, total: 0 })
  })

  it('管理员队列按状态返回评论与话题，并支持单条读取', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: 100, updatedAt: 100 },
      { id: 'cm2', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '公开评论', status: 'published', createdAt: 200, updatedAt: 200 },
      { id: 'cm3', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏评论', status: 'hidden', createdAt: 300, updatedAt: 300 },
    ]).run()
    db.insert(schema.communityTopics).values([
      { id: 'tp1', userId: 'u1', kind: 'topic', title: '待审话题', body: '正文', status: 'in-review', createdAt: 100, updatedAt: 100 },
      { id: 'tp2', userId: 'u2', kind: 'question', title: '公开提问', body: '正文', status: 'published', createdAt: 200, updatedAt: 200 },
      { id: 'tp3', userId: 'u1', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 300, updatedAt: 300 },
    ]).run()

    expect((await listCommunityCommentsByStatus(db, 'in-review', 50)).map((item) => item.id)).toEqual(['cm1'])
    const publishedComments = await listCommunityCommentsByStatus(db, 'published', 50)
    expect(publishedComments[0]).toMatchObject({ id: 'cm2', targetTitle: '公开词条', status: 'published' })
    expect(publishedComments[0].author.nickname).toBe('鲍勃')
    expect((await listCommunityCommentsByStatus(db, 'hidden', 50)).map((item) => item.id)).toEqual(['cm3'])
    expect((await listCommunityTopicsByStatus(db, 'published', 50)).map((item) => item.id)).toEqual(['tp2'])
    expect((await listCommunityTopicsByStatus(db, 'hidden', 50)).map((item) => item.id)).toEqual(['tp3'])
    expect((await getCommunityTopicById(db, 'tp1'))?.status).toBe('in-review')
    expect(await getCommunityTopicById(db, 'missing')).toBeNull()
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-queries.test.ts`
Expected: FAIL（`Cannot find module '@/lib/community-queries'`）。

- [x] **Step 3: 最小实现查询层**

```ts
// lib/community-queries.ts
import { and, asc, desc, eq, inArray, or } from 'drizzle-orm'
import type { AppDb } from './db/client'
import {
  communityComments,
  communityReactions,
  communityBookmarks,
  communityFollows,
  communityTopics,
  communityVotes,
  communityUsers,
  contentItems,
  type CommunityCommentRow,
  type CommunityContentStatus,
  type CommunityFollowTargetType,
  type CommunityReactionKind,
  type CommunityReactionTargetType,
  type CommunityTopicKind,
  type CommunityTopicRow,
  type ContentType,
} from './db/schema'
import { EVALUATION_DIMENSIONS } from './evaluation-dimensions'
import { publishedOnly } from './queries'

export interface CommunityAuthorView {
  id: string
  username: string
  nickname: string
  avatarSeed: string
}

export type CommunityReactionSummary = Record<CommunityReactionKind, number>

export function emptyReactionSummary(): CommunityReactionSummary {
  return { useful: 0, agree: 0, question: 0 }
}

export interface CommunityCommentView {
  id: string
  targetType: ContentType
  targetId: string
  parentId: string | null
  body: string
  status: CommunityContentStatus
  pending: boolean
  editedAt: number | null
  createdAt: number
  updatedAt: number
  author: CommunityAuthorView
  reactions: CommunityReactionSummary
  viewerReactions: CommunityReactionKind[]
  replies: CommunityCommentView[]
}

export interface CommunityBookmarkView {
  contentId: string
  type: ContentType
  slug: string
  title: string
  summary: string | null
  bookmarkedAt: number
}

export interface CommunityFollowView {
  targetType: CommunityFollowTargetType
  targetId: string
  title: string
  href: string
  followedAt: number
}

export interface CommunityRelatedContentView {
  id: string
  type: ContentType
  slug: string
  title: string
  href: string
}

export interface CommunityTopicView {
  id: string
  kind: CommunityTopicKind
  title: string
  body: string
  dimensionId: string | null
  relatedContentId: string | null
  status: CommunityContentStatus
  createdAt: number
  updatedAt: number
  author: CommunityAuthorView
  relatedContent: CommunityRelatedContentView | null
}

export interface CommunityVoteAggregate {
  dimId: string
  count: number
  mean: number | null
  distribution: [number, number, number, number, number]
}

export interface CommunityContributionStats {
  commentCount: number
  topicCount: number
  total: number
}

export interface CommunityModerationCommentView {
  id: string
  targetType: ContentType
  targetId: string
  targetTitle: string | null
  parentId: string | null
  body: string
  status: CommunityContentStatus
  createdAt: number
  updatedAt: number
  editedAt: number | null
  author: CommunityAuthorView
}

export interface CommunityModerationTopicView {
  id: string
  kind: CommunityTopicKind
  title: string
  body: string
  dimensionId: string | null
  relatedContentId: string | null
  status: CommunityContentStatus
  createdAt: number
  updatedAt: number
  author: CommunityAuthorView
}

interface TopicRow {
  id: string
  kind: CommunityTopicKind
  title: string
  body: string
  dimensionId: string | null
  relatedContentId: string | null
  status: CommunityContentStatus
  createdAt: number
  updatedAt: number
  authorId: string
  authorUsername: string
  authorNickname: string
  authorAvatarSeed: string
  relatedId: string | null
  relatedType: ContentType | null
  relatedSlug: string | null
  relatedTitle: string | null
}

function toAuthor(row: {
  authorId: string
  authorUsername: string
  authorNickname: string
  authorAvatarSeed: string
}): CommunityAuthorView {
  return {
    id: row.authorId,
    username: row.authorUsername,
    nickname: row.authorNickname,
    avatarSeed: row.authorAvatarSeed,
  }
}

function toTopicView(row: TopicRow): CommunityTopicView {
  const relatedContent = row.relatedId !== null && row.relatedType !== null
    && row.relatedSlug !== null && row.relatedTitle !== null
    ? {
        id: row.relatedId,
        type: row.relatedType,
        slug: row.relatedSlug,
        title: row.relatedTitle,
        href: `/wiki/${row.relatedSlug}`,
      }
    : null
  if (relatedContent && row.relatedType === 'assistant_profile') {
    relatedContent.href = `/assistants/${row.relatedSlug}`
  } else if (relatedContent && row.relatedType === 'review_article') {
    relatedContent.href = `/reviews/${row.relatedSlug}`
  }
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    dimensionId: row.dimensionId,
    relatedContentId: row.relatedContentId,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: toAuthor(row),
    relatedContent,
  }
}

const TOPIC_SELECT = {
  id: communityTopics.id,
  kind: communityTopics.kind,
  title: communityTopics.title,
  body: communityTopics.body,
  dimensionId: communityTopics.dimensionId,
  relatedContentId: communityTopics.relatedContentId,
  status: communityTopics.status,
  createdAt: communityTopics.createdAt,
  updatedAt: communityTopics.updatedAt,
  authorId: communityUsers.id,
  authorUsername: communityUsers.username,
  authorNickname: communityUsers.nickname,
  authorAvatarSeed: communityUsers.avatarSeed,
  relatedId: contentItems.id,
  relatedType: contentItems.type,
  relatedSlug: contentItems.slug,
  relatedTitle: contentItems.title,
}

function topicBaseQuery(db: AppDb) {
  return db
    .select(TOPIC_SELECT)
    .from(communityTopics)
    .innerJoin(communityUsers, eq(communityTopics.userId, communityUsers.id))
    .leftJoin(contentItems, and(eq(communityTopics.relatedContentId, contentItems.id), publishedOnly()))
}

export async function listPublishedTopics(
  db: AppDb,
  filters: { dimensionId?: string; kind?: CommunityTopicKind } = {},
): Promise<CommunityTopicView[]> {
  const conditions = [eq(communityTopics.status, 'published')]
  if (filters.dimensionId) {
    conditions.push(eq(communityTopics.dimensionId, filters.dimensionId))
  }
  if (filters.kind) {
    conditions.push(eq(communityTopics.kind, filters.kind))
  }
  const rows = await topicBaseQuery(db)
    .where(and(...conditions))
    .orderBy(desc(communityTopics.createdAt), desc(communityTopics.id))
    .all()
  return rows.map(toTopicView)
}

export async function listLatestPublishedTopics(db: AppDb, limit: number): Promise<CommunityTopicView[]> {
  const safeLimit = Math.max(0, Math.min(50, Math.floor(limit)))
  if (safeLimit === 0) {
    return []
  }
  const rows = await topicBaseQuery(db)
    .where(eq(communityTopics.status, 'published'))
    .orderBy(desc(communityTopics.createdAt), desc(communityTopics.id))
    .limit(safeLimit)
    .all()
  return rows.map(toTopicView)
}

export async function getPublishedTopic(db: AppDb, id: string): Promise<CommunityTopicView | null> {
  const rows = await topicBaseQuery(db)
    .where(and(eq(communityTopics.id, id), eq(communityTopics.status, 'published')))
    .limit(1)
    .all()
  return rows[0] ? toTopicView(rows[0]) : null
}

export async function getTopicForAuthor(
  db: AppDb,
  id: string,
  userId: string,
): Promise<CommunityTopicView | null> {
  const rows = await topicBaseQuery(db)
    .where(and(
      eq(communityTopics.id, id),
      eq(communityTopics.userId, userId),
      inArray(communityTopics.status, ['in-review', 'published']),
    ))
    .limit(1)
    .all()
  return rows[0] ? toTopicView(rows[0]) : null
}

export async function countTopicFollowers(db: AppDb, topicId: string): Promise<number> {
  const rows = await db
    .select({ id: communityFollows.id })
    .from(communityFollows)
    .innerJoin(communityTopics, eq(communityFollows.targetId, communityTopics.id))
    .where(and(
      eq(communityFollows.targetType, 'topic'),
      eq(communityFollows.targetId, topicId),
      eq(communityTopics.status, 'published'),
    ))
    .all()
  return rows.length
}

export async function getCommunityTopicById(db: AppDb, id: string): Promise<CommunityTopicRow | null> {
  const rows = await db.select().from(communityTopics).where(eq(communityTopics.id, id)).limit(1).all()
  return rows[0] ?? null
}

export async function getCommunityCommentById(db: AppDb, id: string): Promise<CommunityCommentRow | null> {
  const rows = await db.select().from(communityComments).where(eq(communityComments.id, id)).limit(1).all()
  return rows[0] ?? null
}

export async function getReactionSummaries(
  db: AppDb,
  targetType: CommunityReactionTargetType,
  targetIds: string[],
): Promise<Map<string, CommunityReactionSummary>> {
  const result = new Map<string, CommunityReactionSummary>()
  const uniqueIds = [...new Set(targetIds)]
  if (uniqueIds.length === 0) {
    return result
  }

  let publicIds: string[] = []
  if (targetType === 'content') {
    const rows = await db
      .select({ id: contentItems.id })
      .from(contentItems)
      .where(and(inArray(contentItems.id, uniqueIds), publishedOnly()))
      .all()
    publicIds = rows.map((row) => row.id)
  } else {
    const rows = await db
      .select({ id: communityComments.id })
      .from(communityComments)
      .innerJoin(contentItems, eq(communityComments.targetId, contentItems.id))
      .where(and(
        inArray(communityComments.id, uniqueIds),
        eq(communityComments.status, 'published'),
        publishedOnly(),
      ))
      .all()
    publicIds = rows.map((row) => row.id)
  }

  if (publicIds.length === 0) {
    return result
  }
  for (const id of publicIds) {
    result.set(id, emptyReactionSummary())
  }
  const rows = await db
    .select({ targetId: communityReactions.targetId, kind: communityReactions.kind })
    .from(communityReactions)
    .where(and(
      eq(communityReactions.targetType, targetType),
      inArray(communityReactions.targetId, publicIds),
    ))
    .all()
  for (const row of rows) {
    const summary = result.get(row.targetId)
    if (summary && row.kind in summary) {
      summary[row.kind] += 1
    }
  }
  return result
}

export async function listUserReactions(
  db: AppDb,
  userId: string,
  targetType: CommunityReactionTargetType,
  targetIds: string[],
): Promise<Map<string, CommunityReactionKind[]>> {
  const result = new Map<string, CommunityReactionKind[]>()
  const uniqueIds = [...new Set(targetIds)]
  if (uniqueIds.length === 0) {
    return result
  }
  const rows = await db
    .select({ targetId: communityReactions.targetId, kind: communityReactions.kind })
    .from(communityReactions)
    .where(and(
      eq(communityReactions.userId, userId),
      eq(communityReactions.targetType, targetType),
      inArray(communityReactions.targetId, uniqueIds),
    ))
    .all()
  for (const row of rows) {
    const current = result.get(row.targetId) ?? []
    current.push(row.kind)
    result.set(row.targetId, current)
  }
  return result
}

export async function isBookmarked(db: AppDb, userId: string, contentId: string): Promise<boolean> {
  const rows = await db
    .select({ id: communityBookmarks.id })
    .from(communityBookmarks)
    .innerJoin(contentItems, eq(communityBookmarks.contentId, contentItems.id))
    .where(and(
      eq(communityBookmarks.userId, userId),
      eq(communityBookmarks.contentId, contentId),
      publishedOnly(),
    ))
    .limit(1)
    .all()
  return rows.length > 0
}

export async function listBookmarksByUser(db: AppDb, userId: string): Promise<CommunityBookmarkView[]> {
  const rows = await db
    .select({
      contentId: contentItems.id,
      type: contentItems.type,
      slug: contentItems.slug,
      title: contentItems.title,
      summary: contentItems.summary,
      bookmarkedAt: communityBookmarks.createdAt,
    })
    .from(communityBookmarks)
    .innerJoin(contentItems, eq(communityBookmarks.contentId, contentItems.id))
    .where(and(eq(communityBookmarks.userId, userId), publishedOnly()))
    .orderBy(desc(communityBookmarks.createdAt))
    .all()
  return rows
}

export async function isFollowing(
  db: AppDb,
  userId: string,
  targetType: CommunityFollowTargetType,
  targetId: string,
): Promise<boolean> {
  if (targetType === 'assistant') {
    const rows = await db
      .select({ id: communityFollows.id })
      .from(communityFollows)
      .innerJoin(contentItems, eq(communityFollows.targetId, contentItems.id))
      .where(and(
        eq(communityFollows.userId, userId),
        eq(communityFollows.targetType, 'assistant'),
        eq(communityFollows.targetId, targetId),
        eq(contentItems.type, 'assistant_profile'),
        publishedOnly(),
      ))
      .limit(1)
      .all()
    return rows.length > 0
  }
  const rows = await db
    .select({ id: communityFollows.id })
    .from(communityFollows)
    .innerJoin(communityTopics, eq(communityFollows.targetId, communityTopics.id))
    .where(and(
      eq(communityFollows.userId, userId),
      eq(communityFollows.targetType, 'topic'),
      eq(communityFollows.targetId, targetId),
      eq(communityTopics.status, 'published'),
    ))
    .limit(1)
    .all()
  return rows.length > 0
}

export async function listFollowsByUser(db: AppDb, userId: string): Promise<CommunityFollowView[]> {
  const assistantRows = await db
    .select({
      targetId: contentItems.id,
      title: contentItems.title,
      slug: contentItems.slug,
      followedAt: communityFollows.createdAt,
    })
    .from(communityFollows)
    .innerJoin(contentItems, eq(communityFollows.targetId, contentItems.id))
    .where(and(
      eq(communityFollows.userId, userId),
      eq(communityFollows.targetType, 'assistant'),
      eq(contentItems.type, 'assistant_profile'),
      publishedOnly(),
    ))
    .all()
  const topicRows = await db
    .select({
      targetId: communityTopics.id,
      title: communityTopics.title,
      followedAt: communityFollows.createdAt,
    })
    .from(communityFollows)
    .innerJoin(communityTopics, eq(communityFollows.targetId, communityTopics.id))
    .where(and(
      eq(communityFollows.userId, userId),
      eq(communityFollows.targetType, 'topic'),
      eq(communityTopics.status, 'published'),
    ))
    .all()
  const follows: CommunityFollowView[] = [
    ...assistantRows.map((row) => ({
      targetType: 'assistant' as const,
      targetId: row.targetId,
      title: row.title,
      href: `/assistants/${row.slug}`,
      followedAt: row.followedAt,
    })),
    ...topicRows.map((row) => ({
      targetType: 'topic' as const,
      targetId: row.targetId,
      title: row.title,
      href: `/community/${row.targetId}`,
      followedAt: row.followedAt,
    })),
  ]
  return follows.sort((a, b) => b.followedAt - a.followedAt)
}

export async function countAssistantFollowers(db: AppDb, assistantId: string): Promise<number> {
  const rows = await db
    .select({ id: communityFollows.id })
    .from(communityFollows)
    .innerJoin(contentItems, eq(communityFollows.targetId, contentItems.id))
    .where(and(
      eq(communityFollows.targetType, 'assistant'),
      eq(communityFollows.targetId, assistantId),
      eq(contentItems.type, 'assistant_profile'),
      publishedOnly(),
    ))
    .all()
  return rows.length
}

export async function getCommunityVoteAggregates(
  db: AppDb,
  assistantId: string,
): Promise<Record<string, CommunityVoteAggregate>> {
  const aggregates: Record<string, CommunityVoteAggregate> = {}
  for (const dimension of EVALUATION_DIMENSIONS) {
    aggregates[dimension.id] = {
      dimId: dimension.id,
      count: 0,
      mean: null,
      distribution: [0, 0, 0, 0, 0],
    }
  }
  const assistant = await db
    .select({ id: contentItems.id })
    .from(contentItems)
    .where(and(
      eq(contentItems.id, assistantId),
      eq(contentItems.type, 'assistant_profile'),
      publishedOnly(),
    ))
    .limit(1)
    .all()
  if (assistant.length === 0) {
    return aggregates
  }
  const rows = await db
    .select({ dimId: communityVotes.dimId, score: communityVotes.score })
    .from(communityVotes)
    .where(eq(communityVotes.assistantId, assistantId))
    .all()
  const sums: Record<string, number> = {}
  for (const row of rows) {
    const aggregate = aggregates[row.dimId]
    if (!aggregate || row.score < 1 || row.score > 5) {
      continue
    }
    aggregate.count += 1
    aggregate.distribution[row.score - 1] += 1
    sums[row.dimId] = (sums[row.dimId] ?? 0) + row.score
  }
  for (const dimension of EVALUATION_DIMENSIONS) {
    const aggregate = aggregates[dimension.id]
    if (aggregate.count > 0) {
      aggregate.mean = Math.round(((sums[dimension.id] ?? 0) / aggregate.count) * 10) / 10
    }
  }
  return aggregates
}

export async function getUserVotes(
  db: AppDb,
  userId: string,
  assistantId: string,
): Promise<Record<string, number>> {
  const rows = await db
    .select({ dimId: communityVotes.dimId, score: communityVotes.score })
    .from(communityVotes)
    .where(and(eq(communityVotes.userId, userId), eq(communityVotes.assistantId, assistantId)))
    .all()
  const votes: Record<string, number> = {}
  for (const row of rows) {
    votes[row.dimId] = row.score
  }
  return votes
}

export async function getCommunityContributionStats(
  db: AppDb,
  userId: string,
): Promise<CommunityContributionStats> {
  const commentRows = await db
    .select({ id: communityComments.id })
    .from(communityComments)
    .innerJoin(contentItems, eq(communityComments.targetId, contentItems.id))
    .where(and(
      eq(communityComments.userId, userId),
      eq(communityComments.status, 'published'),
      publishedOnly(),
    ))
    .all()
  const topicRows = await db
    .select({ id: communityTopics.id })
    .from(communityTopics)
    .where(and(eq(communityTopics.userId, userId), eq(communityTopics.status, 'published')))
    .all()
  return {
    commentCount: commentRows.length,
    topicCount: topicRows.length,
    total: commentRows.length + topicRows.length,
  }
}

export async function listCommunityCommentsByStatus(
  db: AppDb,
  status: Exclude<CommunityContentStatus, 'deleted'>,
  limit = 50,
): Promise<CommunityModerationCommentView[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
  const rows = await db
    .select({
      id: communityComments.id,
      targetType: communityComments.targetType,
      targetId: communityComments.targetId,
      targetTitle: contentItems.title,
      parentId: communityComments.parentId,
      body: communityComments.body,
      status: communityComments.status,
      createdAt: communityComments.createdAt,
      updatedAt: communityComments.updatedAt,
      editedAt: communityComments.editedAt,
      authorId: communityUsers.id,
      authorUsername: communityUsers.username,
      authorNickname: communityUsers.nickname,
      authorAvatarSeed: communityUsers.avatarSeed,
    })
    .from(communityComments)
    .innerJoin(communityUsers, eq(communityComments.userId, communityUsers.id))
    .leftJoin(contentItems, and(
      eq(communityComments.targetId, contentItems.id),
      eq(communityComments.targetType, contentItems.type),
    ))
    .where(eq(communityComments.status, status))
    .orderBy(desc(communityComments.createdAt), desc(communityComments.id))
    .limit(safeLimit)
    .all()
  return rows.map((row) => ({
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    targetTitle: row.targetTitle,
    parentId: row.parentId,
    body: row.body,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    editedAt: row.editedAt,
    author: toAuthor(row),
  }))
}

export async function listCommunityTopicsByStatus(
  db: AppDb,
  status: Exclude<CommunityContentStatus, 'deleted'>,
  limit = 50,
): Promise<CommunityModerationTopicView[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
  const rows = await db
    .select({
      id: communityTopics.id,
      kind: communityTopics.kind,
      title: communityTopics.title,
      body: communityTopics.body,
      dimensionId: communityTopics.dimensionId,
      relatedContentId: communityTopics.relatedContentId,
      status: communityTopics.status,
      createdAt: communityTopics.createdAt,
      updatedAt: communityTopics.updatedAt,
      authorId: communityUsers.id,
      authorUsername: communityUsers.username,
      authorNickname: communityUsers.nickname,
      authorAvatarSeed: communityUsers.avatarSeed,
    })
    .from(communityTopics)
    .innerJoin(communityUsers, eq(communityTopics.userId, communityUsers.id))
    .where(eq(communityTopics.status, status))
    .orderBy(desc(communityTopics.createdAt), desc(communityTopics.id))
    .limit(safeLimit)
    .all()
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    dimensionId: row.dimensionId,
    relatedContentId: row.relatedContentId,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: toAuthor(row),
  }))
}
```

在 `lib/community-queries.ts` 的 `listUserReactions` 后追加评论线程组装：

```ts
export async function listCommentThread(
  db: AppDb,
  targetType: ContentType,
  targetId: string,
  viewerId: string | null,
): Promise<CommunityCommentView[]> {
  const contentRows = await db
    .select({ id: contentItems.id })
    .from(contentItems)
    .where(and(
      eq(contentItems.id, targetId),
      eq(contentItems.type, targetType),
      publishedOnly(),
    ))
    .limit(1)
    .all()
  if (contentRows.length === 0) {
    return []
  }

  const visibility = viewerId
    ? or(
        eq(communityComments.status, 'published'),
        and(eq(communityComments.status, 'in-review'), eq(communityComments.userId, viewerId)),
      )
    : eq(communityComments.status, 'published')
  const rows = await db
    .select({
      id: communityComments.id,
      targetType: communityComments.targetType,
      targetId: communityComments.targetId,
      parentId: communityComments.parentId,
      body: communityComments.body,
      status: communityComments.status,
      editedAt: communityComments.editedAt,
      createdAt: communityComments.createdAt,
      updatedAt: communityComments.updatedAt,
      authorId: communityUsers.id,
      authorUsername: communityUsers.username,
      authorNickname: communityUsers.nickname,
      authorAvatarSeed: communityUsers.avatarSeed,
    })
    .from(communityComments)
    .innerJoin(communityUsers, eq(communityComments.userId, communityUsers.id))
    .where(and(
      eq(communityComments.targetType, targetType),
      eq(communityComments.targetId, targetId),
      visibility,
    ))
    .orderBy(asc(communityComments.createdAt), asc(communityComments.id))
    .all()

  const publishedIds = rows.filter((row) => row.status === 'published').map((row) => row.id)
  const reactionMap = await getReactionSummaries(db, 'comment', publishedIds)
  const viewerMap = viewerId
    ? await listUserReactions(db, viewerId, 'comment', publishedIds)
    : new Map<string, CommunityReactionKind[]>()

  const toView = (row: (typeof rows)[number]): CommunityCommentView => ({
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    parentId: row.parentId,
    body: row.body,
    status: row.status,
    pending: row.status === 'in-review',
    editedAt: row.editedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: toAuthor(row),
    reactions: reactionMap.get(row.id) ?? { useful: 0, agree: 0, question: 0 },
    viewerReactions: viewerMap.get(row.id) ?? [],
    replies: [],
  })

  const topLevel = rows
    .filter((row) => row.parentId === null)
    .sort((a, b) => (b.createdAt - a.createdAt) || b.id.localeCompare(a.id))
    .map(toView)
  const topMap = new Map(topLevel.map((comment) => [comment.id, comment]))
  for (const row of rows) {
    if (row.parentId === null) {
      continue
    }
    const parent = topMap.get(row.parentId)
    if (parent) {
      parent.replies.push(toView(row))
    }
  }
  return topLevel
}
```

- [x] **Step 4: 运行查询层测试确认通过**

Run: `npm test -- tests/lib/community-queries.test.ts`
Expected: PASS（7 项测试全部通过）。

- [x] **Step 5: 相关回归**

Run: `npm test -- tests/lib/community-targets.test.ts tests/lib/draft-isolation.test.ts tests/lib/queries.test.ts && npm run typecheck`
Expected: PASS（目标校验/草稿隔离/既有官方查询不受影响；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-queries.ts tests/lib/community-queries.test.ts
git commit -m "feat(community): 实现社区查询层与公开/待审/隐藏过滤门禁"
```

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 4: 评论与楼中回复 Server Actions（task 2.1 写操作）
- [x] Task 4: 评论与楼中回复 Server Actions（task 2.1 写操作）

**Files:**
- Create: `app/(community)/interaction-state.ts`
- Create: `app/(community)/interaction-actions.ts`
- Test: `tests/app/interaction-comment-actions.test.ts`

**Interfaces:**
- Consumes: Task 2 `parseCommentInput` / `parseEditCommentInput` / `parseCommentIdInput` / `consumeCommunityRateLimit` / `checkCommunityContent` / `canAuthorDeleteCommunityContent` / `requirePublishedContent`；Task 3 `listCommentThread`（测试验证待审可见性）；既有 `getCurrentUser`、`contentItemHref`、`communityComments`。
- Produces:
  - `app/(community)/interaction-state.ts`: `InteractionFormState`、`InteractionToggleResult`、`INITIAL_INTERACTION_STATE`、`LOGIN_REQUIRED_ERROR`、`TARGET_UNAVAILABLE_ERROR`、`RATE_LIMITED_ERROR`、`MODERATION_REJECTED_ERROR`、`INTERACTION_GENERIC_ERROR`。
  - `app/(community)/interaction-actions.ts`：`createCommentAction(prev, formData)`、`editCommentAction(prev, formData)`、`deleteCommentAction(input)`。Task 5/7/9 会在同一 action 文件追加切换/话题/投票函数。

- [x] **Step 1: 写失败的评论 Actions 测试**

```ts
// tests/app/interaction-comment-actions.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import { listCommentThread } from '@/lib/community-queries'
import { resetCommunityRateLimitsForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))

import {
  INITIAL_INTERACTION_STATE,
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import { createCommentAction, deleteCommentAction, editCommentAction } from '@/app/(community)/interaction-actions'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
  ]).run()
}

function login(userId: string) {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
}

describe('评论与楼中回复 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录创建/编辑/删除均返回请先登录且不写库', async () => {
    db.insert(schema.communityComments).values({
      id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '原评论', status: 'published', createdAt: 1, updatedAt: 1,
    }).run()
    const created = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: '匿名评论' }))
    expect(created).toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    const edited = await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '匿名编辑' }))
    expect(edited).toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    const deleted = await deleteCommentAction({ commentId: 'cm1' })
    expect(deleted).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(1)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('已登录用户在已发布内容发评论默认 in-review，本人可见待审标记，草稿目标被拒绝', async () => {
    login('u1')
    const result = await createCommentAction(INITIAL_INTERACTION_STATE, form({
      targetType: 'wiki', targetId: 'c1', parentId: '', body: '  第一条评论  ',
    }))
    expect(result.status).toBe('success')
    const rows = db.select().from(schema.communityComments).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '第一条评论', status: 'in-review', parentId: null })
    const thread = await listCommentThread(db, 'wiki', 'c1', 'u1')
    expect(thread[0].pending).toBe(true)
    expect(state.revalidatePath).toHaveBeenCalledWith('/wiki/entry')
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')

    const draft = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c2', body: '草稿评论' }))
    expect(draft).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(1)
  })

  it('回复仅允许指向同目标顶层公开评论，回复的回复与跨目标均被拒绝', async () => {
    db.insert(schema.communityComments).values([
      { id: 'top', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '顶层', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'reply', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: 'top', body: '回复', status: 'published', createdAt: 2, updatedAt: 2 },
      { id: 'top-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '隐藏顶层', status: 'hidden', createdAt: 3, updatedAt: 3 },
    ]).run()
    login('u1')
    const ok = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', parentId: 'top', body: '楼中回复' }))
    expect(ok.status).toBe('success')
    expect(db.select().from(schema.communityComments).all().find((row) => row.body === '楼中回复')?.parentId).toBe('top')

    const nested = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', parentId: 'reply', body: '回复回复' }))
    expect(nested).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    const hidden = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', parentId: 'top-hidden', body: '回复隐藏' }))
    expect(hidden).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    const cross = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'review_article', targetId: 'c1', parentId: 'top', body: '跨目标' }))
    expect(cross).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
  })

  it('输入校验失败不消耗评论配额，3 次成功后第 4 次返回操作过于频繁', async () => {
    login('u1')
    for (let i = 0; i < 4; i++) {
      const invalid = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: '   ' }))
      expect(invalid.status).toBe('error')
      expect(invalid.fieldErrors?.body).toBeDefined()
    }
    for (let i = 0; i < 3; i++) {
      const ok = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: `合规评论 ${i}` }))
      expect(ok.status).toBe('success')
    }
    const limited = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: '第四条' }))
    expect(limited).toMatchObject({ status: 'error', message: RATE_LIMITED_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(3)
  })

  it('本人编辑已公开评论后回到 in-review 并记录 editedAt，他人编辑被拒绝', async () => {
    db.insert(schema.communityComments).values({
      id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '旧内容', status: 'published', editedAt: null, createdAt: 1, updatedAt: 1,
    }).run()
    login('u1')
    const edited = await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '  新内容  ' }))
    expect(edited.status).toBe('success')
    const row = db.select().from(schema.communityComments).where(eq(schema.communityComments.id, 'cm1')).all()[0]
    expect(row).toMatchObject({ body: '新内容', status: 'in-review' })
    expect(typeof row.editedAt).toBe('number')
    expect(state.revalidatePath).toHaveBeenCalledWith('/wiki/entry')
    expect(state.revalidatePath).toHaveBeenCalledWith('/members/alice_01')

    state.cookies.clear()
    login('u2')
    const foreign = await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '他人修改' }))
    expect(foreign.status).toBe('error')
    expect(db.select().from(schema.communityComments).where(eq(schema.communityComments.id, 'cm1')).all()[0].body).toBe('新内容')
  })

  it('本人删除评论置 deleted；hidden 不可删除；他人不可删除', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '公开', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏', status: 'hidden', createdAt: 2, updatedAt: 2 },
      { id: 'cm-other', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '他人', status: 'published', createdAt: 3, updatedAt: 3 },
      { id: 'cm-pending', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审', status: 'in-review', createdAt: 4, updatedAt: 4 },
    ]).run()
    login('u1')
    expect(await deleteCommentAction({ commentId: 'cm-pub' })).toEqual({ ok: true })
    expect(await deleteCommentAction({ commentId: 'cm-pending' })).toEqual({ ok: true })
    const hidden = await deleteCommentAction({ commentId: 'cm-hidden' })
    expect(hidden.ok).toBe(false)
    const other = await deleteCommentAction({ commentId: 'cm-other' })
    expect(other.ok).toBe(false)
    const statuses = Object.fromEntries(db.select().from(schema.communityComments).all().map((row) => [row.id, row.status]))
    expect(statuses).toEqual({ 'cm-pub': 'deleted', 'cm-hidden': 'hidden', 'cm-other': 'published', 'cm-pending': 'deleted' })
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/interaction-comment-actions.test.ts`
Expected: FAIL（`Cannot find module '@/app/(community)/interaction-actions'` / `interaction-state`）。

- [x] **Step 3: 最小实现互动状态与评论 Actions**

```ts
// app/(community)/interaction-state.ts
import type { CommunityFieldErrors } from '@/lib/community-validation'

export const LOGIN_REQUIRED_ERROR = '请先登录'
export const TARGET_UNAVAILABLE_ERROR = '内容不存在或不可互动'
export const RATE_LIMITED_ERROR = '操作过于频繁，请稍后再试'
export const MODERATION_REJECTED_ERROR = '内容暂不适宜发布，请修改后重试'
export const INTERACTION_GENERIC_ERROR = '操作失败，请稍后再试'

export interface InteractionFormState {
  status: 'idle' | 'error' | 'success'
  message?: string
  fieldErrors?: CommunityFieldErrors
  values?: {
    body?: string
    title?: string
    kind?: string
    dimensionId?: string
    relatedContentId?: string
    targetType?: string
    targetId?: string
    parentId?: string
  }
}

export interface InteractionToggleResult {
  ok: boolean
  message?: string
  count?: number
  active?: boolean
}

export const INITIAL_INTERACTION_STATE: InteractionFormState = { status: 'idle' }
```

```ts
// app/(community)/interaction-actions.ts
'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { communityComments } from '@/lib/db/schema'
import { getCurrentUser } from '@/lib/community-auth'
import { checkCommunityContent } from '@/lib/community-moderation'
import { canAuthorDeleteCommunityContent } from '@/lib/community-status'
import { requirePublishedContent } from '@/lib/community-targets'
import {
  consumeCommunityRateLimit,
  parseCommentIdInput,
  parseCommentInput,
  parseEditCommentInput,
} from '@/lib/community-validation'
import { contentItemHref } from '@/lib/content-href'
import {
  INTERACTION_GENERIC_ERROR,
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
  type InteractionFormState,
  type InteractionToggleResult,
} from './interaction-state'

export async function createCommentAction(
  _prev: InteractionFormState,
  formData: FormData,
): Promise<InteractionFormState> {
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: LOGIN_REQUIRED_ERROR }
  }
  const raw = {
    targetType: String(formData.get('targetType') ?? ''),
    targetId: String(formData.get('targetId') ?? ''),
    parentId: String(formData.get('parentId') ?? ''),
    body: String(formData.get('body') ?? ''),
  }
  const values = { ...raw }
  const parsed = parseCommentInput(raw)
  if (!parsed.success) {
    return { status: 'error', message: '请检查填写内容', fieldErrors: parsed.fieldErrors, values }
  }
  const db = getDb()
  const content = await requirePublishedContent(db, parsed.data.targetId, parsed.data.targetType)
  if (!content) {
    return { status: 'error', message: TARGET_UNAVAILABLE_ERROR, values }
  }
  if (parsed.data.parentId) {
    const parentRows = await db
      .select({ id: communityComments.id })
      .from(communityComments)
      .where(and(
        eq(communityComments.id, parsed.data.parentId),
        eq(communityComments.targetType, parsed.data.targetType),
        eq(communityComments.targetId, parsed.data.targetId),
        eq(communityComments.status, 'published'),
        isNull(communityComments.parentId),
      ))
      .limit(1)
      .all()
    if (parentRows.length === 0) {
      return { status: 'error', message: TARGET_UNAVAILABLE_ERROR, values }
    }
  }
  const moderation = checkCommunityContent({ kind: 'comment', body: parsed.data.body })
  if (!moderation.ok) {
    return { status: 'error', message: moderation.reason, values }
  }
  if (!consumeCommunityRateLimit('comment', user.id)) {
    return { status: 'error', message: RATE_LIMITED_ERROR, values }
  }
  const now = Date.now()
  try {
    db.insert(communityComments).values({
      id: randomUUID(),
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      userId: user.id,
      parentId: parsed.data.parentId,
      body: parsed.data.body,
      status: 'in-review',
      editedAt: null,
      createdAt: now,
      updatedAt: now,
    }).run()
  } catch (error) {
    console.error('创建评论失败', error)
    return { status: 'error', message: INTERACTION_GENERIC_ERROR, values }
  }
  revalidatePath(contentItemHref(content))
  revalidatePath('/admin')
  return { status: 'success', message: '评论已提交，审核通过后公开' }
}

export async function editCommentAction(
  _prev: InteractionFormState,
  formData: FormData,
): Promise<InteractionFormState> {
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: LOGIN_REQUIRED_ERROR }
  }
  const raw = {
    commentId: String(formData.get('commentId') ?? ''),
    body: String(formData.get('body') ?? ''),
  }
  const values = { body: raw.body }
  const parsed = parseEditCommentInput(raw)
  if (!parsed.success) {
    return { status: 'error', message: '请检查填写内容', fieldErrors: parsed.fieldErrors, values }
  }
  const db = getDb()
  const rows = await db
    .select()
    .from(communityComments)
    .where(and(eq(communityComments.id, parsed.data.commentId), eq(communityComments.userId, user.id)))
    .limit(1)
    .all()
  const comment = rows[0]
  if (!comment || !canAuthorDeleteCommunityContent(comment.status)) {
    return { status: 'error', message: TARGET_UNAVAILABLE_ERROR, values }
  }
  const content = await requirePublishedContent(db, comment.targetId, comment.targetType)
  if (!content) {
    return { status: 'error', message: TARGET_UNAVAILABLE_ERROR, values }
  }
  const moderation = checkCommunityContent({ kind: 'comment', body: parsed.data.body })
  if (!moderation.ok) {
    return { status: 'error', message: moderation.reason, values }
  }
  if (!consumeCommunityRateLimit('comment', user.id)) {
    return { status: 'error', message: RATE_LIMITED_ERROR, values }
  }
  const now = Date.now()
  try {
    db.update(communityComments)
      .set({ body: parsed.data.body, status: 'in-review', editedAt: now, updatedAt: now })
      .where(and(eq(communityComments.id, comment.id), eq(communityComments.userId, user.id)))
      .run()
  } catch (error) {
    console.error('编辑评论失败', error)
    return { status: 'error', message: INTERACTION_GENERIC_ERROR, values }
  }
  revalidatePath(contentItemHref(content))
  revalidatePath('/admin')
  revalidatePath(`/members/${user.username}`)
  return { status: 'success', message: '评论已更新，重新审核通过后公开' }
}

export async function deleteCommentAction(input: {
  commentId?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseCommentIdInput(input)
  if (!parsed.success) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  const db = getDb()
  const rows = await db
    .select()
    .from(communityComments)
    .where(and(eq(communityComments.id, parsed.data.commentId), eq(communityComments.userId, user.id)))
    .limit(1)
    .all()
  const comment = rows[0]
  if (!comment || !canAuthorDeleteCommunityContent(comment.status)) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  const content = await requirePublishedContent(db, comment.targetId, comment.targetType)
  if (!content) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  try {
    db.update(communityComments)
      .set({ status: 'deleted', updatedAt: Date.now() })
      .where(and(eq(communityComments.id, comment.id), eq(communityComments.userId, user.id)))
      .run()
  } catch (error) {
    console.error('删除评论失败', error)
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  revalidatePath(contentItemHref(content))
  revalidatePath('/admin')
  revalidatePath(`/members/${user.username}`)
  return { ok: true }
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/app/interaction-comment-actions.test.ts`
Expected: PASS（6 项测试）。

- [x] **Step 5: 相关回归**

Run: `npm test -- tests/lib/community-interaction-validation.test.ts tests/lib/community-targets.test.ts tests/lib/community-status.test.ts && npm run typecheck`
Expected: PASS；`tsc --noEmit` 退出码 0。

- [x] **Step 6: 本地提交**

```bash
git add "app/(community)/interaction-state.ts" "app/(community)/interaction-actions.ts" tests/app/interaction-comment-actions.test.ts
git commit -m "feat(community): 实现评论与楼中回复 Actions、本人编辑删除与重新待审"
```

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 5: 反应、收藏与关注切换 Server Actions（tasks 2.2 + 2.3 写操作）
- [x] Task 5: 反应、收藏与关注切换 Server Actions（tasks 2.2 + 2.3 写操作）

**Files:**
- Modify: `app/(community)/interaction-actions.ts`
- Test: `tests/app/interaction-toggle-actions.test.ts`

**Interfaces:**
- Consumes: Task 2 `parseReactionInput` / `parseBookmarkInput` / `parseFollowInput`、`consumeCommunityRateLimit`、`requirePublishedContent/Assistant/Comment/Topic`；Task 3 `getReactionSummaries`、`countAssistantFollowers`、`countTopicFollowers`；表 `communityReactions` / `communityBookmarks` / `communityFollows`。
- Produces: `toggleReactionAction(input: { targetType; targetId; kind }): Promise<InteractionToggleResult>`、`toggleBookmarkAction(input: { contentId }): Promise<InteractionToggleResult>`、`toggleFollowAction(input: { targetType; targetId }): Promise<InteractionToggleResult>`，返回 `{ ok, active, count?, message? }`。

- [x] **Step 1: 写失败的切换 Actions 测试**

```ts
// tests/app/interaction-toggle-actions.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import {
  countAssistantFollowers,
  countTopicFollowers,
  getReactionSummaries,
  isBookmarked,
  isFollowing,
} from '@/lib/community-queries'
import { resetCommunityRateLimitsForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))

import {
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import {
  toggleBookmarkAction,
  toggleFollowAction,
  toggleReactionAction,
} from '@/app/(community)/interaction-actions'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'a2', type: 'assistant_profile', slug: 'draft-ai', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.communityComments).values([
    { id: 'cm-pub', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'cm-pending', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '待审评论', status: 'in-review', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.communityTopics).values([
    { id: 'tp-pub', userId: 'u2', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'tp-hidden', userId: 'u2', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 1, updatedAt: 1 },
  ]).run()
}

function login(userId: string) {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
}

describe('反应/收藏/关注切换 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录调用三类切换均返回请先登录且不写库', async () => {
    const reaction = await toggleReactionAction({ targetType: 'content', targetId: 'c1', kind: 'useful' })
    const bookmark = await toggleBookmarkAction({ contentId: 'c1' })
    const follow = await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })
    expect(reaction).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(bookmark).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(follow).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityReactions).all()).toHaveLength(0)
    expect(db.select().from(schema.communityBookmarks).all()).toHaveLength(0)
    expect(db.select().from(schema.communityFollows).all()).toHaveLength(0)
  })

  it('反应切换幂等计数先加 1 后减 1，草稿内容与待审评论被拒绝', async () => {
    login('u1')
    const added = await toggleReactionAction({ targetType: 'content', targetId: 'c1', kind: 'useful' })
    expect(added).toEqual({ ok: true, active: true, count: 1 })
    expect((await getReactionSummaries(db, 'content', ['c1'])).get('c1')?.useful).toBe(1)
    const removed = await toggleReactionAction({ targetType: 'content', targetId: 'c1', kind: 'useful' })
    expect(removed).toEqual({ ok: true, active: false, count: 0 })
    expect(db.select().from(schema.communityReactions).all()).toHaveLength(0)

    const commentAdded = await toggleReactionAction({ targetType: 'comment', targetId: 'cm-pub', kind: 'agree' })
    expect(commentAdded).toEqual({ ok: true, active: true, count: 1 })

    expect(await toggleReactionAction({ targetType: 'content', targetId: 'c2', kind: 'useful' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleReactionAction({ targetType: 'comment', targetId: 'cm-pending', kind: 'useful' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(state.revalidatePath).toHaveBeenCalledWith('/wiki/entry')
  })

  it('收藏切换写入/取消并过滤草稿内容', async () => {
    login('u1')
    expect(await toggleBookmarkAction({ contentId: 'c1' })).toEqual({ ok: true, active: true })
    expect(await isBookmarked(db, 'u1', 'c1')).toBe(true)
    expect(await toggleBookmarkAction({ contentId: 'c1' })).toEqual({ ok: true, active: false })
    expect(await isBookmarked(db, 'u1', 'c1')).toBe(false)
    expect(await toggleBookmarkAction({ contentId: 'c2' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(db.select().from(schema.communityBookmarks).all()).toHaveLength(0)
  })

  it('关注助手/话题切换并返回计数，草稿助手与隐藏话题被拒绝', async () => {
    login('u1')
    const assistantFollowed = await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })
    expect(assistantFollowed).toEqual({ ok: true, active: true, count: 1 })
    expect(await isFollowing(db, 'u1', 'assistant', 'a1')).toBe(true)
    expect(await countAssistantFollowers(db, 'a1')).toBe(1)

    const assistantCanceled = await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })
    expect(assistantCanceled).toEqual({ ok: true, active: false, count: 0 })

    const topicFollowed = await toggleFollowAction({ targetType: 'topic', targetId: 'tp-pub' })
    expect(topicFollowed).toEqual({ ok: true, active: true, count: 1 })
    expect(await countTopicFollowers(db, 'tp-pub')).toBe(1)
    expect(await toggleFollowAction({ targetType: 'topic', targetId: 'tp-pub' })).toEqual({ ok: true, active: false, count: 0 })

    expect(await toggleFollowAction({ targetType: 'assistant', targetId: 'a2' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleFollowAction({ targetType: 'topic', targetId: 'tp-hidden' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
  })

  it('切换类动作共享 60 次/60 秒配额，超限返回统一文案', async () => {
    login('u1')
    for (let i = 0; i < 60; i++) {
      const result = await toggleBookmarkAction({ contentId: 'c1' })
      expect(result.ok).toBe(true)
    }
    expect(await toggleBookmarkAction({ contentId: 'c1' })).toEqual({ ok: false, message: RATE_LIMITED_ERROR })
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/interaction-toggle-actions.test.ts`
Expected: FAIL（`toggleReactionAction` / `toggleBookmarkAction` / `toggleFollowAction` 未导出）。

- [x] **Step 3: 最小实现三类切换 Actions**

在 `app/(community)/interaction-actions.ts` 的 import 区补齐：

```ts
import {
  communityBookmarks,
  communityComments,
  communityFollows,
  communityReactions,
} from '@/lib/db/schema'
import {
  countAssistantFollowers,
  countTopicFollowers,
  getReactionSummaries,
} from '@/lib/community-queries'
import {
  requirePublishedAssistant,
  requirePublishedComment,
  requirePublishedContent,
  requirePublishedTopic,
} from '@/lib/community-targets'
import {
  consumeCommunityRateLimit,
  parseBookmarkInput,
  parseCommentIdInput,
  parseCommentInput,
  parseEditCommentInput,
  parseFollowInput,
  parseReactionInput,
} from '@/lib/community-validation'
```

在文件末尾追加内部唯一冲突判定与三个切换 Actions（`'use server'` 文件不得导出该同步辅助函数）：

```ts
function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Error
    && (error as Error & { code?: unknown }).code === 'SQLITE_CONSTRAINT_UNIQUE'
}

export async function toggleReactionAction(input: {
  targetType?: unknown
  targetId?: unknown
  kind?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseReactionInput(input)
  if (!parsed.success) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  const db = getDb()
  let contentPath: string
  if (parsed.data.targetType === 'content') {
    const content = await requirePublishedContent(db, parsed.data.targetId)
    if (!content) {
      return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
    }
    contentPath = contentItemHref(content)
  } else {
    const comment = await requirePublishedComment(db, parsed.data.targetId)
    if (!comment) {
      return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
    }
    const content = await requirePublishedContent(db, comment.targetId, comment.targetType)
    if (!content) {
      return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
    }
    contentPath = contentItemHref(content)
  }
  if (!consumeCommunityRateLimit('toggle', user.id)) {
    return { ok: false, message: RATE_LIMITED_ERROR }
  }
  const existing = await db
    .select({ id: communityReactions.id })
    .from(communityReactions)
    .where(and(
      eq(communityReactions.userId, user.id),
      eq(communityReactions.targetType, parsed.data.targetType),
      eq(communityReactions.targetId, parsed.data.targetId),
      eq(communityReactions.kind, parsed.data.kind),
    ))
    .limit(1)
    .all()
  let active: boolean
  if (existing[0]) {
    db.delete(communityReactions).where(eq(communityReactions.id, existing[0].id)).run()
    active = false
  } else {
    try {
      db.insert(communityReactions).values({
        id: randomUUID(),
        userId: user.id,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        kind: parsed.data.kind,
        createdAt: Date.now(),
      }).run()
      active = true
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        console.error('切换反应失败', error)
        return { ok: false, message: INTERACTION_GENERIC_ERROR }
      }
      // 并发重复写入命中唯一索引时，目标已是激活态。
      active = true
    }
  }
  const summary = (await getReactionSummaries(db, parsed.data.targetType, [parsed.data.targetId]))
    .get(parsed.data.targetId)
  const count = summary?.[parsed.data.kind] ?? 0
  revalidatePath(contentPath)
  return { ok: true, active, count }
}

export async function toggleBookmarkAction(input: { contentId?: unknown }): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseBookmarkInput(input)
  if (!parsed.success) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  const db = getDb()
  const content = await requirePublishedContent(db, parsed.data.contentId)
  if (!content) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  if (!consumeCommunityRateLimit('toggle', user.id)) {
    return { ok: false, message: RATE_LIMITED_ERROR }
  }
  const existing = await db
    .select({ id: communityBookmarks.id })
    .from(communityBookmarks)
    .where(and(
      eq(communityBookmarks.userId, user.id),
      eq(communityBookmarks.contentId, parsed.data.contentId),
    ))
    .limit(1)
    .all()
  let active: boolean
  if (existing[0]) {
    db.delete(communityBookmarks).where(eq(communityBookmarks.id, existing[0].id)).run()
    active = false
  } else {
    try {
      db.insert(communityBookmarks).values({
        id: randomUUID(),
        userId: user.id,
        contentId: parsed.data.contentId,
        createdAt: Date.now(),
      }).run()
      active = true
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        console.error('切换收藏失败', error)
        return { ok: false, message: INTERACTION_GENERIC_ERROR }
      }
      active = true
    }
  }
  revalidatePath(contentItemHref(content))
  revalidatePath(`/members/${user.username}`)
  return { ok: true, active }
}

export async function toggleFollowAction(input: {
  targetType?: unknown
  targetId?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseFollowInput(input)
  if (!parsed.success) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  const db = getDb()
  let targetPath: string
  if (parsed.data.targetType === 'assistant') {
    const assistant = await requirePublishedAssistant(db, parsed.data.targetId)
    if (!assistant) {
      return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
    }
    targetPath = `/assistants/${assistant.slug}`
  } else {
    const topic = await requirePublishedTopic(db, parsed.data.targetId)
    if (!topic) {
      return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
    }
    targetPath = `/community/${topic.id}`
  }
  if (!consumeCommunityRateLimit('toggle', user.id)) {
    return { ok: false, message: RATE_LIMITED_ERROR }
  }
  const existing = await db
    .select({ id: communityFollows.id })
    .from(communityFollows)
    .where(and(
      eq(communityFollows.userId, user.id),
      eq(communityFollows.targetType, parsed.data.targetType),
      eq(communityFollows.targetId, parsed.data.targetId),
    ))
    .limit(1)
    .all()
  let active: boolean
  if (existing[0]) {
    db.delete(communityFollows).where(eq(communityFollows.id, existing[0].id)).run()
    active = false
  } else {
    try {
      db.insert(communityFollows).values({
        id: randomUUID(),
        userId: user.id,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        createdAt: Date.now(),
      }).run()
      active = true
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        console.error('切换关注失败', error)
        return { ok: false, message: INTERACTION_GENERIC_ERROR }
      }
      active = true
    }
  }
  const count = parsed.data.targetType === 'assistant'
    ? await countAssistantFollowers(db, parsed.data.targetId)
    : await countTopicFollowers(db, parsed.data.targetId)
  revalidatePath(targetPath)
  if (parsed.data.targetType === 'topic') {
    revalidatePath('/community')
  }
  revalidatePath(`/members/${user.username}`)
  return { ok: true, active, count }
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/app/interaction-toggle-actions.test.ts`
Expected: PASS（5 项测试）。

- [x] **Step 5: 相关回归**

Run: `npm test -- tests/app/interaction-comment-actions.test.ts tests/lib/community-queries.test.ts && npm run typecheck`
Expected: PASS；`tsc --noEmit` 退出码 0。

- [x] **Step 6: 本地提交**

```bash
git add "app/(community)/interaction-actions.ts" tests/app/interaction-toggle-actions.test.ts
git commit -m "feat(community): 实现反应收藏关注切换 Actions 与唯一约束幂等处理"
```

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 6: 互动区组件、分享卡片与三类详情页接入（tasks 2.1–2.3 展示 + 3.3）
- [x] Task 6: 互动区组件、分享卡片与三类详情页接入（tasks 2.1–2.3 展示 + 3.3）

**Files:**
- Create: `components/community/reaction-bar.tsx`
- Create: `components/community/bookmark-button.tsx`
- Create: `components/community/follow-button.tsx`
- Create: `components/community/share-card.tsx`
- Create: `components/community/copy-link-button.tsx`
- Create: `components/community/comment-composer.tsx`
- Create: `components/community/comment-item.tsx`
- Create: `components/community/comment-section.tsx`
- Create: `components/community/interaction-section.tsx`
- Modify: `app/wiki/[slug]/page.tsx`
- Modify: `app/assistants/[slug]/page.tsx`
- Modify: `app/reviews/[slug]/page.tsx`
- Test: `tests/components/community-interactions.test.tsx`

**Interfaces:**
- Consumes: Task 3 的查询函数与视图类型，Task 4/5 的 Server Actions，`getCurrentUser()`、`getEnv().SITE_URL`、`contentItemHref`。
- Produces: `<InteractionSection targetType targetId slug title summary user />`（async Server Component）；`<ReactionBar targetType targetId initialCounts initialActive authenticated />`；`<BookmarkButton contentId initialActive authenticated />`；`<FollowButton targetType targetId initialFollowing initialCount authenticated />`；`<ShareCard title summary url />`；`<CommentSection targetType targetId user comments />`。Task 7 的 topic 详情复用 `FollowButton`；Task 9 的助手页在 `InteractionSection` 后追加 `<CommunityVotePanel>`。

- [x] **Step 1: 写失败的互动组件测试**

```tsx
// tests/components/community-interactions.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'
import type { CommunityCommentView, CommunityReactionSummary } from '@/lib/community-queries'

const mocks = vi.hoisted(() => ({
  user: null as CommunityUserView | null,
  comments: [] as CommunityCommentView[],
  reactionSummary: new Map<string, CommunityReactionSummary>(),
  viewerReactions: new Map<string, ('useful' | 'agree' | 'question')[]>(),
  bookmarked: false,
  following: false,
  followers: 0,
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: () => [{ status: 'idle' as const }, () => {}, false] as const,
  }
})
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SITE_URL: 'https://totalk.ai' }) }))
vi.mock('@/lib/community-queries', () => ({
  getReactionSummaries: async () => mocks.reactionSummary,
  listUserReactions: async () => mocks.viewerReactions,
  listCommentThread: async () => mocks.comments,
  isBookmarked: async () => mocks.bookmarked,
  isFollowing: async () => mocks.following,
  countAssistantFollowers: async () => mocks.followers,
}))
vi.mock('@/app/(community)/interaction-actions', () => ({
  createCommentAction: vi.fn(),
  editCommentAction: vi.fn(),
  deleteCommentAction: vi.fn(),
  toggleReactionAction: vi.fn(),
  toggleBookmarkAction: vi.fn(),
  toggleFollowAction: vi.fn(),
}))

import { CommentItem } from '@/components/community/comment-item'
import { InteractionSection } from '@/components/community/interaction-section'
import { ShareCard } from '@/components/community/share-card'

const ALICE: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

function comment(overrides: Partial<CommunityCommentView> = {}): CommunityCommentView {
  return {
    id: 'cm1',
    targetType: 'wiki',
    targetId: 'c1',
    parentId: null,
    body: '公开评论内容',
    status: 'published',
    pending: false,
    editedAt: null,
    createdAt: Date.UTC(2026, 11, 27, 1, 30),
    updatedAt: Date.UTC(2026, 11, 27, 1, 30),
    author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
    reactions: { useful: 2, agree: 1, question: 0 },
    viewerReactions: ['useful'],
    replies: [],
    ...overrides,
  }
}

describe('社区互动组件', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.comments = []
    mocks.reactionSummary = new Map([['c1', { useful: 2, agree: 1, question: 0 }]])
    mocks.viewerReactions = new Map()
    mocks.bookmarked = false
    mocks.following = false
    mocks.followers = 0
  })

  it('分享卡片展示标题、摘要与规范 URL，复制链接按钮可达且不含二维码', () => {
    const html = renderToStaticMarkup(
      <ShareCard title="决策质量怎么评" summary="从追问到结论的可执行性" url="https://totalk.ai/wiki/decision-quality" />,
    )
    expect(html).toContain('分享这篇内容')
    expect(html).toContain('决策质量怎么评')
    expect(html).toContain('从追问到结论的可执行性')
    expect(html).toContain('https://totalk.ai/wiki/decision-quality')
    expect(html).toContain('复制链接')
    expect(html).toContain('min-h-11')
    expect(html).not.toContain('二维码')
  })

  it('未登录访客在互动区看到只读评论、反应计数与登录引导，不渲染发表表单', async () => {
    mocks.comments = [
      comment({
        replies: [comment({ id: 'reply-1', parentId: 'cm1', body: '楼中回复内容', reactions: { useful: 0, agree: 0, question: 0 }, viewerReactions: [] })],
      }),
    ]
    const html = renderToStaticMarkup(await InteractionSection({
      targetType: 'wiki',
      targetId: 'c1',
      slug: 'entry',
      title: '公开词条',
      summary: '词条摘要',
      user: null,
    }))
    expect(html).toContain('公开评论内容')
    expect(html).toContain('楼中回复内容')
    expect(html).toContain('有用')
    expect(html).toContain('登录后参与互动')
    expect(html).toContain('登录后发表评论')
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('<textarea')
  })

  it('登录用户在助手页看到已关注状态、收藏按钮、评论表单与本人待审评论操作', async () => {
    mocks.user = ALICE
    mocks.following = true
    mocks.followers = 2
    mocks.bookmarked = true
    mocks.comments = [
      comment({ status: 'in-review', pending: true, body: '我的待审评论' }),
    ]
    const html = renderToStaticMarkup(await InteractionSection({
      targetType: 'assistant_profile',
      targetId: 'a1',
      slug: 'helper',
      title: '公开助手',
      summary: '助手摘要',
      user: ALICE,
    }))
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('已关注 2')
    expect(html).toContain('已收藏')
    expect(html).toContain('<textarea')
    expect(html).toContain('id="comment-body-a1"')
    expect(html).toContain('我的待审评论')
    expect(html).toContain('待审核')
    expect(html).toContain('编辑')
    expect(html).toContain('删除')
    expect(html).toContain('min-h-11')
  })

  it('CommentItem 对他人评论不渲染编辑删除按钮', () => {
    const html = renderToStaticMarkup(
      <CommentItem
        comment={comment({ author: { id: 'u2', username: 'bob_01', nickname: '鲍勃', avatarSeed: 'u2' } })}
        targetType="wiki"
        targetId="c1"
        currentUser={ALICE}
      />,
    )
    expect(html).toContain('鲍勃')
    expect(html).not.toContain('>编辑<')
    expect(html).not.toContain('>删除<')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/community-interactions.test.tsx`
Expected: FAIL（组件文件不存在）。

- [x] **Step 3: 最小实现分享卡片与切换组件**

```tsx
// components/community/reaction-bar.tsx
'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { toggleReactionAction } from '@/app/(community)/interaction-actions'
import type { CommunityReactionSummary } from '@/lib/community-queries'
import {
  COMMUNITY_REACTION_KINDS,
  type CommunityReactionKind,
  type CommunityReactionTargetType,
} from '@/lib/db/schema'

const REACTION_LABEL: Record<CommunityReactionKind, string> = {
  useful: '有用',
  agree: '赞同',
  question: '有疑问',
}

export function ReactionBar({
  targetType,
  targetId,
  initialCounts,
  initialActive,
  authenticated,
}: {
  targetType: CommunityReactionTargetType
  targetId: string
  initialCounts: CommunityReactionSummary
  initialActive: CommunityReactionKind[]
  authenticated: boolean
}) {
  const [counts, setCounts] = useState<CommunityReactionSummary>(() => ({ ...initialCounts }))
  const [active, setActive] = useState<CommunityReactionKind[]>(() => [...initialActive])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function toggle(kind: CommunityReactionKind) {
    const wasActive = active.includes(kind)
    const previousCounts = counts
    const previousActive = active
    setError(null)
    setCounts({ ...counts, [kind]: Math.max(0, counts[kind] + (wasActive ? -1 : 1)) })
    setActive(wasActive ? active.filter((item) => item !== kind) : [...active, kind])
    startTransition(async () => {
      const result = await toggleReactionAction({ targetType, targetId, kind })
      if (!result.ok) {
        setCounts(previousCounts)
        setActive(previousActive)
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      if (typeof result.active === 'boolean') {
        setActive((current) => {
          if (result.active) {
            return current.includes(kind) ? current : [...current, kind]
          }
          return current.filter((item) => item !== kind)
        })
      }
      const nextCount = result.count
      if (typeof nextCount === 'number') {
        setCounts((current) => ({ ...current, [kind]: nextCount }))
      }
    })
  }

  if (!authenticated) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-body-sm text-ink-secondary">
        {COMMUNITY_REACTION_KINDS.map((kind) => (
          <span key={kind} className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-subtle px-3">
            {REACTION_LABEL[kind]} {counts[kind]}
          </span>
        ))}
        <Link href="/login" className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring">
          登录后参与互动
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {COMMUNITY_REACTION_KINDS.map((kind) => {
        const pressed = active.includes(kind)
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={pressed}
            disabled={pending}
            onClick={() => toggle(kind)}
            className={`inline-flex min-h-11 items-center gap-1 rounded-pill border px-3 text-body-sm font-medium focus-ring disabled:opacity-60 ${
              pressed
                ? 'border-brand-indigo bg-brand-indigo/10 text-brand-indigo'
                : 'border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-subtle'
            }`}
          >
            {REACTION_LABEL[kind]} {counts[kind]}
          </button>
        )
      })}
      {error ? <p role="alert" className="w-full text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
```

```tsx
// components/community/bookmark-button.tsx
'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { toggleBookmarkAction } from '@/app/(community)/interaction-actions'

export function BookmarkButton({
  contentId,
  initialActive,
  authenticated,
}: {
  contentId: string
  initialActive: boolean
  authenticated: boolean
}) {
  const [active, setActive] = useState(initialActive)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function toggle() {
    const previous = active
    setError(null)
    setActive(!active)
    startTransition(async () => {
      const result = await toggleBookmarkAction({ contentId })
      if (!result.ok) {
        setActive(previous)
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      if (typeof result.active === 'boolean') {
        setActive(result.active)
      }
    })
  }

  if (!authenticated) {
    return (
      <Link href="/login" className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring">
        登录后收藏
      </Link>
    )
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        aria-pressed={active}
        disabled={pending}
        onClick={toggle}
        className={`inline-flex min-h-11 items-center rounded-card border px-4 text-body-sm font-medium focus-ring disabled:opacity-60 ${
          active
            ? 'border-brand-coral bg-brand-coral/10 text-brand-coral'
            : 'border-surface-border bg-surface-card text-ink-primary hover:bg-surface-subtle'
        }`}
      >
        {active ? '已收藏' : '收藏'}
      </button>
      {error ? <p role="alert" className="text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
```

```tsx
// components/community/follow-button.tsx
'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { toggleFollowAction } from '@/app/(community)/interaction-actions'
import type { CommunityFollowTargetType } from '@/lib/db/schema'

export function FollowButton({
  targetType,
  targetId,
  initialFollowing,
  initialCount,
  authenticated,
}: {
  targetType: CommunityFollowTargetType
  targetId: string
  initialFollowing: boolean
  initialCount: number
  authenticated: boolean
}) {
  const [following, setFollowing] = useState(initialFollowing)
  const [count, setCount] = useState(initialCount)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!authenticated) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2 text-body-sm text-ink-secondary">
        <span>关注 {count}</span>
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-brand-indigo focus-ring">
          登录后关注
        </Link>
      </div>
    )
  }

  function toggle() {
    const previousFollowing = following
    const previousCount = count
    setError(null)
    setFollowing(!following)
    setCount(Math.max(0, count + (following ? -1 : 1)))
    startTransition(async () => {
      const result = await toggleFollowAction({ targetType, targetId })
      if (!result.ok) {
        setFollowing(previousFollowing)
        setCount(previousCount)
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      if (typeof result.active === 'boolean') {
        setFollowing(result.active)
      }
      const nextCount = result.count
      if (typeof nextCount === 'number') {
        setCount(nextCount)
      }
    })
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        aria-pressed={following}
        disabled={pending}
        onClick={toggle}
        className={`inline-flex min-h-11 items-center rounded-card border px-4 text-body-sm font-medium focus-ring disabled:opacity-60 ${
          following
            ? 'border-brand-teal bg-brand-teal/10 text-brand-teal'
            : 'border-surface-border bg-surface-card text-ink-primary hover:bg-surface-subtle'
        }`}
      >
        {following ? `已关注 ${count}` : `关注 ${count}`}
      </button>
      {error ? <p role="alert" className="text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
```

```tsx
// components/community/copy-link-button.tsx
'use client'

import { useState } from 'react'

export function CopyLinkButton({ url }: { url: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function handleCopy() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard) {
        throw new Error('clipboard unavailable')
      }
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      // 浏览器不支持或拒绝剪贴板权限时，保留可见 URL 供读者手动复制。
      setStatus('failed')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
      >
        复制链接
      </button>
      {status === 'copied' ? <span role="status" className="text-body-sm font-medium text-brand-teal">已复制</span> : null}
      {status === 'failed' ? <span role="alert" className="text-body-sm text-brand-coral">复制失败，请手动复制链接</span> : null}
    </div>
  )
}
```

```tsx
// components/community/share-card.tsx
import { CopyLinkButton } from '@/components/community/copy-link-button'

export function ShareCard({
  title,
  summary,
  url,
}: {
  title: string
  summary?: string | null
  url: string
}) {
  return (
    <aside aria-labelledby="share-card-heading" className="rounded-card border border-surface-border bg-surface-subtle p-4">
      <h3 id="share-card-heading" className="text-body-sm font-semibold text-ink-primary">分享这篇内容</h3>
      <div className="mt-3 rounded-card border border-surface-border bg-surface-card p-4">
        <p className="text-base font-semibold text-ink-primary">{title}</p>
        {summary ? <p className="mt-1 text-body-sm text-ink-secondary">{summary}</p> : null}
        <code className="mt-3 block break-all rounded-card bg-surface-canvas px-3 py-2 text-xs text-ink-muted">{url}</code>
      </div>
      <div className="mt-3">
        <CopyLinkButton url={url} />
      </div>
    </aside>
  )
}
```

```tsx
// components/community/comment-composer.tsx
'use client'

import { useActionState } from 'react'
import { createCommentAction } from '@/app/(community)/interaction-actions'
import { INITIAL_INTERACTION_STATE } from '@/app/(community)/interaction-state'
import type { ContentType } from '@/lib/db/schema'

export function CommentComposer({
  targetType,
  targetId,
  parentId = null,
  submitLabel = '发表评论',
}: {
  targetType: ContentType
  targetId: string
  parentId?: string | null
  submitLabel?: string
}) {
  const [state, formAction, pending] = useActionState(createCommentAction, INITIAL_INTERACTION_STATE)
  const bodyId = parentId ? `reply-body-${parentId}` : `comment-body-${targetId}`

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <label htmlFor={bodyId} className="block text-body-sm font-medium text-ink-primary">
        {parentId ? '回复这条评论' : '写下你的评论'}
      </label>
      <textarea
        id={bodyId}
        name="body"
        rows={parentId ? 2 : 3}
        maxLength={1000}
        defaultValue={state.values?.body ?? ''}
        placeholder={parentId ? '回复内容需审核后公开' : '评论内容需审核后公开，最多 1000 字'}
        required
        className="w-full rounded-card border border-surface-border bg-surface-card px-3 py-2 text-body-sm text-ink-primary focus-ring"
      />
      {state.fieldErrors?.body ? (
        <p role="alert" className="text-body-sm text-brand-coral">{state.fieldErrors.body}</p>
      ) : null}
      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? 'text-body-sm text-brand-coral' : 'text-body-sm text-brand-teal'}
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring disabled:opacity-60"
      >
        {pending ? '提交中…' : submitLabel}
      </button>
    </form>
  )
}
```

```tsx
// components/community/comment-item.tsx
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useState, useTransition } from 'react'
import { deleteCommentAction, editCommentAction } from '@/app/(community)/interaction-actions'
import { INITIAL_INTERACTION_STATE } from '@/app/(community)/interaction-state'
import { CommentComposer } from '@/components/community/comment-composer'
import { ReactionBar } from '@/components/community/reaction-bar'
import type { CommunityUserView } from '@/lib/community-auth'
import { formatCommunityDateTime } from '@/lib/community-format'
import type { CommunityCommentView } from '@/lib/community-queries'
import type { ContentType } from '@/lib/db/schema'

export function CommentItem({
  comment,
  targetType,
  targetId,
  currentUser,
}: {
  comment: CommunityCommentView
  targetType: ContentType
  targetId: string
  currentUser: CommunityUserView | null
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [replying, setReplying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, startDelete] = useTransition()
  const [editState, editFormAction, editPending] = useActionState(editCommentAction, INITIAL_INTERACTION_STATE)

  const isOwn = currentUser !== null && currentUser.id === comment.author.id
  const canManage = isOwn && (comment.status === 'in-review' || comment.status === 'published')
  const isPending = comment.pending || (isOwn && comment.status === 'in-review')
  const canReply = currentUser !== null && comment.parentId === null && comment.status === 'published'

  function handleDelete() {
    if (typeof window !== 'undefined' && !window.confirm('确定删除这条评论吗？删除后不再公开展示。')) {
      return
    }
    setError(null)
    startDelete(async () => {
      const result = await deleteCommentAction({ commentId: comment.id })
      if (!result.ok) {
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      router.refresh()
    })
  }

  return (
    <article className="rounded-card border border-surface-border bg-surface-card p-4">
      <header className="flex flex-wrap items-center gap-2 text-body-sm">
        <Link
          href={`/members/${comment.author.username}`}
          className="font-medium text-ink-primary hover:text-brand-indigo focus-ring"
        >
          {comment.author.nickname}
        </Link>
        <span className="text-ink-muted">@{comment.author.username}</span>
        <time className="text-ink-muted">{formatCommunityDateTime(comment.createdAt)}</time>
        {comment.editedAt ? <span className="text-ink-muted">已编辑</span> : null}
        {isPending ? (
          <span className="rounded-pill border border-surface-border bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            待审核
          </span>
        ) : null}
      </header>

      {editing ? (
        <form action={editFormAction} className="mt-3 space-y-2">
          <input type="hidden" name="commentId" value={comment.id} />
          <textarea
            name="body"
            rows={3}
            maxLength={1000}
            defaultValue={editState.values?.body ?? comment.body}
            required
            aria-label="编辑评论内容"
            className="w-full rounded-card border border-surface-border bg-surface-card px-3 py-2 text-body-sm text-ink-primary focus-ring"
          />
          {editState.fieldErrors?.body ? (
            <p role="alert" className="text-body-sm text-brand-coral">{editState.fieldErrors.body}</p>
          ) : null}
          {editState.message ? (
            <p
              role={editState.status === 'error' ? 'alert' : 'status'}
              className={editState.status === 'error' ? 'text-body-sm text-brand-coral' : 'text-body-sm text-brand-teal'}
            >
              {editState.message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={editPending}
              className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring disabled:opacity-60"
            >
              {editPending ? '保存中…' : '保存修改'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-4 text-body-sm font-medium text-ink-primary hover:bg-surface-subtle focus-ring"
            >
              取消
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-2 whitespace-pre-line text-body-sm text-ink-primary">{comment.body}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ReactionBar
          targetType="comment"
          targetId={comment.id}
          initialCounts={comment.reactions}
          initialActive={comment.viewerReactions}
          authenticated={currentUser !== null}
        />
        {canReply && !replying ? (
          <button
            type="button"
            onClick={() => setReplying(true)}
            className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
          >
            回复
          </button>
        ) : null}
        {canManage && !editing ? (
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
            >
              编辑
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-coral focus-ring disabled:opacity-60"
            >
              {deleting ? '删除中…' : '删除'}
            </button>
          </>
        ) : null}
      </div>
      {error ? <p role="alert" className="mt-2 text-body-sm text-brand-coral">{error}</p> : null}

      {replying && currentUser ? (
        <div className="mt-3 border-l-2 border-surface-border pl-3">
          <CommentComposer
            targetType={targetType}
            targetId={targetId}
            parentId={comment.id}
            submitLabel="发表回复"
          />
          <button
            type="button"
            onClick={() => setReplying(false)}
            className="mt-1 inline-flex min-h-11 items-center text-body-sm text-ink-muted focus-ring"
          >
            收起回复框
          </button>
        </div>
      ) : null}

      {comment.replies.length > 0 ? (
        <ul className="mt-4 space-y-3 border-l-2 border-surface-border pl-3">
          {comment.replies.map((reply) => (
            <li key={reply.id}>
              <CommentItem
                comment={reply}
                targetType={targetType}
                targetId={targetId}
                currentUser={currentUser}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}
```

```tsx
// components/community/comment-section.tsx
import Link from 'next/link'
import { CommentComposer } from '@/components/community/comment-composer'
import { CommentItem } from '@/components/community/comment-item'
import type { CommunityUserView } from '@/lib/community-auth'
import type { CommunityCommentView } from '@/lib/community-queries'
import type { ContentType } from '@/lib/db/schema'

export function CommentSection({
  targetType,
  targetId,
  user,
  comments,
}: {
  targetType: ContentType
  targetId: string
  user: CommunityUserView | null
  comments: CommunityCommentView[]
}) {
  const total = comments.reduce((sum, item) => sum + 1 + item.replies.length, 0)

  return (
    <section aria-labelledby="comment-section-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="comment-section-heading" className="text-section font-semibold text-ink-primary">
          评论 {total}
        </h2>
        <p className="text-body-sm text-ink-muted">评论提交后需审核，审核通过后公开</p>
      </div>
      {user ? (
        <CommentComposer targetType={targetType} targetId={targetId} />
      ) : (
        <div className="rounded-card border border-surface-border bg-surface-subtle p-4 text-body-sm text-ink-secondary">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-medium text-brand-indigo focus-ring"
          >
            登录后发表评论
          </Link>
        </div>
      )}
      {comments.length === 0 ? (
        <p className="text-body-sm text-ink-muted">还没有公开评论，来发表第一条看法。</p>
      ) : (
        <ul className="space-y-4">
          {comments.map((item) => (
            <li key={item.id}>
              <CommentItem
                comment={item}
                targetType={targetType}
                targetId={targetId}
                currentUser={user}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
```

```tsx
// components/community/interaction-section.tsx
import { BookmarkButton } from '@/components/community/bookmark-button'
import { CommentSection } from '@/components/community/comment-section'
import { FollowButton } from '@/components/community/follow-button'
import { ReactionBar } from '@/components/community/reaction-bar'
import { ShareCard } from '@/components/community/share-card'
import type { CommunityUserView } from '@/lib/community-auth'
import {
  countAssistantFollowers,
  getReactionSummaries,
  isBookmarked,
  isFollowing,
  listCommentThread,
  listUserReactions,
} from '@/lib/community-queries'
import type { CommunityReactionSummary } from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import type { CommunityReactionKind, ContentType } from '@/lib/db/schema'
import { contentItemHref } from '@/lib/content-href'
import { getEnv } from '@/lib/env'

const ZERO_REACTIONS: CommunityReactionSummary = { useful: 0, agree: 0, question: 0 }

export async function InteractionSection({
  targetType,
  targetId,
  slug,
  title,
  summary,
  user,
}: {
  targetType: ContentType
  targetId: string
  slug: string
  title: string
  summary?: string | null
  user: CommunityUserView | null
}) {
  const db = getDb()
  const summaries = await getReactionSummaries(db, 'content', [targetId])
  const reactions = summaries.get(targetId) ?? ZERO_REACTIONS
  const comments = await listCommentThread(db, targetType, targetId, user?.id ?? null)
  const activeMap: Map<string, CommunityReactionKind[]> = user
    ? await listUserReactions(db, user.id, 'content', [targetId])
    : new Map<string, CommunityReactionKind[]>()
  const activeReactions: CommunityReactionKind[] = activeMap.get(targetId) ?? []
  const bookmarked = user ? await isBookmarked(db, user.id, targetId) : false
  const following = (user && targetType === 'assistant_profile')
    ? await isFollowing(db, user.id, 'assistant', targetId)
    : false
  const followers = targetType === 'assistant_profile'
    ? await countAssistantFollowers(db, targetId)
    : 0
  const siteUrl = getEnv().SITE_URL.replace(/\/+$/, '')
  const url = `${siteUrl}${contentItemHref({ type: targetType, slug })}`

  return (
    <section aria-labelledby="interaction-section-heading" className="mt-10 space-y-8">
      <div className="space-y-4 rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="interaction-section-heading" className="text-section font-semibold text-ink-primary">
            互动
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {targetType === 'assistant_profile' ? (
              <FollowButton
                targetType="assistant"
                targetId={targetId}
                initialFollowing={following}
                initialCount={followers}
                authenticated={user !== null}
              />
            ) : null}
            <BookmarkButton
              contentId={targetId}
              initialActive={bookmarked}
              authenticated={user !== null}
            />
          </div>
        </div>
        <ReactionBar
          targetType="content"
          targetId={targetId}
          initialCounts={reactions}
          initialActive={activeReactions}
          authenticated={user !== null}
        />
      </div>

      <CommentSection targetType={targetType} targetId={targetId} user={user} comments={comments} />

      <ShareCard title={title} summary={summary} url={url} />
    </section>
  )
}
```

Step 3 续：接入三类详情页（保留既有内容，不改动 `publishedOnly()` 与查询逻辑）。

```tsx
// app/wiki/[slug]/page.tsx
// 1) 顶部导入区新增：
import { InteractionSection } from '@/components/community/interaction-section'
import { getCurrentUser } from '@/lib/community-auth'

// 2) WikiDetailPage 内，在 `const dim = ...` 附近新增：
const user = await getCurrentUser()

// 3) 在 `return (<article> ... </article>)` 的 `</div>`（grid 结束）与 `</article>` 之间追加：
      <InteractionSection
        targetType="wiki"
        targetId={entry.id}
        slug={entry.slug}
        title={entry.title}
        summary={entry.summary}
        user={user}
      />
```

```tsx
// app/assistants/[slug]/page.tsx
// 1) 顶部导入区新增：
import { InteractionSection } from '@/components/community/interaction-section'
import { getCurrentUser } from '@/lib/community-auth'

// 2) AssistantDetailPage 内，在 `if (!profile) notFound()` 之后新增：
const user = await getCurrentUser()

// 3) 在 `</div>`（grid 结束）与 `</article>` 之间追加：
      <InteractionSection
        targetType="assistant_profile"
        targetId={profile.id}
        slug={profile.slug}
        title={profile.title}
        summary={profile.summary}
        user={user}
      />
```

```tsx
// app/reviews/[slug]/page.tsx
// 1) 顶部导入区新增：
import { InteractionSection } from '@/components/community/interaction-section'
import { getCurrentUser } from '@/lib/community-auth'

// 2) ReviewDetailPage 内，在 `if (!article) notFound()` 之后新增：
const user = await getCurrentUser()

// 3) 在 `</div>`（grid 结束）与 `</article>` 之间追加：
      <InteractionSection
        targetType="review_article"
        targetId={article.id}
        slug={article.slug}
        title={article.title}
        summary={article.summary}
        user={user}
      />
```

约束说明：三处详情页只读取已发布内容（`getWikiBySlug` / `getAssistantBySlug` / `getReviewBySlug` 均走既有 `publishedOnly()`），互动区仅做展示与写操作入口；`user` 仅用于显隐写入口和「本人待审」可见性，不作为任何权限放宽依据。

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/components/community-interactions.test.tsx`
Expected: PASS（4 项测试）。

- [x] **Step 5: 相关回归**

Run: `npm test -- tests/app/root-layout.test.tsx tests/components/visual-gates.test.tsx tests/app/community-actions.test.ts tests/lib/community-isolation.test.ts && npm run typecheck && npm run lint`
Expected: PASS；`tsc --noEmit` 退出码 0；lint 无新增 error。

- [x] **Step 6: 本地提交**

```bash
git add components/community "app/wiki/[slug]/page.tsx" "app/assistants/[slug]/page.tsx" "app/reviews/[slug]/page.tsx" tests/components/community-interactions.test.tsx
git commit -m "feat(community): 新增互动区组件、分享卡片并接入词条/助手/评测文章详情页"
```

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 7: 话题发布、`/community` 列表/详情、导航入口与个人主页贡献（tasks 2.3 个人主页 + 3.1）
- [x] Task 7: 话题发布、`/community` 列表/详情、导航入口与个人主页贡献（tasks 2.3 个人主页 + 3.1）

**Files:**
- Modify: `app/(community)/interaction-actions.ts`（追加 `createTopicAction`、`deleteTopicAction`）
- Create: `components/community/topic-form.tsx`
- Create: `components/community/topic-owner-actions.tsx`
- Create: `app/community/page.tsx`
- Create: `app/community/new/page.tsx`
- Create: `app/community/[id]/page.tsx`
- Modify: `components/site-header.tsx`
- Modify: `app/members/[username]/page.tsx`
- Modify: `tests/components/site-header.test.tsx`
- Modify: `tests/app/members-page.test.tsx`
- Create: `tests/app/interaction-topic-actions.test.ts`
- Create: `tests/app/community-pages.test.tsx`

**Interfaces:**
- Consumes: Task 2 `parseTopicInput` / `checkCommunityContent` / `consumeCommunityRateLimit('topic')` / `canAuthorDeleteCommunityContent`；Task 3 `listPublishedTopics` / `listLatestPublishedTopics`（Task 8 使用）/ `getPublishedTopic` / `getTopicForAuthor` / `countTopicFollowers` / `isFollowing` / `getCommunityContributionStats` / `listBookmarksByUser` / `listFollowsByUser`；Task 6 `FollowButton` / `ShareCard`；`getCurrentUser`、`contentItemHref`、`getEnv().SITE_URL`、`EVALUATION_DIMENSIONS` / `DIMENSION_BY_ID`、`formatCommunityDateTime`、`computeCommunityBadge`。
- Produces:
  - `createTopicAction(_prev: InteractionFormState, formData: FormData): Promise<InteractionFormState>`（成功时 `redirect(`/community/${id}`)`）。
  - `deleteTopicAction(input: { topicId?: unknown }): Promise<InteractionToggleResult>`（本人 `in-review`/`published` 置 `deleted`）。
  - `<TopicForm />`、`<TopicOwnerActions topicId />`。
  - `/community`（`searchParams: { dimension?, kind? }`）、`/community/new`（未登录 `redirect('/login')`）、`/community/[id]`。
  - `SiteHeader` 导航新增 `{ href: '/community', label: '社区' }`；`MemberProfilePage` 以 `getCommunityContributionStats().total` 驱动徽章，仅本人渲染收藏与关注。

- [x] **Step 1: 写失败的话题 Actions 与页面测试**

```ts
// tests/app/interaction-topic-actions.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import { resetCommunityRateLimitsForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

import {
  INITIAL_INTERACTION_STATE,
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import { createTopicAction, deleteTopicAction } from '@/app/(community)/interaction-actions'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
  ]).run()
}

function login(userId: string) {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
}

const VALID_TOPIC = {
  kind: 'topic',
  title: '决策质量维度怎么对比',
  body: '想讨论一下各助手在决策质量上的差异。',
  dimensionId: 'decision-quality',
  relatedContentId: '',
}

describe('话题与提问 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录创建话题返回请先登录且不写库', async () => {
    const result = await createTopicAction(INITIAL_INTERACTION_STATE, form(VALID_TOPIC))
    expect(result).toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('已登录用户创建合规话题默认 in-review 并跳转本人可见详情页', async () => {
    login('u1')
    await expect(
      createTopicAction(INITIAL_INTERACTION_STATE, form(VALID_TOPIC)),
    ).rejects.toThrow('NEXT_REDIRECT:/community/')
    const rows = db.select().from(schema.communityTopics).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      userId: 'u1',
      kind: 'topic',
      title: '决策质量维度怎么对比',
      dimensionId: 'decision-quality',
      relatedContentId: null,
      status: 'in-review',
    })
    expect(state.revalidatePath).toHaveBeenCalledWith('/community')
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')
    expect(state.revalidatePath).toHaveBeenCalledWith('/members/alice_01')
  })

  it('话题校验失败返回字段错误并保留填写值', async () => {
    login('u1')
    const result = await createTopicAction(
      INITIAL_INTERACTION_STATE,
      form({ ...VALID_TOPIC, title: '', body: '' }),
    )
    expect(result.status).toBe('error')
    expect(result.fieldErrors?.title).toBeTruthy()
    expect(result.fieldErrors?.body).toBeTruthy()
    expect(result.values?.title).toBe('')
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
  })

  it('话题关联草稿内容被拒绝且不泄露草稿存在', async () => {
    login('u1')
    const result = await createTopicAction(
      INITIAL_INTERACTION_STATE,
      form({ ...VALID_TOPIC, relatedContentId: 'c2' }),
    )
    expect(result).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    expect(result.message).not.toContain('草稿')
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
  })

  it('话题发布按用户限流：10 分钟内超过 2 次返回限流文案', async () => {
    login('u1')
    for (let i = 0; i < 2; i += 1) {
      await expect(
        createTopicAction(INITIAL_INTERACTION_STATE, form({ ...VALID_TOPIC, title: `话题 ${i}` })),
      ).rejects.toThrow('NEXT_REDIRECT:/community/')
    }
    const limited = await createTopicAction(
      INITIAL_INTERACTION_STATE,
      form({ ...VALID_TOPIC, title: '第三条' }),
    )
    expect(limited).toMatchObject({ status: 'error', message: RATE_LIMITED_ERROR })
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(2)
  })

  it('作者可删除本人待审或已公开话题，他人与被隐藏话题删除被拒绝', async () => {
    db.insert(schema.communityTopics).values([
      { id: 't1', userId: 'u1', kind: 'topic', title: '本人待审', body: '正文', status: 'in-review', createdAt: 1, updatedAt: 1 },
      { id: 't2', userId: 'u1', kind: 'question', title: '本人公开', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 't3', userId: 'u1', kind: 'topic', title: '被隐藏', body: '正文', status: 'hidden', createdAt: 1, updatedAt: 1 },
      { id: 't4', userId: 'u2', kind: 'topic', title: '他人话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    login('u1')
    expect(await deleteTopicAction({ topicId: 't1' })).toEqual({ ok: true })
    expect(await deleteTopicAction({ topicId: 't2' })).toEqual({ ok: true })
    expect(await deleteTopicAction({ topicId: 't3' })).toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await deleteTopicAction({ topicId: 't4' })).toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    const rows = db.select().from(schema.communityTopics).all()
    expect(rows.find((row) => row.id === 't1')?.status).toBe('deleted')
    expect(rows.find((row) => row.id === 't2')?.status).toBe('deleted')
    expect(rows.find((row) => row.id === 't3')?.status).toBe('hidden')
    expect(rows.find((row) => row.id === 't4')?.status).toBe('published')
    expect(state.revalidatePath).toHaveBeenCalledWith('/community')
  })
})
```

```tsx
// tests/app/community-pages.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'
import type { CommunityTopicView } from '@/lib/community-queries'

const mocks = vi.hoisted(() => ({
  user: null as CommunityUserView | null,
  topics: [] as CommunityTopicView[],
  publishedTopic: null as CommunityTopicView | null,
  authorTopic: null as CommunityTopicView | null,
  followers: 0,
  following: false,
  listFilters: [] as Array<{ dimensionId?: string; kind?: string }>,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useActionState: () => [{ status: 'idle' as const }, () => {}, false] as const }
})
vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
  notFound: mocks.notFound,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SITE_URL: 'https://totalk.ai' }) }))
vi.mock('@/lib/community-auth', () => ({ getCurrentUser: async () => mocks.user }))
vi.mock('@/lib/community-queries', () => ({
  listPublishedTopics: async (_db: unknown, filters: { dimensionId?: string; kind?: string } = {}) => {
    mocks.listFilters.push(filters)
    return mocks.topics
  },
  getPublishedTopic: async () => mocks.publishedTopic,
  getTopicForAuthor: async () => mocks.authorTopic,
  countTopicFollowers: async () => mocks.followers,
  isFollowing: async () => mocks.following,
}))
vi.mock('@/app/(community)/interaction-actions', () => ({
  createTopicAction: vi.fn(),
  deleteTopicAction: vi.fn(),
  toggleFollowAction: vi.fn(),
}))

import CommunityPage from '@/app/community/page'
import CommunityTopicPage from '@/app/community/[id]/page'
import NewCommunityTopicPage from '@/app/community/new/page'

const ALICE: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

function topic(overrides: Partial<CommunityTopicView> = {}): CommunityTopicView {
  return {
    id: 't1',
    kind: 'topic',
    title: '决策质量维度怎么对比',
    body: '想讨论一下各助手在决策质量上的差异。',
    dimensionId: 'decision-quality',
    relatedContentId: null,
    status: 'published',
    createdAt: Date.UTC(2026, 11, 27, 1, 30),
    updatedAt: Date.UTC(2026, 11, 27, 1, 30),
    author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
    relatedContent: null,
    ...overrides,
  }
}

describe('/community 社区页面', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.topics = []
    mocks.publishedTopic = null
    mocks.authorTopic = null
    mocks.followers = 0
    mocks.following = false
    mocks.listFilters = []
    mocks.redirect.mockClear()
    mocks.notFound.mockClear()
  })

  it('未登录访客只读浏览已发布话题，发帖入口引导登录', async () => {
    mocks.topics = [topic()]
    const html = renderToStaticMarkup(
      await CommunityPage({ searchParams: Promise.resolve({}) }),
    )
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('href="/community/t1"')
    expect(html).toContain('登录后发帖')
    expect(html).toContain('href="/login"')
    expect(html).toContain('决策质量')
    expect(mocks.listFilters[0]).toEqual({ dimensionId: undefined, kind: undefined })
  })

  it('已登录用户看到发起话题入口，筛选参数仅接受合法维度与类型', async () => {
    mocks.user = ALICE
    const html = renderToStaticMarkup(
      await CommunityPage({
        searchParams: Promise.resolve({ dimension: 'decision-quality', kind: 'question' }),
      }),
    )
    expect(html).toContain('href="/community/new"')
    expect(html).toContain('发起话题')
    expect(mocks.listFilters[0]).toEqual({ dimensionId: 'decision-quality', kind: 'question' })
    expect(html).toContain('href="/community?kind=question"')
    expect(html).toContain('href="/community?dimension=decision-quality"')

    await CommunityPage({ searchParams: Promise.resolve({ dimension: 'not-a-dimension', kind: 'bogus' }) })
    expect(mocks.listFilters[1]).toEqual({ dimensionId: undefined, kind: undefined })
  })

  it('空列表展示空态', async () => {
    const html = renderToStaticMarkup(await CommunityPage({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('还没有公开话题')
  })

  it('/community/new 未登录重定向 /login，已登录渲染发帖表单', async () => {
    await expect(NewCommunityTopicPage()).rejects.toThrow('NEXT_REDIRECT:/login')
    expect(mocks.redirect).toHaveBeenCalledWith('/login')

    mocks.user = ALICE
    const html = renderToStaticMarkup(await NewCommunityTopicPage())
    expect(html).toContain('for="topic-title"')
    expect(html).toContain('for="topic-body"')
    expect(html).toContain('for="topic-dimension"')
    expect(html).toContain('name="kind"')
    expect(html).toContain('提交审核')
    expect(html).not.toContain('TODO')
  })

  it('话题详情展示已发布内容、维度链接与关注计数', async () => {
    mocks.user = ALICE
    mocks.publishedTopic = topic({
      relatedContent: { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', href: '/wiki/entry' },
    })
    mocks.following = true
    mocks.followers = 3
    const html = renderToStaticMarkup(
      await CommunityTopicPage({ params: Promise.resolve({ id: 't1' }) }),
    )
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('已关注 3')
    expect(html).toContain('href="/wiki/entry"')
    expect(html).toContain('公开词条')
    expect(html).toContain('分享这篇内容')
    expect(html).toContain('https://totalk.ai/community/t1')
    expect(html).toContain('删除话题')
  })

  it('作者访问本人 in-review 话题可见待审提示，他人待审或 hidden 返回 404', async () => {
    mocks.user = ALICE
    mocks.authorTopic = topic({ status: 'in-review' })
    const ownHtml = renderToStaticMarkup(
      await CommunityTopicPage({ params: Promise.resolve({ id: 't1' }) }),
    )
    expect(ownHtml).toContain('审核中')
    expect(ownHtml).toContain('删除话题')
    expect(ownHtml).not.toContain('已关注')

    mocks.user = null
    mocks.publishedTopic = null
    await expect(
      CommunityTopicPage({ params: Promise.resolve({ id: 't2' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND')
    expect(mocks.notFound).toHaveBeenCalledTimes(1)
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/interaction-topic-actions.test.ts tests/app/community-pages.test.tsx`
Expected: FAIL（`createTopicAction`/`deleteTopicAction` 未导出，页面文件不存在）。

- [x] **Step 3: 最小实现话题 Actions**

在 `app/(community)/interaction-actions.ts` 顶部导入区补充 `redirect`、`communityTopics`、`publishedOnly`、`parseTopicInput`、`checkCommunityContent`（若尚未导入），文件末尾追加：

```ts
// app/(community)/interaction-actions.ts（追加导入）
import { redirect } from 'next/navigation'
import { communityTopics, contentItems } from '@/lib/db/schema'
import { publishedOnly } from '@/lib/queries'
import { parseTopicInput } from '@/lib/community-validation'

export async function createTopicAction(
  _prev: InteractionFormState,
  formData: FormData,
): Promise<InteractionFormState> {
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: LOGIN_REQUIRED_ERROR }
  }
  const raw = {
    kind: String(formData.get('kind') ?? ''),
    title: String(formData.get('title') ?? ''),
    body: String(formData.get('body') ?? ''),
    dimensionId: String(formData.get('dimensionId') ?? ''),
    relatedContentId: String(formData.get('relatedContentId') ?? ''),
  }
  const values = { ...raw }
  const parsed = parseTopicInput(raw)
  if (!parsed.success) {
    return { status: 'error', message: '请检查填写内容', fieldErrors: parsed.fieldErrors, values }
  }
  const db = getDb()
  if (parsed.data.relatedContentId) {
    const related = await db
      .select({ id: contentItems.id })
      .from(contentItems)
      .where(and(eq(contentItems.id, parsed.data.relatedContentId), publishedOnly()))
      .limit(1)
      .all()
    if (related.length === 0) {
      return { status: 'error', message: TARGET_UNAVAILABLE_ERROR, values }
    }
  }
  const moderation = checkCommunityContent({
    kind: 'topic',
    title: parsed.data.title,
    body: parsed.data.body,
  })
  if (!moderation.ok) {
    return { status: 'error', message: moderation.reason, values }
  }
  if (!consumeCommunityRateLimit('topic', user.id)) {
    return { status: 'error', message: RATE_LIMITED_ERROR, values }
  }
  const id = randomUUID()
  const now = Date.now()
  try {
    db.insert(communityTopics).values({
      id,
      userId: user.id,
      kind: parsed.data.kind,
      title: parsed.data.title,
      body: parsed.data.body,
      dimensionId: parsed.data.dimensionId,
      relatedContentId: parsed.data.relatedContentId,
      status: 'in-review',
      createdAt: now,
      updatedAt: now,
    }).run()
  } catch (error) {
    console.error('创建话题失败', error)
    return { status: 'error', message: INTERACTION_GENERIC_ERROR, values }
  }
  revalidatePath('/community')
  revalidatePath('/admin')
  revalidatePath(`/members/${user.username}`)
  redirect(`/community/${id}`)
}

export async function deleteTopicAction(input: {
  topicId?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const topicId = typeof input.topicId === 'string' ? input.topicId.trim() : ''
  if (!topicId || topicId.length > 128) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  const db = getDb()
  const rows = await db
    .select()
    .from(communityTopics)
    .where(and(eq(communityTopics.id, topicId), eq(communityTopics.userId, user.id)))
    .limit(1)
    .all()
  const topic = rows[0]
  if (!topic || !canAuthorDeleteCommunityContent(topic.status)) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  try {
    db.update(communityTopics)
      .set({ status: 'deleted', updatedAt: Date.now() })
      .where(and(eq(communityTopics.id, topic.id), eq(communityTopics.userId, user.id)))
      .run()
  } catch (error) {
    console.error('删除话题失败', error)
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  revalidatePath('/community')
  revalidatePath('/admin')
  revalidatePath(`/members/${user.username}`)
  return { ok: true }
}
```

> 注意：`createTopicAction` 在 `try/catch` 之外调用 `redirect()`，不会被错误吞掉；`deleteTopicAction` 对已隐藏/删除/他人话题统一返回 `TARGET_UNAVAILABLE_ERROR`，不泄露状态。

```tsx
// components/community/topic-form.tsx
'use client'

import { useActionState } from 'react'
import { createTopicAction } from '@/app/(community)/interaction-actions'
import { INITIAL_INTERACTION_STATE } from '@/app/(community)/interaction-state'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

const FIELD_CLASS =
  'mt-1 w-full rounded-card border border-surface-border bg-surface-card px-3 py-2 text-body-sm text-ink-primary focus-ring'

export function TopicForm() {
  const [state, formAction, pending] = useActionState(createTopicAction, INITIAL_INTERACTION_STATE)

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-card border border-surface-border bg-surface-card p-5 shadow-card"
    >
      <fieldset>
        <legend className="text-body-sm font-medium text-ink-primary">类型</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className="inline-flex min-h-11 items-center gap-2 text-body-sm text-ink-primary">
            <input type="radio" name="kind" value="topic" defaultChecked={state.values?.kind !== 'question'} />
            话题
          </label>
          <label className="inline-flex min-h-11 items-center gap-2 text-body-sm text-ink-primary">
            <input type="radio" name="kind" value="question" defaultChecked={state.values?.kind === 'question'} />
            提问
          </label>
        </div>
        {state.fieldErrors?.kind ? (
          <p role="alert" className="text-body-sm text-brand-coral">{state.fieldErrors.kind}</p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="topic-title" className="block text-body-sm font-medium text-ink-primary">标题</label>
        <input
          id="topic-title"
          name="title"
          type="text"
          maxLength={80}
          required
          defaultValue={state.values?.title ?? ''}
          placeholder="用一句话说清你想讨论的话题（最多 80 字）"
          className={FIELD_CLASS}
        />
        {state.fieldErrors?.title ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.title}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="topic-dimension" className="block text-body-sm font-medium text-ink-primary">
          关联评测维度（可选）
        </label>
        <select
          id="topic-dimension"
          name="dimensionId"
          defaultValue={state.values?.dimensionId ?? ''}
          className={FIELD_CLASS}
        >
          <option value="">不关联维度</option>
          {EVALUATION_DIMENSIONS.map((dimension) => (
            <option key={dimension.id} value={dimension.id}>{dimension.name}</option>
          ))}
        </select>
        {state.fieldErrors?.dimensionId ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.dimensionId}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="topic-related-content" className="block text-body-sm font-medium text-ink-primary">
          关联已发布内容 ID（可选）
        </label>
        <input
          id="topic-related-content"
          name="relatedContentId"
          type="text"
          maxLength={128}
          defaultValue={state.values?.relatedContentId ?? ''}
          placeholder="填写已发布词条/助手/评测文章的内容 ID"
          className={FIELD_CLASS}
        />
        {state.fieldErrors?.relatedContentId ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.relatedContentId}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="topic-body" className="block text-body-sm font-medium text-ink-primary">正文</label>
        <textarea
          id="topic-body"
          name="body"
          rows={8}
          maxLength={2000}
          required
          defaultValue={state.values?.body ?? ''}
          placeholder="展开你的观点或问题（最多 2000 字）"
          className={FIELD_CLASS}
        />
        {state.fieldErrors?.body ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.body}</p>
        ) : null}
      </div>

      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? 'text-body-sm text-brand-coral' : 'text-body-sm text-brand-teal'}
        >
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring disabled:opacity-60"
      >
        {pending ? '提交中…' : '提交审核'}
      </button>
    </form>
  )
}
```

```tsx
// components/community/topic-owner-actions.tsx
'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { deleteTopicAction } from '@/app/(community)/interaction-actions'

export function TopicOwnerActions({ topicId }: { topicId: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleDelete() {
    if (typeof window !== 'undefined' && !window.confirm('确定删除这条话题吗？删除后不再公开展示。')) {
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await deleteTopicAction({ topicId })
      if (!result.ok) {
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      router.push('/community')
      router.refresh()
    })
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={handleDelete}
        className="inline-flex min-h-11 items-center rounded-card border border-brand-coral/40 bg-surface-card px-4 text-body-sm font-medium text-brand-coral hover:bg-surface-subtle focus-ring disabled:opacity-60"
      >
        {pending ? '删除中…' : '删除话题'}
      </button>
      {error ? <p role="alert" className="text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
```

```tsx
// app/community/page.tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { getCurrentUser } from '@/lib/community-auth'
import { formatCommunityDateTime } from '@/lib/community-format'
import { listPublishedTopics } from '@/lib/community-queries'
import type { CommunityTopicView } from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import type { CommunityTopicKind } from '@/lib/db/schema'
import { DIMENSION_BY_ID, EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '社区',
  description: '社区话题与提问：围绕 AI 购物助手评测展开讨论，审核通过后公开展示。',
}

const TOPIC_KIND_LABEL: Record<CommunityTopicKind, string> = {
  topic: '话题',
  question: '提问',
}

function normalizeParam(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value
  return raw && raw.trim() !== '' ? raw.trim() : undefined
}

function filterChipClass(active: boolean): string {
  return active
    ? 'inline-flex min-h-11 items-center rounded-pill border border-brand-indigo bg-brand-indigo/10 px-3 text-body-sm font-medium text-brand-indigo focus-ring'
    : 'inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-card px-3 text-body-sm text-ink-secondary hover:bg-surface-subtle focus-ring'
}

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ dimension?: string | string[]; kind?: string | string[] }>
}) {
  const query = await searchParams
  const rawDimension = normalizeParam(query.dimension)
  const dimensionId = rawDimension && DIMENSION_BY_ID[rawDimension] ? rawDimension : undefined
  const rawKind = normalizeParam(query.kind)
  const kind: CommunityTopicKind | undefined = rawKind === 'topic' || rawKind === 'question' ? rawKind : undefined
  const user = await getCurrentUser()

  let topics: CommunityTopicView[] = []
  try {
    topics = await listPublishedTopics(getDb(), { dimensionId, kind })
  } catch {
    // 数据库不可用时降级为空列表，页面仍返回 200
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display font-semibold text-ink-primary">社区</h1>
          <p className="mt-2 text-body-sm text-ink-secondary">
            发起话题或提问，分享你对 AI 购物助手评测的观点。所有帖子经审核通过后公开。
          </p>
        </div>
        {user ? (
          <Link
            href="/community/new"
            className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
          >
            发起话题
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-4 text-sm font-medium text-ink-primary hover:bg-surface-subtle focus-ring"
          >
            登录后发帖
          </Link>
        )}
      </header>

      <section aria-label="话题筛选" className="space-y-3 rounded-card border border-surface-border bg-surface-subtle p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-sm font-medium text-ink-primary">类型</span>
          <Link href="/community" aria-current={!kind ? 'page' : undefined} className={filterChipClass(!kind)}>
            全部
          </Link>
          <Link href="/community?kind=topic" aria-current={kind === 'topic' ? 'page' : undefined} className={filterChipClass(kind === 'topic')}>
            话题
          </Link>
          <Link href="/community?kind=question" aria-current={kind === 'question' ? 'page' : undefined} className={filterChipClass(kind === 'question')}>
            提问
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-sm font-medium text-ink-primary">维度</span>
          <Link href="/community" aria-current={!dimensionId ? 'page' : undefined} className={filterChipClass(!dimensionId)}>
            全部维度
          </Link>
          {EVALUATION_DIMENSIONS.map((dimension) => (
            <Link
              key={dimension.id}
              href={`/community?dimension=${encodeURIComponent(dimension.id)}`}
              aria-current={dimensionId === dimension.id ? 'page' : undefined}
              className={filterChipClass(dimensionId === dimension.id)}
            >
              {dimension.name}
            </Link>
          ))}
        </div>
        <p className="text-xs text-ink-muted">类型与维度筛选各自独立生效；非法参数按未筛选处理。</p>
      </section>

      {topics.length === 0 ? (
        <EmptyState title="还没有公开话题" description="社区内容经审核通过后会显示在这里，欢迎发起第一个话题。" />
      ) : (
        <ul className="space-y-4">
          {topics.map((topic) => (
            <li key={topic.id} className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
              <div className="flex flex-wrap items-center gap-2 text-body-sm">
                <span className="rounded-pill bg-brand-indigo/10 px-2 py-0.5 text-xs font-semibold text-brand-indigo">
                  {TOPIC_KIND_LABEL[topic.kind]}
                </span>
                {topic.dimensionId ? (
                  <Link
                    href={`/community?dimension=${encodeURIComponent(topic.dimensionId)}`}
                    className="text-xs font-medium text-ink-secondary hover:text-brand-indigo focus-ring"
                  >
                    {DIMENSION_BY_ID[topic.dimensionId]?.name ?? topic.dimensionId}
                  </Link>
                ) : null}
                <time className="text-xs text-ink-muted">{formatCommunityDateTime(topic.createdAt)}</time>
              </div>
              <h2 className="mt-2 text-section font-semibold text-ink-primary">
                <Link href={`/community/${topic.id}`} className="hover:text-brand-indigo focus-ring">
                  {topic.title}
                </Link>
              </h2>
              <p className="mt-2 line-clamp-3 text-body-sm text-ink-secondary">{topic.body}</p>
              <p className="mt-3 text-body-sm text-ink-muted">
                作者：
                <Link href={`/members/${topic.author.username}`} className="hover:text-brand-indigo focus-ring">
                  {topic.author.nickname}
                </Link>
                {topic.relatedContent ? ` · 关联：${topic.relatedContent.title}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
```

```tsx
// app/community/new/page.tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { TopicForm } from '@/components/community/topic-form'
import { getCurrentUser } from '@/lib/community-auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '发起话题',
  description: '在社区发起话题或提问，提交后经审核通过公开。',
}

export default async function NewCommunityTopicPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/community"
        className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
      >
        ← 返回社区
      </Link>
      <header>
        <h1 className="text-display font-semibold text-ink-primary">发起话题</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          可发布讨论话题或提问帖，并关联评测维度或已发布内容；提交后需经审核才会公开。
        </p>
      </header>
      <TopicForm />
    </div>
  )
}
```

```tsx
// app/community/[id]/page.tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FollowButton } from '@/components/community/follow-button'
import { ShareCard } from '@/components/community/share-card'
import { TopicOwnerActions } from '@/components/community/topic-owner-actions'
import { getCurrentUser } from '@/lib/community-auth'
import { formatCommunityDateTime } from '@/lib/community-format'
import {
  countTopicFollowers,
  getPublishedTopic,
  getTopicForAuthor,
  isFollowing,
} from '@/lib/community-queries'
import type { CommunityTopicView } from '@/lib/community-queries'
import { canAuthorDeleteCommunityContent } from '@/lib/community-status'
import { getDb } from '@/lib/db/client'
import type { CommunityTopicKind } from '@/lib/db/schema'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'
import { getEnv } from '@/lib/env'

export const dynamic = 'force-dynamic'

const TOPIC_KIND_LABEL: Record<CommunityTopicKind, string> = {
  topic: '话题',
  question: '提问',
}

async function resolveTopic(id: string): Promise<{ topic: CommunityTopicView | null; userId: string | null }> {
  const db = getDb()
  const user = await getCurrentUser()
  const published = await getPublishedTopic(db, id)
  if (published) {
    return { topic: published, userId: user?.id ?? null }
  }
  if (!user) {
    return { topic: null, userId: null }
  }
  const own = await getTopicForAuthor(db, id, user.id)
  return { topic: own, userId: user.id }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  let title = '社区话题'
  try {
    const topic = await getPublishedTopic(getDb(), id)
    if (topic) {
      title = topic.title
    }
  } catch {
    // 数据库不可用时退回默认标题
  }
  return { title }
}

export default async function CommunityTopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { topic, userId } = await resolveTopic(id)
  if (!topic) {
    notFound()
  }
  const db = getDb()
  const isOwn = userId !== null && userId === topic.author.id
  const canDelete = isOwn && canAuthorDeleteCommunityContent(topic.status)
  const followerCount = topic.status === 'published' ? await countTopicFollowers(db, topic.id) : 0
  const following = (userId && topic.status === 'published')
    ? await isFollowing(db, userId, 'topic', topic.id)
    : false
  const siteUrl = getEnv().SITE_URL.replace(/\/+$/, '')
  const url = `${siteUrl}/community/${topic.id}`
  const summary = topic.body.length > 80 ? `${topic.body.slice(0, 80)}…` : topic.body

  return (
    <article className="space-y-6">
      <Link
        href="/community"
        className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
      >
        ← 返回社区
      </Link>
      <header>
        <div className="flex flex-wrap items-center gap-2 text-body-sm">
          <span className="rounded-pill bg-brand-indigo/10 px-2 py-0.5 text-xs font-semibold text-brand-indigo">
            {TOPIC_KIND_LABEL[topic.kind]}
          </span>
          {topic.dimensionId ? (
            <Link
              href={`/community?dimension=${encodeURIComponent(topic.dimensionId)}`}
              className="text-xs font-medium text-ink-secondary hover:text-brand-indigo focus-ring"
            >
              {DIMENSION_BY_ID[topic.dimensionId]?.name ?? topic.dimensionId}
            </Link>
          ) : null}
          <time className="text-xs text-ink-muted">{formatCommunityDateTime(topic.createdAt)}</time>
        </div>
        <h1 className="mt-3 text-display font-semibold text-ink-primary">{topic.title}</h1>
        <p className="mt-2 text-body-sm text-ink-muted">
          作者：
          <Link href={`/members/${topic.author.username}`} className="hover:text-brand-indigo focus-ring">
            {topic.author.nickname}
          </Link>
        </p>
      </header>

      {topic.status === 'in-review' ? (
        <div
          role="status"
          className="rounded-card border border-brand-amber/40 bg-brand-amber/10 p-4 text-body-sm text-ink-primary"
        >
          该话题正在审核中，仅本人可见；审核通过后将公开显示在社区列表。
        </div>
      ) : null}

      <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
        <p className="whitespace-pre-line text-body-sm text-ink-primary">{topic.body}</p>
        {topic.relatedContent ? (
          <p className="mt-4 text-body-sm text-ink-secondary">
            关联内容：
            <Link href={topic.relatedContent.href} className="font-medium text-brand-indigo hover:underline focus-ring">
              {topic.relatedContent.title}
            </Link>
          </p>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        {topic.status === 'published' ? (
          <FollowButton
            targetType="topic"
            targetId={topic.id}
            initialFollowing={following}
            initialCount={followerCount}
            authenticated={userId !== null}
          />
        ) : null}
        {canDelete ? <TopicOwnerActions topicId={topic.id} /> : null}
      </div>

      <ShareCard title={topic.title} summary={summary} url={url} />
    </article>
  )
}
```

> 可见性口径：`getPublishedTopic` 只返回 `published`；`getTopicForAuthor` 只返回本人 `in-review` / `published`；因此他人待审、`hidden`、`deleted` 或不存在的 id 一律 `notFound()`。`in-review` 话题不渲染关注按钮，也不查询关注数。

**目标（个人主页补齐）：** 用 `getCommunityContributionStats().total` 驱动真实徽章并展示公开评论/话题数；收藏与关注列表仅本人访问时查询与渲染，他人视角不触发查询，公开 HTML 不含隐私字段。

- [x] **Step 4: 写失败的个人主页贡献数与私密列表测试**

在 `tests/app/members-page.test.tsx` 的 mock 中补充 `getCurrentUser`、`getCommunityContributionStats`、`listBookmarksByUser`、`listFollowsByUser`（经 `@/lib/db/client` 的 `getDb` 注入），并追加：

```tsx
// tests/app/members-page.test.tsx（追加用例）
const mockQueries = vi.hoisted(() => ({
  viewer: null as CommunityUserView | null,
  stats: { commentCount: 0, topicCount: 0, total: 0 },
  bookmarks: vi.fn(async () => [] as unknown[]),
  follows: vi.fn(async () => [] as unknown[]),
}))

vi.mock('@/lib/community-auth', () => ({
  findActiveUserByUsername: async () => mock.user,
  getCurrentUser: async () => mockQueries.viewer,
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/community-queries', () => ({
  getCommunityContributionStats: async () => mockQueries.stats,
  listBookmarksByUser: mockQueries.bookmarks,
  listFollowsByUser: mockQueries.follows,
}))

it('徽章与公开计数来自已发布贡献统计，不含隐私字段', async () => {
  mockQueries.viewer = null
  mockQueries.stats = { commentCount: 3, topicCount: 2, total: 5 }
  const html = renderToStaticMarkup(
    await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
  )
  expect(html).toContain('Lv.3')
  expect(html).toContain('活跃贡献者')
  expect(html).toContain('公开评论 3')
  expect(html).toContain('公开话题 2')
  expect(html).not.toContain('alice@example.com')
  expect(html).not.toContain('password_hash')
  expect(html).not.toContain('token_hash')
})

it('他人视角不查询也不渲染收藏与关注列表', async () => {
  mockQueries.viewer = { ...USER, id: 'u2', username: 'bob_01' }
  mockQueries.stats = { commentCount: 1, topicCount: 0, total: 1 }
  const html = renderToStaticMarkup(
    await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
  )
  expect(mockQueries.bookmarks).not.toHaveBeenCalled()
  expect(mockQueries.follows).not.toHaveBeenCalled()
  expect(html).not.toContain('我的收藏')
  expect(html).not.toContain('我的关注')
})

it('本人视角查询并展示收藏与关注列表', async () => {
  mockQueries.viewer = USER
  mockQueries.stats = { commentCount: 1, topicCount: 1, total: 2 }
  mockQueries.bookmarks.mockResolvedValueOnce([
    { contentId: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', summary: null, bookmarkedAt: 1 },
  ])
  mockQueries.follows.mockResolvedValueOnce([
    { targetType: 'topic', targetId: 't1', title: '我的话题', href: '/community/t1', followedAt: 1 },
  ])
  const html = renderToStaticMarkup(
    await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
  )
  expect(mockQueries.bookmarks).toHaveBeenCalledTimes(1)
  expect(mockQueries.follows).toHaveBeenCalledTimes(1)
  expect(html).toContain('我的收藏')
  expect(html).toContain('公开词条')
  expect(html).toContain('我的关注')
  expect(html).toContain('href="/community/t1"')
})
```

- [x] **Step 5: 运行测试确认失败**

Run: `npm test -- tests/app/members-page.test.tsx`
Expected: FAIL（页面仍固定调用 `computeCommunityBadge(0)`，不渲染计数与私密列表；mock 新增的查询未被调用）。

- [x] **Step 6: 最小实现个人主页贡献数与本人私密列表**

修改 `app/members/[username]/page.tsx`：保留 `formatRegisterDate` 与既有布局 token，替换掉「尚无贡献统计表，固定以 0 展示初始徽章」注释与 `computeCommunityBadge(0)`：

```tsx
// app/members/[username]/page.tsx（关键逻辑）
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import {
  getCommunityContributionStats,
  listBookmarksByUser,
  listFollowsByUser,
  type CommunityBookmarkView,
  type CommunityFollowView,
} from '@/lib/community-queries'

export default async function MemberProfilePage({ params }: MemberPageProps) {
  const { username } = await params
  const user = await findActiveUserByUsername(username)
  if (!user) {
    notFound()
  }
  const db = getDb()
  const viewer = await getCurrentUser()
  const isSelf = viewer?.id === user.id
  let stats = { commentCount: 0, topicCount: 0, total: 0 }
  let bookmarks: CommunityBookmarkView[] = []
  let follows: CommunityFollowView[] = []
  try {
    stats = await getCommunityContributionStats(db, user.id)
    if (isSelf) {
      ;[bookmarks, follows] = await Promise.all([
        listBookmarksByUser(db, user.id),
        listFollowsByUser(db, user.id),
      ])
    }
  } catch {
    // 数据库不可用降级为空统计与空列表
  }
  const badge = computeCommunityBadge(stats.total)
  // 在资料卡内展示 `公开评论 {stats.commentCount}` 与 `公开话题 {stats.topicCount}`；
  // 仅 isSelf 时追加「我的收藏」「我的关注」两个 <section>，逐项链接到内容或关注目标 href。
}
```

- [x] **Step 7: 运行测试确认通过**

Run: `npm test -- tests/app/members-page.test.tsx`
Expected: PASS（既有 4 项 + 新增 3 项；他人视角两个列表查询调用次数为 0）。

- [x] **Step 8: 相关回归与自检**

Run: `npm test -- tests/app/interaction-topic-actions.test.ts tests/app/community-pages.test.tsx tests/components/site-header.test.tsx tests/lib/community-isolation.test.ts && npm run typecheck && npm run lint`
Expected: 全绿；`tsc --noEmit` 退出码 0；公开 HTML 无邮箱/`password_hash`/`token_hash`；`in-review` 话题不渲染关注按钮。

- [x] **Step 9: 本地提交**

```bash
git add "app/(community)/interaction-actions.ts" components/community/topic-form.tsx components/community/topic-owner-actions.tsx "app/community/page.tsx" "app/community/new/page.tsx" "app/community/[id]/page.tsx" components/site-header.tsx "app/members/[username]/page.tsx" tests/components/site-header.test.tsx tests/app/members-page.test.tsx tests/app/interaction-topic-actions.test.ts tests/app/community-pages.test.tsx
git commit -m "feat(community): 新增话题发布与社区列表详情、导航入口及个人主页贡献与私密列表"
```

**Task 7 Self-Review:**
- [x] **目标与 tasks.md 对齐**：覆盖 2.3（个人主页贡献/徽章/收藏关注仅本人可见）与 3.1（`/community` 列表、维度/类型筛选、发帖登录引导）；话题默认 `in-review`，隐藏/删除对非作者 404。
- [x] **隐私与过滤**：`listBookmarksByUser` / `listFollowsByUser` 仅本人调用，且只返回仍为 `published` 的目标；他人视角不触发查询；徽章由 `getCommunityContributionStats().total` 驱动。
- [x] **视觉与提交**：无字面色值与外链图片，按钮复用 `min-h-11` / `focus-ring`；最后一步为本地 `git commit`（不推送）。

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 8: 首页「社区热议」与 `/about` 社区口径（tasks 3.2 + 4.2 口径）
- [x] Task 8: 首页「社区热议」与 `/about` 社区口径（tasks 3.2 + 4.2 口径）

**目标：** 首页只展示最新已发布话题（含空态与导航入口），`/about` 明确先审后显、管理员隐藏/恢复、众测非官方评分与徽章贡献口径。

**对应 tasks.md 子项：** 3.2（首页社区最新热议/讨论模块）、4.2（口径标注）

**Files:**
- Create: `components/home/community-feed.tsx`
- Modify: `components/home/editorial-home.tsx`
- Modify: `app/page.tsx`
- Modify: `app/about/page.tsx`
- Create: `tests/components/community-feed.test.tsx`
- Modify: `tests/components/editorial-home.test.tsx`
- Create: `tests/app/about-page.test.tsx`

**Interfaces:**
- Consumes: Task 3 `listLatestPublishedTopics(db, limit)`（内部已过滤 `published`）、`CommunityTopicView`、`formatCommunityDateTime`、`EVALUATION_DIMENSIONS` / `DIMENSION_BY_ID`、`getDb()`。
- Produces: `<CommunityFeed topics={topics} />`；`EditorialHomeProps` 增加可选 `communityTopics?: CommunityTopicView[]`（默认 `[]`，不破坏既有测试）；`/about` 新增 `<Section title="社区内容与众测口径">`。

- [x] **Step 1: 写失败的首页动态流与 `/about` 测试**

```tsx
// tests/components/community-feed.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CommunityFeed } from '@/components/home/community-feed'
import { EditorialHome } from '@/components/home/editorial-home'
import AboutPage from '@/app/about/page'
import type { CommunityTopicView } from '@/lib/community-queries'

const topic: CommunityTopicView = {
  id: 't1', kind: 'topic', title: '决策质量维度怎么对比',
  body: '想讨论一下各助手在决策质量上的差异。',
  dimensionId: 'decision-quality', relatedContentId: null, status: 'published',
  createdAt: Date.UTC(2026, 11, 27, 4), updatedAt: Date.UTC(2026, 11, 27, 4),
  author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
  relatedContent: null,
}

describe('首页社区热议与 /about 口径', () => {
  it('空列表显示引导空态', () => {
    const html = renderToStaticMarkup(<CommunityFeed topics={[]} />)
    expect(html).toContain('社区热议')
    expect(html).toContain('社区还没有已通过审核的话题')
    expect(html).toContain('href="/community/new"')
  })

  it('仅渲染传入的已发布话题并链接到详情页', () => {
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={0} items={[]} communityTopics={[topic]} />,
    )
    expect(html).toContain('社区热议')
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('href="/community/t1"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('href="/community"')
  })

  it('/about 含社区众测非官方评分与审核口径', () => {
    const html = renderToStaticMarkup(<AboutPage />)
    expect(html).toContain('社区内容与众测口径')
    expect(html).toContain('社区众测 · 非官方评分')
    expect(html).toContain('先审后显')
    expect(html).toContain('不计入官方评分')
    expect(html).toContain('贡献数')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/community-feed.test.tsx tests/components/editorial-home.test.tsx tests/app/about-page.test.tsx`
Expected: FAIL（`CommunityFeed` 未创建，`/about` 无社区口径小节）。

- [x] **Step 3: 最小实现社区动态流与口径小节**

`components/home/community-feed.tsx`（服务端纯展示，调用方只传已发布话题）：

```tsx
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { formatCommunityDateTime } from '@/lib/community-format'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'
import type { CommunityTopicView } from '@/lib/community-queries'

const TOPIC_KIND_LABEL: Record<CommunityTopicView['kind'], string> = {
  topic: '话题',
  question: '提问',
}

export function CommunityFeed({ topics }: { topics: CommunityTopicView[] }) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-display font-semibold text-ink-primary">社区热议</h2>
          <p className="mt-2 text-body-sm text-ink-secondary">
            仅展示通过审核并已发布的社区话题与提问。
          </p>
        </div>
        <Link href="/community" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
          浏览全部话题 →
        </Link>
      </div>
      <div className="mt-6">
        {topics.length === 0 ? (
          <EmptyState title="社区还没有已通过审核的话题" description="发布的议题经审核后会出现在这里。" />
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => (
              <li key={topic.id} className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
                <Link href={`/community/${topic.id}`} className="block focus-ring">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{TOPIC_KIND_LABEL[topic.kind]}</span>
                    {topic.dimensionId ? <span>{DIMENSION_BY_ID[topic.dimensionId]?.name ?? topic.dimensionId}</span> : null}
                    <time>{formatCommunityDateTime(topic.createdAt)}</time>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-ink-primary">{topic.title}</h3>
                  <p className="mt-2 line-clamp-2 text-body-sm text-ink-secondary">{topic.body}</p>
                  <p className="mt-3 text-xs text-ink-muted">{topic.author.nickname}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
```

- `components/home/editorial-home.tsx`：`EditorialHomeProps` 增加 `communityTopics?: CommunityTopicView[]`（默认 `[]`），在「最新内容」与「发布与审核说明」之间插入 `<CommunityFeed topics={communityTopics} />`。
- `app/page.tsx`：追加 `loadCommunityTopics()`（`listLatestPublishedTopics(getDb(), 6)`，异常降级 `[]`），与 `loadContent()` / `loadVisual()` 并行后透传 `communityTopics`。
- `app/about/page.tsx`：在「内容审核流程」之后追加 `<Section title="社区内容与众测口径">`，写明：评论/回复/话题先审后显且编辑回待审，管理员可隐藏/恢复，隐藏与已删除内容不进入公开列表与计数；众测区块标注「社区众测 · 非官方评分」，数据独立存放、不计入官方评分与榜单；徽章等级由已发布公开贡献数驱动，个人主页收藏/关注仅本人可见。

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/components/community-feed.test.tsx tests/components/editorial-home.test.tsx tests/app/about-page.test.tsx`
Expected: PASS（空态、已发布话题卡片、`/about` 口径齐备）。

- [x] **Step 5: 相关回归与自检**

Run: `npm test -- tests/lib/draft-isolation.test.ts tests/lib/community-isolation.test.ts && npm run typecheck && npm run lint`
Expected: 全绿；首页数据库不可用时仍返回 200 且动态流为空态；首页不出现 `in-review` / `hidden` / `deleted` 话题。

- [x] **Step 6: 本地提交**

```bash
git add components/home/community-feed.tsx components/home/editorial-home.tsx app/page.tsx app/about/page.tsx tests/components/community-feed.test.tsx tests/components/editorial-home.test.tsx tests/app/about-page.test.tsx
git commit -m "feat(community): 首页接入已发布社区热议动态流并在关于页说明众测与审核口径"
```

**Task 8 Self-Review:**
- [x] **目标与 tasks.md 对齐**：3.2 仅展示最新已发布话题（上限 6 条、含空态）；4.2 `/about` 明确先审后显、隐藏/恢复、众测独立与徽章口径。
- [x] **过滤与降级**：动态流数据只经 `listLatestPublishedTopics`，首页 try/catch 异常降级空态，不改动 `lib/queries.ts` 的 `publishedOnly()`。
- [x] **视觉与提交**：仅用 token 类与 `min-h-11` / `focus-ring`；最后一步本地 `git commit`（不推送）。

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 9: 众测投票/撤销 Actions、独立众测区块与官方评分隔离（tasks 4.1 + 4.2 隔离）
- [x] Task 9: 众测投票/撤销 Actions、独立众测区块与官方评分隔离（tasks 4.1 + 4.2 隔离）

**目标：** 在 `community_votes` 独立实现 1–5 分投票、修改与撤销，助手页挂载带「社区众测 · 非官方评分」标注的独立区块；官方 `ScoreCard`、对比矩阵与 `assistant_scores` 数值完全不变。

**对应 tasks.md 子项：** 4.1（投票/打分 Actions 与唯一约束、独立聚合展示）、4.2（非官方评分标注与隔离）

**Files:**
- Modify: `app/(community)/interaction-actions.ts`（追加 `submitVoteAction`、`clearVoteAction`）
- Create: `components/community/vote-control.tsx`
- Create: `components/community/community-vote-panel.tsx`
- Modify: `app/assistants/[slug]/page.tsx`（`<InteractionSection>` 后追加 `<CommunityVotePanel>`）
- Create: `tests/app/interaction-vote-actions.test.ts`
- Create: `tests/components/community-vote-panel.test.tsx`
- Create: `tests/lib/community-vote-isolation.test.tsx`

**Interfaces:**
- Consumes: Task 2 `parseVoteInput` / `parseClearVoteInput` / `consumeCommunityRateLimit('vote', user.id)` / `requirePublishedAssistant`，Task 3 `getCommunityVoteAggregates` / `getUserVotes` / `CommunityVoteAggregate`，Task 6 `InteractionToggleResult` / `LOGIN_REQUIRED_ERROR` / `TARGET_UNAVAILABLE_ERROR` / `RATE_LIMITED_ERROR` / `INTERACTION_GENERIC_ERROR`；`getCurrentUser`、`getDb`、`EVALUATION_DIMENSIONS`、`revalidatePath`。
- Produces:
  - `submitVoteAction(input: { assistantId?: unknown; dimId?: unknown; score?: unknown }): Promise<InteractionToggleResult>`
  - `clearVoteAction(input: { assistantId?: unknown; dimId?: unknown }): Promise<InteractionToggleResult>`
  - `<VoteControl assistantId dimId initialScore authenticated />`、`<CommunityVotePanel assistantId user />`。

- [x] **Step 1: 写失败的众测投票、区块与隔离测试**

```ts
// tests/app/interaction-vote-actions.test.ts（沿用 Task 4 的内存 SQLite + vi.mock 模板）
import { submitVoteAction, clearVoteAction } from '@/app/(community)/interaction-actions'
import { getCommunityVoteAggregates, getUserVotes } from '@/lib/community-queries'

// seed: contentItems 含 published 助手 a1 与 draft 助手 a2，communityUsers 含 u1/u2
it('未登录投票返回请先登录且不写库', async () => {
  expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 4 }))
    .toMatchObject({ ok: false, message: LOGIN_REQUIRED_ERROR })
  expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
})

it('非法分数/维度与草稿助手被拒绝且返回通用文案', async () => {
  login('u1')
  for (const score of [0, 6, 2.5, '5']) {
    expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score })).ok).toBe(false)
  }
  const draft = await submitVoteAction({ assistantId: 'a2', dimId: 'decision-quality', score: 5 })
  expect(draft).toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
  expect(draft.message).not.toContain('草稿')
  expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
})

it('同一用户同助手同维度可改票不重复计票，可撤销且不触碰 assistant_scores', async () => {
  login('u1')
  expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 3 })).ok).toBe(true)
  expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 5 })).ok).toBe(true)
  login('u2')
  expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 4 })).ok).toBe(true)
  const agg = (await getCommunityVoteAggregates(db, 'a1'))['decision-quality']
  expect(agg).toMatchObject({ count: 2, mean: 4.5, distribution: [0, 0, 0, 1, 1] })
  login('u1')
  expect((await clearVoteAction({ assistantId: 'a1', dimId: 'decision-quality' })).ok).toBe(true)
  expect((await getUserVotes(db, 'u1', 'a1'))['decision-quality']).toBeUndefined()
  expect((await getCommunityVoteAggregates(db, 'a1'))['decision-quality'].count).toBe(1)
  expect(db.select().from(schema.assistantScores).all()).toHaveLength(0)
})

it('众测投票按用户限流 30 次 / 60 秒', async () => {
  login('u1')
  for (let i = 0; i < 30; i += 1) {
    await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 1 })
  }
  expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 5 }))
    .toMatchObject({ ok: false, message: RATE_LIMITED_ERROR })
})
```

```tsx
// tests/components/community-vote-panel.test.tsx + tests/lib/community-vote-isolation.test.tsx
it('众测区块显示非官方标注、均分、票数、分布与 1–5 控件，未登录见登录引导', () => {
  const html = renderToStaticMarkup(<CommunityVotePanel assistantId="a1" user={null} />)
  expect(html).toContain('社区众测 · 非官方评分')
  expect(html).toContain('决策质量')
  expect(html).toContain('href="/login"')
})

it('写入众测数据不改变官方 ScoreCard 与对比矩阵输出', () => {
  // 内存库插入 communityVotes 前后分别渲染 ScoreCard 与对比矩阵，HTML 完全一致；
  // assistant_scores 表行数与数值不变。
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/interaction-vote-actions.test.ts tests/components/community-vote-panel.test.tsx tests/lib/community-vote-isolation.test.tsx`
Expected: FAIL（`submitVoteAction` / `clearVoteAction` 与 `CommunityVotePanel` 未实现）。

- [x] **Step 3: 最小实现众测 Actions 与独立区块**

```ts
// app/(community)/interaction-actions.ts（追加导入与两个 action）
import { communityVotes, contentItems } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { parseVoteInput, parseClearVoteInput } from '@/lib/community-validation'
import { requirePublishedAssistant } from '@/lib/community-targets'

export async function submitVoteAction(input: {
  assistantId?: unknown; dimId?: unknown; score?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseVoteInput(input)
  if (!parsed.success) {
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  const db = getDb()
  const assistant = await requirePublishedAssistant(db, parsed.data.assistantId)
  if (!assistant) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  if (!consumeCommunityRateLimit('vote', user.id)) {
    return { ok: false, message: RATE_LIMITED_ERROR }
  }
  const now = Date.now()
  try {
    const existing = await db.select({ id: communityVotes.id }).from(communityVotes)
      .where(and(
        eq(communityVotes.userId, user.id),
        eq(communityVotes.assistantId, parsed.data.assistantId),
        eq(communityVotes.dimId, parsed.data.dimId),
      )).limit(1).all()
    if (existing.length > 0) {
      await db.update(communityVotes)
        .set({ score: parsed.data.score, updatedAt: now })
        .where(eq(communityVotes.id, existing[0].id)).run()
    } else {
      await db.insert(communityVotes).values({
        id: randomUUID(), userId: user.id, assistantId: parsed.data.assistantId,
        dimId: parsed.data.dimId, score: parsed.data.score, createdAt: now, updatedAt: now,
      }).run()
    }
  } catch {
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  revalidatePath(`/assistants/${assistant.slug}`)
  return { ok: true }
}

export async function clearVoteAction(input: {
  assistantId?: unknown; dimId?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseClearVoteInput(input)
  if (!parsed.success) {
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  const db = getDb()
  const assistant = await requirePublishedAssistant(db, parsed.data.assistantId)
  if (!assistant) {
    return { ok: false, message: TARGET_UNAVAILABLE_ERROR }
  }
  if (!consumeCommunityRateLimit('vote', user.id)) {
    return { ok: false, message: RATE_LIMITED_ERROR }
  }
  try {
    await db.delete(communityVotes).where(and(
      eq(communityVotes.userId, user.id),
      eq(communityVotes.assistantId, parsed.data.assistantId),
      eq(communityVotes.dimId, parsed.data.dimId),
    )).run()
  } catch {
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  revalidatePath(`/assistants/${assistant.slug}`)
  return { ok: true }
}
```

- `components/community/vote-control.tsx`（`'use client'`，使用 `useTransition` + 两个 action）：渲染 1–5 按钮（`aria-pressed`、`min-h-11`、token 类）与「撤销」按钮；失败显示 `result.message`，不抛出异常。
- `components/community/community-vote-panel.tsx`（async Server Component）：
  - 入参 `{ assistantId: string; user: CommunityUserView | null }`；经 `getDb()` 调用 `getCommunityVoteAggregates(db, assistantId)` 与 `user ? getUserVotes(db, user.id, assistantId) : {}`（异常降级空聚合）。
  - 容器使用 `rounded-panel border border-surface-border bg-surface-card`，标题旁固定徽标「社区众测 · 非官方评分」；逐维度渲染 `mean ?? '—'`、`count` 票、1–5 分布条与 `<VoteControl>`；未登录显示 `href="/login"` 登录引导，不渲染投票按钮。
- `app/assistants/[slug]/page.tsx`：在 Task 6 挂载的 `<InteractionSection>` 之后追加 `<CommunityVotePanel assistantId={profile.id} user={user} />`；不改动 `ScoreCard`、评分证据、对比矩阵与 `getAssistantBySlug`。

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/app/interaction-vote-actions.test.ts tests/components/community-vote-panel.test.tsx tests/lib/community-vote-isolation.test.tsx`
Expected: PASS（1–5 整数与合法维度、唯一 upsert、撤销、限流、草稿目标拒绝、`assistant_scores` 与官方组件输出不变）。

- [x] **Step 5: 相关回归与自检**

Run: `npm test -- tests/lib/community-isolation.test.ts tests/components/score-matrix.test.tsx tests/components/assistants-visual.test.tsx tests/lib/draft-isolation.test.ts && npm run typecheck && npm run lint`
Expected: 全绿；助手详情的官方评分区块与社区众测区块容器分离、文案明确「非官方评分」；未登录访客只读。

- [x] **Step 6: 本地提交**

```bash
git add "app/(community)/interaction-actions.ts" components/community/vote-control.tsx components/community/community-vote-panel.tsx "app/assistants/[slug]/page.tsx" tests/app/interaction-vote-actions.test.ts tests/components/community-vote-panel.test.tsx tests/lib/community-vote-isolation.test.tsx
git commit -m "feat(community): 实现独立众测投票与撤销并在助手页挂载非官方评分区块"
```

**Task 9 Self-Review:**
- [x] **目标与 tasks.md 对齐**：4.1 独立表 1–5 分、单用户单助手单维度一票、可改可撤销、票数/均值/分布；4.2 固定标注「社区众测 · 非官方评分」。
- [x] **物理隔离**：仅读写 `community_votes` 与 `getCommunityVoteAggregates`；不改 `assistant_scores`、`ScoreCard`、对比矩阵、榜单；每次写操作重校验 `getCurrentUser()` 与已发布助手。
- [x] **视觉与提交**：token 类 + `min-h-11` / `focus-ring`，无字面色值；最后一步本地 `git commit`（不推送）。

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 10: `/admin` 社区评论/话题审核动作与同页分区（task 4.3）
- [x] Task 10: `/admin` 社区评论/话题审核动作与同页分区（task 4.3）

**目标：** 在不改动管理员登录与内容审核状态机的前提下，新增评论/话题审核 Server Actions（鉴权、状态流转校验、`[community-audit]` 结构化日志），并在 `/admin` 同页追加待审/已公开最近 50 条/已隐藏分区与通过/隐藏/恢复按钮。

**对应 tasks.md 子项：** 4.3（`/admin` 审核队列扩展、评论与话题通过/隐藏/恢复与审计）

**Files:**
- Create: `app/admin/(protected)/community-actions.ts`
- Modify: `app/admin/(protected)/page.tsx`
- Create: `tests/app/admin-community-actions.test.ts`
- Create: `tests/app/admin-community-page.test.tsx`

**Interfaces:**
- Consumes: Task 2 `nextModerationStatus` / `canModerate`，Task 3 `getCommunityCommentById` / `getCommunityTopicById` / `listCommunityCommentsByStatus` / `listCommunityTopicsByStatus` / `CommunityModerationCommentView` / `CommunityModerationTopicView`，`formatCommunityDateTime`；既有 `SESSION_COOKIE`、`verifyAdminAction`、`getEnv().SESSION_SECRET`、`revalidatePath`。
- Produces: `moderateCommentAction(formData: FormData): Promise<void>`、`moderateTopicAction(formData: FormData): Promise<void>`（表单字段 `id`、`action: 'approve' | 'hide' | 'restore'`）；`/admin` 同页追加「社区评论」「社区话题」两组审核分区。

- [x] **Step 1: 写失败的审核动作与 `/admin` 分区测试**

```ts
// tests/app/admin-community-actions.test.ts（vi.mock next/headers 的 cookies、next/cache、@/lib/env、@/lib/db/client）
import { signSession, SESSION_COOKIE } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import { moderateCommentAction, moderateTopicAction } from '@/app/admin/(protected)/community-actions'

const SECRET = 'test-admin-secret-at-least-16'
// seed: communityUsers u1/u2，contentItems c1(published)，communityComments cm1(in-review)/cm2(published)/cm3(hidden)/cm4(deleted)，communityTopics tp1(in-review)/tp2(published)/tp3(hidden)/tp4(deleted)

it('无管理员 Cookie 或仅持社区 Cookie 均被拒绝，不写库不记审计', async () => {
  const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
  await moderateCommentAction(form({ id: 'cm1', action: 'approve' }))
  state.cookies.set(COMMUNITY_SESSION_COOKIE, createSession('u1', { db, now: Date.now() }))
  await moderateTopicAction(form({ id: 'tp1', action: 'approve' }))
  expect(getStatus(db, 'cm1')).toBe('in-review')
  expect(getStatus(db, 'tp1')).toBe('in-review')
  expect(spy).not.toHaveBeenCalled()
  expect(state.revalidatePath).not.toHaveBeenCalled()
  spy.mockRestore()
})

it('管理员合法流转通过/隐藏/恢复并输出 [community-audit] 结构化日志', async () => {
  state.cookies.set(SESSION_COOKIE, signSession(SECRET))
  const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
  await moderateCommentAction(form({ id: 'cm1', action: 'approve' }))
  await moderateTopicAction(form({ id: 'tp2', action: 'hide' }))
  await moderateTopicAction(form({ id: 'tp3', action: 'restore' }))
  expect(getStatus(db, 'cm1')).toBe('published')
  expect(getStatus(db, 'tp2')).toBe('hidden')
  expect(getStatus(db, 'tp3')).toBe('published')
  const logs = spy.mock.calls.filter(([tag]) => tag === '[community-audit]')
  expect(logs).toHaveLength(3)
  expect(JSON.parse(String(logs[0][1]))).toMatchObject({
    actor: 'admin', targetType: 'comment', targetId: 'cm1', action: 'approve',
  })
  expect(state.revalidatePath).toHaveBeenCalledWith('/admin')
  spy.mockRestore()
})

it('非法流转（deleted、in-review+restore、hidden+approve）与未知 id 被忽略', async () => {
  state.cookies.set(SESSION_COOKIE, signSession(SECRET))
  const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
  await moderateCommentAction(form({ id: 'cm4', action: 'restore' }))
  await moderateTopicAction(form({ id: 'tp1', action: 'restore' }))
  await moderateCommentAction(form({ id: 'cm3', action: 'approve' }))
  await moderateTopicAction(form({ id: 'missing', action: 'hide' }))
  expect(getStatus(db, 'cm4')).toBe('deleted')
  expect(getStatus(db, 'tp1')).toBe('in-review')
  expect(getStatus(db, 'cm3')).toBe('hidden')
  expect(spy).not.toHaveBeenCalled()
  spy.mockRestore()
})
```

```tsx
// tests/app/admin-community-page.test.tsx
it('/admin 同页含社区评论/话题三态分区与对应操作按钮', () => {
  // vi.mock 社区查询返回一条 in-review、一条 published、一条 hidden 样本
  const html = renderToStaticMarkup(<AdminHomePage />)
  expect(html).toContain('内容审核')
  expect(html).toContain('社区评论')
  expect(html).toContain('社区话题')
  expect(html).toContain('待审')
  expect(html).toContain('已公开')
  expect(html).toContain('已隐藏')
  expect(html).toContain('通过')
  expect(html).toContain('隐藏')
  expect(html).toContain('恢复')
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/admin-community-actions.test.ts tests/app/admin-community-page.test.tsx`
Expected: FAIL（审核 Actions 与 `/admin` 社区分区未实现）。

- [x] **Step 3: 最小实现管理员审核 Actions**

```ts
// app/admin/(protected)/community-actions.ts
'use server'

import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getEnv } from '@/lib/env'
import { getDb } from '@/lib/db/client'
import {
  canModerate,
  nextModerationStatus,
  type CommunityModerationAction,
} from '@/lib/community-status'
import { getCommunityCommentById, getCommunityTopicById } from '@/lib/community-queries'
import { communityComments, communityTopics } from '@/lib/db/schema'

async function assertAdmin(): Promise<boolean> {
  const store = await cookies()
  const { SESSION_SECRET } = getEnv()
  return verifyAdminAction(store.get(SESSION_COOKIE)?.value, SESSION_SECRET)
}

function isModerationAction(value: unknown): value is CommunityModerationAction {
  return value === 'approve' || value === 'hide' || value === 'restore'
}

async function doModerate(targetType: 'comment' | 'topic', formData: FormData): Promise<void> {
  if (!(await assertAdmin())) {
    return
  }
  const id = String(formData.get('id') ?? '')
  const action = formData.get('action')
  if (!id || !isModerationAction(action)) {
    return
  }
  const db = getDb()
  const row = targetType === 'comment'
    ? await getCommunityCommentById(db, id)
    : await getCommunityTopicById(db, id)
  if (!row) {
    return
  }
  const next = nextModerationStatus(row.status, action)
  if (!next || !canModerate(row.status, next)) {
    return
  }
  const now = Date.now()
  if (targetType === 'comment') {
    await db.update(communityComments).set({ status: next, updatedAt: now })
      .where(eq(communityComments.id, id)).run()
  } else {
    await db.update(communityTopics).set({ status: next, updatedAt: now })
      .where(eq(communityTopics.id, id)).run()
  }
  console.info('[community-audit]', JSON.stringify({
    actor: 'admin', targetType, targetId: id, action, at: new Date().toISOString(),
  }))
  revalidatePath('/admin')
  revalidatePath('/community')
}

export async function moderateCommentAction(formData: FormData): Promise<void> {
  await doModerate('comment', formData)
}

export async function moderateTopicAction(formData: FormData): Promise<void> {
  await doModerate('topic', formData)
}
```

- [x] **Step 4: 最小实现 `/admin` 同页社区审核分区**

在 `app/admin/(protected)/page.tsx` 既有「内容审核」区块之后追加两组分区，数据库异常各自降级为空列表：
- `listCommunityCommentsByStatus(db, 'in-review' | 'published' | 'hidden', 50)` 与 `listCommunityTopicsByStatus(db, ..., 50)`（`published` 取最近 50 条）。
- 每组使用 `<h2>社区评论 · 待审 / 已公开 / 已隐藏</h2>` 与 `<h2>社区话题 · …</h2>` 标题，列表项显示作者、正文/标题、`formatCommunityDateTime` 与目标链接；按状态渲染 `<form action={moderateCommentAction | moderateTopicAction}>`，hidden 字段 `id` 与 `action`：`in-review` → 通过/隐藏，`published` → 隐藏，`hidden` → 恢复；按钮 `min-h-11` + `focus-ring`。
- 不改 `app/admin/(protected)/layout.tsx` 与 `actions.ts`，不改 `content_items.status` 流转。

- [x] **Step 5: 运行测试确认通过**

Run: `npm test -- tests/app/admin-community-actions.test.ts tests/app/admin-community-page.test.tsx tests/lib/community-isolation.test.ts`
Expected: PASS（鉴权、流转白名单、审计日志、三态分区与按钮均通过；两个 Cookie 互不通用）。

- [x] **Step 6: 相关回归与本地提交**

Run: `npm run typecheck && npm run lint`
Expected: 退出码 0、无新增 lint error。

```bash
git add "app/admin/(protected)/community-actions.ts" "app/admin/(protected)/page.tsx" tests/app/admin-community-actions.test.ts tests/app/admin-community-page.test.tsx
git commit -m "feat(community): 扩展 /admin 社区评论与话题审核分区并输出审计日志"
```

**Task 10 Self-Review:**
- [x] **目标与 tasks.md 对齐**：4.3 覆盖评论与话题的通过/隐藏/恢复、三态队列（待审/已公开最近 50 条/已隐藏）与 `[community-audit]` 结构化日志。
- [x] **鉴权与流转**：两个审核 Action 入口均调 `assertAdmin`（`totalk_admin` HMAC），社区会话无效；`nextModerationStatus` 拒绝 `deleted` 与非法流转；`lib/admin-session.ts` 未改。
- [x] **视觉与提交**：`/admin` 同页分区、复用既有 token 与 `min-h-11`；最后一步本地 `git commit`（不推送）。

archived-with: 2026-12-29-community-interactions-and-publishing
---

## Task 11: 页面链路与权限回归、保护文件门禁与全量验证（tasks 5.1 + 5.2）
- [x] Task 11: 页面链路与权限回归、保护文件门禁与全量验证（tasks 5.1 + 5.2）

**目标：** 固化草稿拒写、未登录只读、隐藏不可见、众测隔离与审核流转的端到端回归；核对公共保护文件与隔离门禁；完成四条全量命令、两档视口与普通登录用户/管理员双视角复核并输出验证记录。

**对应 tasks.md 子项：** 5.1（草稿拒写、未登录只读、隐藏不可见、众测隔离、审核流转测试）、5.2（`npm test` / `typecheck` / `lint` 与双视角复核）

**Files:**
- Create: `tests/app/community-full-chain.test.tsx`（页面链路与权限组合用例）
- Create: `tests/lib/community-protection-gates.test.ts`（静态门禁：保护文件与隔离约定）
- Create: `docs/superpowers/validation/2026-12-27-community-interactions-and-publishing.md`（验证记录：命令结果、视口与双视角复核、备份提示；仅本任务新增，不修改其他既有文档）

**Interfaces:**
- Consumes: Task 1–10 的全部 Actions、查询层、页面与组件；`npm test`、`npm run typecheck`、`npm run lint`、`npm run build`、`bash scripts/backup-db.sh`。

- [x] **Step 1: 写失败的链路回归与保护门禁测试**

```tsx
// tests/app/community-full-chain.test.tsx（组合用例，沿用 renderToStaticMarkup + 内存 SQLite）
describe('社区页面链路与权限回归', () => {
  it('未登录访客只读：详情页见登录引导，发帖重定向 /login，写操作返回请先登录', async () => {
    // 访问 /wiki/[slug]、/assistants/[slug]、/reviews/[slug]、/community/[id] 均含登录引导；
    // 访问 /community/new 抛出 NEXT_REDIRECT:/login；
    // createCommentAction / submitVoteAction / createTopicAction 均返回 LOGIN_REQUIRED_ERROR。
  })

  it('草稿目标拒写且不泄露草稿存在；隐藏与已删除互动不进入公开列表与计数', async () => {
    // 评论/收藏/关注/话题关联/众测指向 non-published 目标均返回 TARGET_UNAVAILABLE_ERROR；
    // 隐藏评论与话题对非作者 404 且不计入 getCommunityContributionStats；
    // 首页与 /community 只含 published 话题。
  })

  it('众测隔离与审核流转闭环', async () => {
    // 新建评论/话题默认 in-review → /admin 通过 → 前台可见 → 隐藏 → 前台不可见 → 恢复 → 可见；
    // 众测投票前后 assistant_scores、ScoreCard、对比矩阵 HTML 不变。
  })

  it('公开页面与个人主页 HTML 不含邮箱、password_hash、token_hash', async () => {
    // 覆盖首页、/community、/community/[id]、/members/[username]（本人与他人视角）。
  })
})
```

```ts
// tests/lib/community-protection-gates.test.ts
it('公共保护文件与隔离门禁未被放宽', () => {
  // 读取 lib/admin-session.ts、lib/queries.ts 的 publishedOnly()、components/content/score-card.tsx、
  // 对比矩阵与 assistant_scores 相关查询，断言关键守卫与合法性检查仍在；
  // 断言 interaction-actions.ts 写操作入口均调用 getCurrentUser()，
  // community-actions.ts 入口均调用 assertAdmin() 并输出 [community-audit]；
  // 断言无新增运行时依赖（package.json dependencies 仅原有五项）。
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/community-full-chain.test.tsx tests/lib/community-protection-gates.test.ts`
Expected: FAIL（回归测试文件与门禁用例尚未建立）。

- [x] **Step 3: 最小修复（仅针对暴露的问题）**

按失败项回到对应 Task 的文件做最小修复，不修改公共保护文件（`lib/admin-session.ts`、`publishedOnly()`、`content_items.status` 流转、`ScoreCard`、对比矩阵、`assistant_scores`）、不改 `package.json` / 构建配置；若全部通过则记录无新增修复。

- [x] **Step 4: 运行全量测试与静态检查确认通过**

Run:
```bash
npm test && npm run typecheck && npm run lint && npm run build
```
Expected: 四条命令全部退出码 0；`npm test` 全绿无跳过红项；`npm run build` 成功（构建产物不提交）。

- [x] **Step 5: 自检——页面链路、双视角与视口复核**

- 页面链路逐项核对：进入页面 → 初始化请求 → 数据加载 → 操作提交；未登录访客只读并见登录引导，普通登录用户可评论/反应/收藏/关注/发帖/众测但不能进入 `/admin`，管理员可在 `/admin` 审核评论/话题；`totalk_community` 与 `totalk_admin` 两个 Cookie 互不通用，无普通用户权限放宽。
- 视口复核：`1280×800` 与 `375×812` 下首页（含社区热议）、`/community`、`/community/[id]`、`/members/[username]`、三类详情页众测区块与 `/admin` 分区均无横向溢出，按钮热区 `min-h-11`。
- 隐私与隔离复核：公开 HTML 与 RSC 载荷无邮箱/`password_hash`/`token_hash`；他人访问个人主页不渲染收藏/关注；众测标注「社区众测 · 非官方评分」且官方评分数值不变。
- 上线前置：执行 `bash scripts/backup-db.sh` 备份 `data/totalkai.db`，确认 `drizzle/0003_community_interactions.sql` 与 `ensureCommunityInteractionTables` 幂等落地，无 DML。

- [x] **Step 6: 本地提交**

```bash
git add tests/app/community-full-chain.test.tsx tests/lib/community-protection-gates.test.ts docs/superpowers/validation/2026-12-27-community-interactions-and-publishing.md
git commit -m "test(community): 完成页面链路与权限回归、保护文件门禁及全量验证记录"
```

**Task 11 Self-Review:**
- [x] **目标与 tasks.md 对齐**：5.1 四类隔离与审核流转用例齐备；5.2 四条命令与双视角复核均有实际结果记录，无略过红项。
- [x] **保护边界**：未改 `lib/admin-session.ts`、`publishedOnly()`、`content_items.status` 流转、官方 `ScoreCard`/对比矩阵/`assistant_scores`，未改 `package.json`，未夹带编译产物。
- [x] **提交约束**：最后一步为本地 `git commit`（不推送）；验证记录仅写实际执行结果，未执行项显式标注。


