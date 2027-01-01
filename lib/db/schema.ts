import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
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

/** Agent 评测模型连接：ownerUserId 为空表示管理员创建的平台共享连接，仅存加密后的密钥。 */
export const agentModelConnections = sqliteTable(
  'agent_model_connections',
  {
    id: text('id').primaryKey(),
    ownerUserId: text('owner_user_id').references(() => communityUsers.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    providerType: text('provider_type').$type<'volcengine' | 'openai-compatible'>().notNull(),
    baseUrl: text('base_url').notNull(),
    modelId: text('model_id').notNull(),
    apiKeyCipher: text('api_key_cipher').notNull(),
    apiKeyMask: text('api_key_mask').notNull(),
    status: text('status').$type<'active' | 'error'>().notNull().default('active'),
    lastCheckedAt: integer('last_checked_at'),
    lastError: text('last_error'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('agent_model_connections_owner_created_idx').on(t.ownerUserId, t.createdAt),
  ],
)

/** Agent 评测运行记录：connectionId 不设外键，连接删除后仍保留历史并靠 connectionName 展示。 */
export const agentEvalRuns = sqliteTable(
  'agent_eval_runs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => communityUsers.id, { onDelete: 'cascade' }),
    connectionId: text('connection_id').notNull(),
    connectionName: text('connection_name').notNull(),
    scoringMode: text('scoring_mode').$type<'keyword' | 'llm-judge'>().notNull(),
    status: text('status').$type<'completed' | 'failed'>().notNull(),
    total: integer('total').notNull(),
    completed: integer('completed').notNull(),
    failed: integer('failed').notNull(),
    passRate: integer('pass_rate').notNull(),
    averageScore: real('average_score').notNull(),
    totalDurationMs: integer('total_duration_ms').notNull(),
    totalTokens: integer('total_tokens').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('agent_eval_runs_user_created_idx').on(t.userId, t.createdAt),
  ],
)

/** Agent 评测逐条明细：score 为 null 表示 unscored，运行删除时级联删除。 */
export const agentEvalRunItems = sqliteTable(
  'agent_eval_run_items',
  {
    id: text('id').primaryKey(),
    runId: text('run_id').notNull().references(() => agentEvalRuns.id, { onDelete: 'cascade' }),
    caseIndex: integer('case_index').notNull(),
    title: text('title').notNull(),
    prompt: text('prompt').notNull(),
    modelOutput: text('model_output').notNull(),
    score: real('score'),
    passed: integer('passed').notNull().default(0),
    reason: text('reason'),
    error: text('error'),
    durationMs: integer('duration_ms').notNull(),
    promptTokens: integer('prompt_tokens').notNull(),
    completionTokens: integer('completion_tokens').notNull(),
  },
  (t) => [
    index('agent_eval_run_items_run_case_idx').on(t.runId, t.caseIndex),
  ],
)

export type AgentModelConnectionRow = InferSelectModel<typeof agentModelConnections>
export type AgentEvalRunRow = InferSelectModel<typeof agentEvalRuns>
export type AgentEvalRunItemRow = InferSelectModel<typeof agentEvalRunItems>
