import { and, desc, eq, ne } from 'drizzle-orm'
import type { AppDb } from './db/client'
import {
  assistantProfiles,
  assistantScores,
  contentItems,
  reviewArticles,
  wikiEntries,
  type ContentType,
} from './db/schema'

/**
 * 前台数据访问的唯一入口条件。
 * 所有前台查询必须经过它，避免未审核内容被读到。
 */
export function publishedOnly() {
  return eq(contentItems.status, 'published')
}

export async function listPublishedContent(db: AppDb, type?: ContentType) {
  return db
    .select()
    .from(contentItems)
    .where(type ? and(publishedOnly(), eq(contentItems.type, type)) : publishedOnly())
    .all()
}

export async function getPublishedBySlug(db: AppDb, slug: string) {
  const rows = await db
    .select()
    .from(contentItems)
    .where(and(publishedOnly(), eq(contentItems.slug, slug)))
    .limit(1)
    .all()
  return rows[0]
}

/** 供 sitemap 使用：仅已发布内容。 */
export async function getAllPublishedContent(db: AppDb) {
  return db.select().from(contentItems).where(publishedOnly()).all()
}

/**
 * Admin 审核队列：列出所有非发布内容（draft / in-review）。
 * 这是 admin 专属入口，不走 publishedOnly。
 */
export async function listPendingContent(db: AppDb) {
  return db
    .select()
    .from(contentItems)
    .where(ne(contentItems.status, 'published'))
    .orderBy(desc(contentItems.createdAt))
    .all()
}

/** Admin 按 id 取任意状态内容（含草稿），用于审核详情。 */
export async function getContentById(db: AppDb, id: string) {
  const rows = await db
    .select()
    .from(contentItems)
    .where(eq(contentItems.id, id))
    .limit(1)
    .all()
  return rows[0]
}

/** 基表字段 + wiki 扩展字段的联合视图。 */
export interface WikiEntryView {
  id: string
  type: ContentType
  slug: string
  title: string
  status: string
  summary: string | null
  tags: string[] | null
  source: string | null
  dataDate: number | null
  aiGenerated: boolean | null
  demo: boolean | null
  dimId: string | null
  method: string | null
  scenario: string | null
  term: string | null
  body: string | null
}

/** 基表字段 + 助手扩展字段的联合视图。 */
export interface AssistantProfileView {
  id: string
  slug: string
  title: string
  vendor: string | null
  entryUrl: string | null
  capability: string | null
  summary: string | null
  source: string | null
  dataDate: number | null
  demo: boolean | null
}

/** 基表字段 + 文章扩展字段的联合视图。 */
export interface ReviewArticleView {
  id: string
  slug: string
  title: string
  summary: string | null
  source: string | null
  dataDate: number | null
  demo: boolean | null
  publishedAt: number | null
  body: string | null
  relatedAssistants: string[] | null
  relatedDimensions: string[] | null
}

/** 单个助手的单维度评分。 */
export interface AssistantScoreView {
  id: string
  assistantId: string | null
  dimId: string | null
  score: number | null
  evidence: string | null
}

export async function listWikiEntries(db: AppDb): Promise<WikiEntryView[]> {
  return db
    .select({
      id: contentItems.id,
      type: contentItems.type,
      slug: contentItems.slug,
      title: contentItems.title,
      status: contentItems.status,
      summary: contentItems.summary,
      tags: contentItems.tags,
      source: contentItems.source,
      dataDate: contentItems.dataDate,
      aiGenerated: contentItems.aiGenerated,
      demo: contentItems.demo,
      dimId: wikiEntries.dimension,
      method: wikiEntries.method,
      scenario: wikiEntries.scenario,
      term: wikiEntries.term,
      body: wikiEntries.body,
    })
    .from(contentItems)
    .leftJoin(wikiEntries, eq(wikiEntries.contentId, contentItems.id))
    .where(and(publishedOnly(), eq(contentItems.type, 'wiki')))
    .all()
}

export async function getWikiBySlug(db: AppDb, slug: string): Promise<WikiEntryView | undefined> {
  const rows = await db
    .select({
      id: contentItems.id,
      type: contentItems.type,
      slug: contentItems.slug,
      title: contentItems.title,
      status: contentItems.status,
      summary: contentItems.summary,
      tags: contentItems.tags,
      source: contentItems.source,
      dataDate: contentItems.dataDate,
      aiGenerated: contentItems.aiGenerated,
      demo: contentItems.demo,
      dimId: wikiEntries.dimension,
      method: wikiEntries.method,
      scenario: wikiEntries.scenario,
      term: wikiEntries.term,
      body: wikiEntries.body,
    })
    .from(contentItems)
    .leftJoin(wikiEntries, eq(wikiEntries.contentId, contentItems.id))
    .where(and(publishedOnly(), eq(contentItems.type, 'wiki'), eq(contentItems.slug, slug)))
    .limit(1)
    .all()
  return rows[0]
}

export async function listAssistantProfiles(db: AppDb): Promise<AssistantProfileView[]> {
  return db
    .select({
      id: contentItems.id,
      slug: contentItems.slug,
      title: contentItems.title,
      vendor: assistantProfiles.vendor,
      entryUrl: assistantProfiles.entryUrl,
      capability: assistantProfiles.capability,
      summary: assistantProfiles.summary,
      source: contentItems.source,
      dataDate: contentItems.dataDate,
      demo: contentItems.demo,
    })
    .from(contentItems)
    .leftJoin(assistantProfiles, eq(assistantProfiles.contentId, contentItems.id))
    .where(and(publishedOnly(), eq(contentItems.type, 'assistant_profile')))
    .all()
}

export async function getAssistantBySlug(
  db: AppDb,
  slug: string,
): Promise<AssistantProfileView | undefined> {
  const rows = await db
    .select({
      id: contentItems.id,
      slug: contentItems.slug,
      title: contentItems.title,
      vendor: assistantProfiles.vendor,
      entryUrl: assistantProfiles.entryUrl,
      capability: assistantProfiles.capability,
      summary: assistantProfiles.summary,
      source: contentItems.source,
      dataDate: contentItems.dataDate,
      demo: contentItems.demo,
    })
    .from(contentItems)
    .leftJoin(assistantProfiles, eq(assistantProfiles.contentId, contentItems.id))
    .where(
      and(publishedOnly(), eq(contentItems.type, 'assistant_profile'), eq(contentItems.slug, slug)),
    )
    .limit(1)
    .all()
  return rows[0]
}

export async function getScoresForAssistant(
  db: AppDb,
  contentId: string,
): Promise<AssistantScoreView[]> {
  return db
    .select({
      id: assistantScores.id,
      assistantId: assistantScores.assistantId,
      dimId: assistantScores.dimId,
      score: assistantScores.score,
      evidence: assistantScores.evidence,
    })
    .from(assistantScores)
    .where(eq(assistantScores.assistantId, contentId))
    .all()
}

export async function listReviewArticles(db: AppDb): Promise<ReviewArticleView[]> {
  return db
    .select({
      id: contentItems.id,
      slug: contentItems.slug,
      title: contentItems.title,
      summary: contentItems.summary,
      source: contentItems.source,
      dataDate: contentItems.dataDate,
      demo: contentItems.demo,
      publishedAt: contentItems.publishedAt,
      body: reviewArticles.body,
      relatedAssistants: reviewArticles.relatedAssistants,
      relatedDimensions: reviewArticles.relatedDimensions,
    })
    .from(contentItems)
    .leftJoin(reviewArticles, eq(reviewArticles.contentId, contentItems.id))
    .where(and(publishedOnly(), eq(contentItems.type, 'review_article')))
    .orderBy(desc(contentItems.publishedAt))
    .all()
}

export async function getReviewBySlug(db: AppDb, slug: string): Promise<ReviewArticleView | undefined> {
  const rows = await db
    .select({
      id: contentItems.id,
      slug: contentItems.slug,
      title: contentItems.title,
      summary: contentItems.summary,
      source: contentItems.source,
      dataDate: contentItems.dataDate,
      demo: contentItems.demo,
      publishedAt: contentItems.publishedAt,
      body: reviewArticles.body,
      relatedAssistants: reviewArticles.relatedAssistants,
      relatedDimensions: reviewArticles.relatedDimensions,
    })
    .from(contentItems)
    .leftJoin(reviewArticles, eq(reviewArticles.contentId, contentItems.id))
    .where(
      and(publishedOnly(), eq(contentItems.type, 'review_article'), eq(contentItems.slug, slug)),
    )
    .limit(1)
    .all()
  return rows[0]
}
