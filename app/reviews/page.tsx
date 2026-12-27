import type { Metadata } from 'next'
import { EditorialCard } from '@/components/content/editorial-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { EmptyState } from '@/components/empty-state'
import { getDb } from '@/lib/db/client'
import { listReviewArticles } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '评测文章',
  description: '中文 AI 购物助手的专业评测文章与实测报告。',
}

function formatDate(ts?: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default async function ReviewsPage() {
  let articles: Awaited<ReturnType<typeof listReviewArticles>> = []
  try {
    articles = await listReviewArticles(getDb())
  } catch {
    // 降级为空列表
  }

  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">评测文章</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">专业评测与实测报告，按发布日期排列。</p>
      </header>

      {articles.length > 0 ? (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => (
            <li key={a.id} className="space-y-3">
              <EditorialCard
                href={`/reviews/${a.slug}`}
                title={a.title}
                summary={a.summary}
                category="评测文章"
                meta={
                  a.publishedAt ? (
                    <time dateTime={new Date(a.publishedAt).toISOString()}>
                      {formatDate(a.publishedAt)}
                    </time>
                  ) : undefined
                }
                seed={`review-${a.slug}`}
                tone="coral"
              />
              {a.demo ? (
                <div className="mt-3">
                  <EvidenceCard demo aiGenerated />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="暂无已发布的评测文章" />
      )}
    </div>
  )
}
