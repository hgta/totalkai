import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EvidenceCard } from '@/components/content/evidence-card'
import { MarkdownContent } from '@/components/content/markdown-content'
import { InteractionSection } from '@/components/community/interaction-section'
import { AskThisPageButton } from '@/components/site-agent/ask-this-page-button'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'
import { getPublishedBySlug, getReviewBySlug } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  let article
  try {
    article = await getReviewBySlug(getDb(), slug)
  } catch {
    return { title: '评测文章' }
  }
  return { title: article?.title ?? '评测文章', description: article?.summary ?? undefined }
}

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  let article
  try {
    article = await getReviewBySlug(getDb(), slug)
  } catch {
    notFound()
  }
  if (!article) notFound()
  const user = await getCurrentUser()

  // 关联助手：检查 slug 是否确为已发布档案
  let relatedAssistants: { slug: string; title: string }[] = []
  try {
    const db = getDb()
    relatedAssistants = await Promise.all(
      (article.relatedAssistants ?? []).map(async (s) => {
        const item = await getPublishedBySlug(db, s)
        return item ? { slug: item.slug, title: item.title } : null
      }),
    ).then((items) => items.filter((i): i is { slug: string; title: string } => Boolean(i)))
  } catch {
    // 忽略关联加载失败
  }

  return (
    <article>
      <header className="mb-8">
        <Link href="/reviews" className="text-sm text-slate-500 hover:underline">
          ← 返回评测文章
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">{article.title}</h1>
        <div className="mt-3">
          <AskThisPageButton context={{ type: 'review_article', slug: article.slug, title: article.title }} />
        </div>
        {article.summary ? <p className="mt-2 text-slate-600">{article.summary}</p> : null}
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {article.body ? (
            <section className="rounded-lg border border-slate-200 p-6">
              <MarkdownContent source={article.body} />
            </section>
          ) : null}
        </div>
        <aside className="space-y-6">
          <EvidenceCard
            source={article.source ?? undefined}
            dataDate={article.dataDate ?? undefined}
            demo={article.demo === true}
            aiGenerated
          />

          {relatedAssistants.length > 0 ? (
            <section className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-semibold text-slate-900">相关助手</h2>
              <ul className="mt-3 space-y-2">
                {relatedAssistants.map((a) => (
                  <li key={a.slug}>
                    <Link
                      href={`/assistants/${a.slug}`}
                      className="text-sm text-slate-600 hover:underline"
                    >
                      {a.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {article.relatedDimensions && article.relatedDimensions.length > 0 ? (
            <section className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-semibold text-slate-900">相关维度</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {article.relatedDimensions.map((dimId) => (
                  <Link
                    key={dimId}
                    href={`/wiki?dimension=${encodeURIComponent(dimId)}`}
                    className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-600 hover:bg-slate-200"
                  >
                    {DIMENSION_BY_ID[dimId]?.name ?? dimId}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      <InteractionSection
        targetType="review_article"
        targetId={article.id}
        slug={article.slug}
        title={article.title}
        summary={article.summary}
        user={user}
      />
    </article>
  )
}
