import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ScoreCard } from '@/components/content/score-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { CommunityVotePanel } from '@/components/community/community-vote-panel'
import { InteractionSection } from '@/components/community/interaction-section'
import { AskThisPageButton } from '@/components/site-agent/ask-this-page-button'
import { getCurrentUser } from '@/lib/community-auth'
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
  const user = await getCurrentUser()

  // 只有已发布且非演示的评分才计入真实评分卡；演示数据留草稿故不会到这里。
  const demo = profile.demo === true
  const realScores = demo ? [] : scores.filter((s) => s.dimId != null && s.score != null)
  const byDim: Record<string, number | null> = {}
  for (const s of realScores) {
    if (s.dimId) byDim[s.dimId] = s.score
  }

  return (
    <article className="space-y-6">
      <header>
        <Link href="/assistants" className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:text-brand-indigo hover:underline focus-ring">
          ← 返回助手档案库
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-display font-semibold text-ink-primary">{profile.title}</h1>
            <p className="mt-1 text-body-sm text-ink-muted">
              {profile.vendor ? `厂商：${profile.vendor}` : '厂商信息待补充'}
            </p>
          </div>
          <Link
            href="/compare"
            className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-4 text-sm font-medium text-ink-primary hover:bg-surface-subtle focus-ring"
          >
            对比助手
          </Link>
          <AskThisPageButton context={{ type: 'assistant_profile', slug: profile.slug, title: profile.title }} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {profile.capability ? (
            <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
              <h2 className="text-section font-semibold text-ink-primary">能力范围</h2>
              <p className="mt-2 text-body-sm text-ink-secondary">{profile.capability}</p>
            </section>
          ) : null}
          {profile.entryUrl ? (
            <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
              <h2 className="text-section font-semibold text-ink-primary">产品入口</h2>
              <a
                href={profile.entryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex min-h-11 items-center text-body-sm text-brand-indigo underline"
              >
                访问官网 ↗
              </a>
            </section>
          ) : null}
          {!demo && realScores.length > 0 ? (
            <DimensionRadar
              series={[{ label: profile.title, scores: byDim }]}
              title={`${profile.title} 九维度评分图`}
              preview={false}
            />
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

      <InteractionSection
        targetType="assistant_profile"
        targetId={profile.id}
        slug={profile.slug}
        title={profile.title}
        summary={profile.summary}
        user={user}
      />
      <CommunityVotePanel assistantId={profile.id} user={user} />
    </article>
  )
}
