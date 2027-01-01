import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CriteriaCard } from '@/components/content/criteria-card'
import { DefinitionCard } from '@/components/content/definition-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { MarkdownContent } from '@/components/content/markdown-content'
import { InteractionSection } from '@/components/community/interaction-section'
import { AskThisPageButton } from '@/components/site-agent/ask-this-page-button'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'
import { getWikiBySlug, listWikiEntries } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  let entry
  try {
    entry = await getWikiBySlug(getDb(), slug)
  } catch {
    return { title: '词条' }
  }
  return { title: entry?.title ?? '词条', description: entry?.summary ?? undefined }
}

export default async function WikiDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  let entry
  try {
    entry = await getWikiBySlug(getDb(), slug)
  } catch {
    notFound()
  }
  if (!entry) notFound()

  // 相关词条：同维度或同场景，排除自身
  let related: Awaited<ReturnType<typeof listWikiEntries>> = []
  try {
    const all = await listWikiEntries(getDb())
    related = all
      .filter(
        (e) =>
          e.id !== entry.id &&
          (e.dimId === entry.dimId ||
            (entry.scenario && e.scenario?.includes(entry.scenario))),
      )
      .slice(0, 5)
  } catch {
    // 忽略相关词条加载失败
  }

  const dim = entry.dimId ? DIMENSION_BY_ID[entry.dimId] : undefined
  const user = await getCurrentUser()

  return (
    <article>
      <header className="mb-8">
        <Link href="/wiki" className="text-sm text-slate-500 hover:underline">
          ← 返回知识库
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">{entry.title}</h1>
        <div className="mt-3">
          <AskThisPageButton context={{ type: 'wiki', slug: entry.slug, title: entry.title }} />
        </div>
        {entry.summary ? <p className="mt-2 text-slate-600">{entry.summary}</p> : null}
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <DefinitionCard
            term={entry.term ?? entry.title}
            definition={entry.summary ?? '详见下方正文。'}
          />
          {entry.body ? (
            <section className="rounded-lg border border-slate-200 p-4">
              <MarkdownContent source={entry.body} />
            </section>
          ) : null}
        </div>

        <aside className="space-y-6">
          {dim ? <CriteriaCard {...dim} /> : null}
          <EvidenceCard
            source={entry.source ?? undefined}
            dataDate={entry.dataDate ?? undefined}
            aiGenerated={entry.aiGenerated === true}
            demo={entry.demo === true}
          />
          {related.length > 0 ? (
            <section className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-semibold text-slate-900">相关词条</h2>
              <ul className="mt-3 space-y-2">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link href={`/wiki/${r.slug}`} className="text-sm text-slate-600 hover:underline">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>

      <InteractionSection
        targetType="wiki"
        targetId={entry.id}
        slug={entry.slug}
        title={entry.title}
        summary={entry.summary}
        user={user}
      />
    </article>
  )
}
