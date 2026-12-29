'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import {
  communityBookmarks,
  communityComments,
  communityFollows,
  communityReactions,
  communityTopics,
  communityVotes,
  contentItems,
} from '@/lib/db/schema'
import { publishedOnly } from '@/lib/queries'
import { getCurrentUser } from '@/lib/community-auth'
import {
  countAssistantFollowers,
  countTopicFollowers,
  getReactionSummaries,
} from '@/lib/community-queries'
import { checkCommunityContent } from '@/lib/community-moderation'
import { canAuthorDeleteCommunityContent } from '@/lib/community-status'
import {
  requirePublishedAssistant,
  requirePublishedComment,
  requirePublishedContent,
  requirePublishedTopic,
} from '@/lib/community-targets'
import {
  consumeCommunityRateLimit,
  parseBookmarkInput,
  parseClearVoteInput,
  parseCommentIdInput,
  parseCommentInput,
  parseEditCommentInput,
  parseFollowInput,
  parseReactionInput,
  parseTopicInput,
  parseVoteInput,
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

export async function submitVoteAction(input: {
  assistantId?: unknown
  dimId?: unknown
  score?: unknown
}): Promise<InteractionToggleResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  // parseVoteInput 会把数字字符串强转为 number；投票 Action 仅接受数字分数。
  if (typeof input.score !== 'number') {
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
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
    const existing = db
      .select({ id: communityVotes.id })
      .from(communityVotes)
      .where(and(
        eq(communityVotes.userId, user.id),
        eq(communityVotes.assistantId, parsed.data.assistantId),
        eq(communityVotes.dimId, parsed.data.dimId),
      ))
      .limit(1)
      .all()
    if (existing[0]) {
      db.update(communityVotes)
        .set({ score: parsed.data.score, updatedAt: now })
        .where(eq(communityVotes.id, existing[0].id))
        .run()
    } else {
      db.insert(communityVotes).values({
        id: randomUUID(),
        userId: user.id,
        assistantId: parsed.data.assistantId,
        dimId: parsed.data.dimId,
        score: parsed.data.score,
        createdAt: now,
        updatedAt: now,
      }).run()
    }
  } catch (error) {
    console.error('提交众测投票失败', error)
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  revalidatePath(`/assistants/${assistant.slug}`)
  return { ok: true }
}

export async function clearVoteAction(input: {
  assistantId?: unknown
  dimId?: unknown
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
    db.delete(communityVotes)
      .where(and(
        eq(communityVotes.userId, user.id),
        eq(communityVotes.assistantId, parsed.data.assistantId),
        eq(communityVotes.dimId, parsed.data.dimId),
      ))
      .run()
  } catch (error) {
    console.error('撤销众测投票失败', error)
    return { ok: false, message: INTERACTION_GENERIC_ERROR }
  }
  revalidatePath(`/assistants/${assistant.slug}`)
  return { ok: true }
}
