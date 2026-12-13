import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ScoreCard } from '@/components/content/score-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { getDb } from '@/lib/db/client'
import { getAssistantBySlug, getScoresForAssistant } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  let profile
  try {
    profile = await getAssistantBySlug(getDb(), slug)
  } catch {
    return { title: '助手档案' }
  }
  return { title: profile?.title ?? '助手档案', description: profile?.summary ?? undefined }
}

export default async function AssistantDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  let profile
  let scores: Awaited<ReturnType<typeof getScoresForAssistant>> = []
  try {
    const db = getDb()
    profile = await getAssistantBySlug(db, slug)
    if (profile) scores = await getScoresForAssistant(db, profile.id)
  } catch {
    notFound()
  }
  if (!profile) notFound()

  // 只有已发布且非演示的评分才计入真实评分卡；演示数据留草稿故不会到这里。
  const demo = profile.demo === true

  return (
    <article>
      <header className="mb-8">
        <Link href="/assistants" className="text-sm text-slate-500 hover:underline">
          ← 返回助手档案库
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{profile.title}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {profile.vendor ? `厂商：${profile.vendor}` : '厂商信息待补充'}
            </p>
          </div>
          <Link
            href={`/compare?ids=${profile.slug}`}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            加入对比
          </Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {profile.capability ? (
            <section className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-semibold text-slate-900">能力范围</h2>
              <p className="mt-2 text-sm text-slate-600">{profile.capability}</p>
            </section>
          ) : null}
          {profile.entryUrl ? (
            <section className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-semibold text-slate-900">产品入口</h2>
              <a
                href={profile.entryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-sm text-slate-700 underline"
              >
                访问官网 ↗
              </a>
            </section>
          ) : null}
          <ScoreCard scores={scores} demo={demo} />
        </div>
        <aside>
          <EvidenceCard
            source={profile.source ?? undefined}
            dataDate={profile.dataDate ?? undefined}
            demo={demo}
          />
        </aside>
      </div>
    </article>
  )
}
