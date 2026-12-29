import Link from 'next/link'
import { VoteControl } from '@/components/community/vote-control'
import type { CommunityUserView } from '@/lib/community-auth'
import {
  getCommunityVoteAggregates,
  getUserVotes,
  type CommunityVoteAggregate,
} from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

const SCORE_LABELS = [1, 2, 3, 4, 5] as const

function emptyAggregates(): Record<string, CommunityVoteAggregate> {
  const result: Record<string, CommunityVoteAggregate> = {}
  for (const dimension of EVALUATION_DIMENSIONS) {
    result[dimension.id] = {
      dimId: dimension.id,
      count: 0,
      mean: null,
      distribution: [0, 0, 0, 0, 0],
    }
  }
  return result
}

export async function CommunityVotePanel({
  assistantId,
  user,
}: {
  assistantId: string
  user: CommunityUserView | null
}) {
  let aggregates = emptyAggregates()
  let userVotes: Record<string, number> = {}
  try {
    const db = getDb()
    aggregates = await getCommunityVoteAggregates(db, assistantId)
    userVotes = user ? await getUserVotes(db, user.id, assistantId) : {}
  } catch (error) {
    console.error('读取社区众测聚合失败', error)
  }

  return (
    <section
      aria-labelledby="community-vote-heading"
      className="mt-10 rounded-panel border border-surface-border bg-surface-card p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="community-vote-heading" className="text-section font-semibold text-ink-primary">
          社区众测
        </h2>
        <span className="rounded-pill border border-surface-border bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
          社区众测 · 非官方评分
        </span>
      </div>
      <p className="mt-2 text-body-sm text-ink-muted">
        以下为社区用户自愿打分，与官方评测结论相互独立，不代表官方评分。
      </p>
      {!user ? (
        <Link
          href="/login"
          className="mt-3 inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo hover:underline focus-ring"
        >
          登录后参与众测
        </Link>
      ) : null}
      <ul className="mt-5 space-y-5">
        {EVALUATION_DIMENSIONS.map((dimension) => {
          const aggregate = aggregates[dimension.id]
          const mean = aggregate?.mean ?? '—'
          const count = aggregate?.count ?? 0
          const distribution = aggregate?.distribution ?? [0, 0, 0, 0, 0]
          return (
            <li key={dimension.id} className="border-t border-surface-border pt-4 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink-primary">{dimension.name}</span>
                <span className="text-body-sm text-ink-secondary">
                  众测均分 <span className="font-semibold text-ink-primary">{mean}</span> · {count} 票
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                {SCORE_LABELS.map((value, index) => {
                  const votes = distribution[index] ?? 0
                  const percent = count > 0 ? Math.round((votes / count) * 100) : 0
                  return (
                    <div key={value} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex h-12 w-full items-end rounded-card bg-surface-subtle">
                        <span
                          aria-label={`${value} 分 ${votes} 票`}
                          className="block w-full rounded-card bg-brand-indigo/20"
                          style={{ height: `${percent}%` }}
                        />
                      </div>
                      <span className="text-xs text-ink-muted">{value} 分</span>
                    </div>
                  )
                })}
              </div>
              {user ? (
                <div className="mt-3">
                  <VoteControl
                    assistantId={assistantId}
                    dimId={dimension.id}
                    initialScore={userVotes[dimension.id] ?? null}
                    authenticated
                  />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
