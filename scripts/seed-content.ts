/**
 * AI 种子内容写入脚本。
 * 运行：npm run db:seed
 * 语义：固定 slug + onConflictDoNothing，重复执行不重复写入。
 * 发布边界：专业 wiki（demo=false）直接 published；演示评分/横评（demo=true）留 draft。
 */
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { eq } from 'drizzle-orm'
import { getDb, type AppDb } from '../lib/db/client'
import {
  assistantProfiles,
  assistantScores,
  contentItems,
  reviewArticles,
  wikiEntries,
  type ContentType,
  type PublishStatus,
} from '../lib/db/schema'
import {
  SEED_ASSISTANTS,
  SEED_REVIEWS,
  SEED_WIKI,
  shouldAutoPublish,
} from './seed-data'

function statusFor(entry: {
  demo: boolean
  aiGenerated: boolean
  dataDate: number
  source: string
}): PublishStatus {
  return shouldAutoPublish(entry) ? 'published' : 'draft'
}

function upsertBase(entry: {
  slug: string
  title: string
  summary: string
  source: string
  dataDate: number
  aiGenerated: boolean
  demo: boolean
}, type: ContentType, db: AppDb) {
  const now = Date.now()
  const status = statusFor(entry)

  // 已存在则跳过，保证幂等
  const existing = db
    .select({ id: contentItems.id })
    .from(contentItems)
    .where(eq(contentItems.slug, entry.slug))
    .limit(1)
    .all()

  if (existing.length > 0) return { id: existing[0].id, created: false }

  const id = randomUUID()
  db.insert(contentItems)
    .values({
      id,
      type,
      slug: entry.slug,
      title: entry.title,
      summary: entry.summary,
      source: entry.source,
      dataDate: entry.dataDate,
      aiGenerated: entry.aiGenerated,
      demo: entry.demo,
      status,
      createdAt: now,
      updatedAt: now,
      publishedAt: status === 'published' ? now : null,
    })
    .onConflictDoNothing()
    .run()

  return { id, created: true }
}

export function runSeed(db: AppDb): { created: number; skipped: number } {
  let created = 0
  let skipped = 0

  for (const w of SEED_WIKI) {
    const { id, created: isNew } = upsertBase(w, 'wiki', db)
    if (!isNew) { skipped++; continue }
    db.insert(wikiEntries)
      .values({
        contentId: id,
        dimension: w.dimension ?? null,
        method: w.method ?? null,
        scenario: w.scenario ?? null,
        term: w.term ?? null,
        body: w.body,
      })
      .onConflictDoNothing()
      .run()
    created++
  }

  for (const a of SEED_ASSISTANTS) {
    const { id, created: isNew } = upsertBase(a, 'assistant_profile', db)
    if (!isNew) { skipped++; continue }
    db.insert(assistantProfiles)
      .values({
        contentId: id,
        vendor: a.vendor,
        entryUrl: a.entryUrl,
        capability: a.capability,
        summary: a.summary,
      })
      .onConflictDoNothing()
      .run()
    for (const s of a.scores) {
      db.insert(assistantScores)
        .values({
          id: randomUUID(),
          assistantId: id,
          dimId: s.dimId,
          score: s.score,
          evidence: s.evidence,
        })
        .onConflictDoNothing()
        .run()
    }
    created++
  }

  for (const r of SEED_REVIEWS) {
    const { id, created: isNew } = upsertBase(r, 'review_article', db)
    if (!isNew) { skipped++; continue }
    db.insert(reviewArticles)
      .values({
        contentId: id,
        body: r.body,
        relatedAssistants: r.relatedAssistants,
        relatedDimensions: r.relatedDimensions,
      })
      .onConflictDoNothing()
      .run()
    created++
  }

  return { created, skipped }
}

function isDirectRun() {
  return !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
}

if (isDirectRun()) {
  const { created, skipped } = runSeed(getDb())
  console.log(`[seed] 完成：新建 ${created} 条，跳过（已存在）${skipped} 条`)
  console.log(`[seed] 说明：demo=false 的专业 wiki 已发布；demo=true 的评分/文章留草稿待审核`)
}
