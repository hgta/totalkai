import type { Metadata } from 'next'
import Link from 'next/link'
import { EvidenceCard } from '@/components/content/evidence-card'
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
    <div>
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">评测文章</h1>
        <p className="mt-2 text-sm text-slate-600">专业评测与实测报告，按发布日期排列。</p>
      </header>

      {articles.length > 0 ? (
        <ul className="space-y-4">
          {articles.map((a) => (
            <li key={a.id} className="rounded-lg border border-slate-200 p-4">
              <Link href={`/reviews/${a.slug}`} className="block">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900 hover:underline">
                    {a.title}
                  </h2>
                  {a.publishedAt ? (
                    <time className="shrink-0 text-xs text-slate-500">
                      {formatDate(a.publishedAt)}
                    </time>
                  ) : null}
                </div>
                {a.summary ? <p className="mt-2 text-sm text-slate-600">{a.summary}</p> : null}
              </Link>
              {a.demo ? (
                <div className="mt-3">
                  <EvidenceCard demo aiGenerated />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          暂无已发布的评测文章
        </p>
      )}
    </div>
  )
}
