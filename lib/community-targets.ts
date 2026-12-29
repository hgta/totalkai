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
