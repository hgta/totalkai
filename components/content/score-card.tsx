import { DIMENSION_BY_ID, EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantScoreView } from '@/lib/queries'
import { BAND_STYLE, scoreBand } from '@/lib/visual-data'

/** 九维度评分卡：按共享维度顺序展示分数，demo 显式标注，无评分显示空态。 */
export function ScoreCard({ scores, demo }: { scores: AssistantScoreView[]; demo: boolean }) {
  const byDim = new Map<string, AssistantScoreView>()
  for (const s of scores) {
    if (s.dimId && s.score != null) byDim.set(s.dimId, s)
  }

  // demo=true 时即使存在演示评分也显示空态，避免误发布后假分数被当成真实结论。
  const hasScores = !demo && byDim.size > 0

  return (
    <div className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-ink-primary">九维度评分</h3>
        {demo ? (
          <span className="rounded-pill bg-brand-amber/10 px-2 py-0.5 text-xs font-medium text-brand-amber">
            演示数据
          </span>
        ) : null}
      </div>

      {hasScores ? (
        <ul className="mt-4 space-y-3">
          {EVALUATION_DIMENSIONS.map((dim) => {
            const score = byDim.get(dim.id)
            const value = score?.score
            const band = value != null ? scoreBand(value) : null
            return (
              <li key={dim.id} className="border-t border-surface-border pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-ink-secondary">
                    {DIMENSION_BY_ID[dim.id]?.name ?? dim.name}
                  </span>
                  {value != null && band ? (
                    <span className={`text-sm font-semibold ${BAND_STYLE[band].text}`}>{value}</span>
                  ) : (
                    <span className="text-xs text-ink-muted">未评分</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ink-muted">口径：{dim.criteria}</p>
                {score?.evidence ? (
                  <p className="mt-1 text-xs text-ink-muted">证据：{score.evidence}</p>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-4 rounded-card border border-dashed border-surface-border bg-surface-subtle p-6 text-center text-body-sm text-ink-muted">
          待真实评测
        </p>
      )}
    </div>
  )
}
