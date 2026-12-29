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
    reactions: reactionMap.get(row.id) ?? emptyReactionSummary(),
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
