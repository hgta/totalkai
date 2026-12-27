import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { InferSelectModel } from 'drizzle-orm'

/** 内容类型。后续 change 新增内容类型时需在此登记。 */
export const CONTENT_TYPES = ['wiki', 'assistant_profile', 'review_article'] as const
export type ContentType = (typeof CONTENT_TYPES)[number]

/** 发布状态。仅 published 对前台可见。 */
export const PUBLISH_STATUSES = ['draft', 'in-review', 'published'] as const
export type PublishStatus = (typeof PUBLISH_STATUSES)[number]

/**
 * 内容公共基表。各内容类型的专属字段放在独立扩展表中，
 * 通过 content_id 关联本表 id，以便 slug 唯一校验、
 * 审核后台统一列表与 sitemap 跨类型生成都能统一查询。
 */
export const contentItems = sqliteTable(
  'content_items',
  {
    id: text('id').primaryKey(),
    type: text('type').$type<ContentType>().notNull(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    status: text('status').$type<PublishStatus>().notNull().default('draft'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    publishedAt: integer('published_at'),
    // 结构化元数据：均为可空，避免影响既有记录与查询。
    summary: text('summary'),
    tags: text('tags', { mode: 'json' }).$type<string[]>(),
    source: text('source'),
    dataDate: integer('data_date'),
    aiGenerated: integer('ai_generated', { mode: 'boolean' }),
    demo: integer('demo', { mode: 'boolean' }),
  },
  (t) => [
    uniqueIndex('content_items_slug_unique').on(t.slug),
    index('content_items_type_status_idx').on(t.type, t.status),
  ],
)

/** 内容条目的行类型，供 sitemap 等跨类型场景复用。 */
export type ContentItem = InferSelectModel<typeof contentItems>

/** 评测知识库词条：四维标签（维度/方法/场景/术语）+ Markdown 正文。 */
export const wikiEntries = sqliteTable('wiki_entries', {
  contentId: text('content_id')
    .primaryKey()
    .references(() => contentItems.id),
  dimension: text('dimension'),
  method: text('method'),
  scenario: text('scenario'),
  term: text('term'),
  body: text('body'),
})

/** 助手档案：厂商、入口、能力范围等客观信息。 */
export const assistantProfiles = sqliteTable('assistant_profiles', {
  contentId: text('content_id')
    .primaryKey()
    .references(() => contentItems.id),
  vendor: text('vendor'),
  entryUrl: text('entry_url'),
  capability: text('capability'),
  summary: text('summary'),
})

/** 评测文章：正文与关联的助手、维度（存 slug / dim id 数组）。 */
export const reviewArticles = sqliteTable('review_articles', {
  contentId: text('content_id')
    .primaryKey()
    .references(() => contentItems.id),
  body: text('body'),
  relatedAssistants: text('related_assistants', { mode: 'json' }).$type<string[]>(),
  relatedDimensions: text('related_dimensions', { mode: 'json' }).$type<string[]>(),
})

/** 助手九维度评分：一维一行，dim_id 引用共享维度常量。 */
export const assistantScores = sqliteTable(
  'assistant_scores',
  {
    id: text('id').primaryKey(),
    assistantId: text('assistant_id').references(() => assistantProfiles.contentId),
    dimId: text('dim_id'),
    score: integer('score'),
    evidence: text('evidence'),
  },
  (t) => [
    uniqueIndex('assistant_scores_assistant_dim_unique').on(t.assistantId, t.dimId),
  ],
)

export const COMMUNITY_USER_STATUSES = ['active', 'disabled'] as const
export type CommunityUserStatus = (typeof COMMUNITY_USER_STATUSES)[number]

/** 社区用户：邮箱与用户名唯一，密码仅存 scrypt 哈希，不参与公开内容查询。 */
export const communityUsers = sqliteTable(
  'community_users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    username: text('username').notNull(),
    nickname: text('nickname').notNull(),
    passwordHash: text('password_hash').notNull(),
    avatarSeed: text('avatar_seed').notNull(),
    bio: text('bio').notNull().default(''),
    status: text('status').$type<CommunityUserStatus>().notNull().default('active'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('community_users_email_unique').on(t.email),
    uniqueIndex('community_users_username_unique').on(t.username),
  ],
)

/** 社区会话：只存 token 的 SHA-256 哈希，外键级联删除。 */
export const communitySessions = sqliteTable(
  'community_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => communityUsers.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('community_sessions_user_idx').on(t.userId),
    index('community_sessions_expires_idx').on(t.expiresAt),
  ],
)

export type CommunityUserRow = InferSelectModel<typeof communityUsers>
export type CommunitySessionRow = InferSelectModel<typeof communitySessions>
