import { DIMENSION_BY_ID, EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantScoreView } from '@/lib/queries'

/** 九维度评分卡：按共享维度顺序展示分数，demo 显式标注，无评分显示空态。 */
export function ScoreCard({ scores, demo }: { scores: AssistantScoreView[]; demo: boolean }) {
  const byDim = new Map<string, AssistantScoreView>()
  for (const s of scores) {
    if (s.dimId && s.score != null) byDim.set(s.dimId, s)
  }

  // demo=true 时即使存在演示评分也显示空态，避免误发布后假分数被当成真实结论。
  const hasScores = !demo && byDim.size > 0

  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-900">九维度评分</h3>
        {demo ? (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
            演示数据
          </span>
        ) : null}
      </div>

      {hasScores ? (
        <ul className="mt-4 space-y-3">
          {EVALUATION_DIMENSIONS.map((dim) => {
            const score = byDim.get(dim.id)
            return (
              <li key={dim.id} className="border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">
                    {DIMENSION_BY_ID[dim.id]?.name ?? dim.name}
                  </span>
                  {score ? (
                    <span className="text-sm font-semibold text-slate-900">{score.score}</span>
                  ) : (
                    <span className="text-xs text-slate-400">未评分</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">口径：{dim.criteria}</p>
                {score?.evidence ? (
                  <p className="mt-1 text-xs text-slate-500">证据：{score.evidence}</p>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-4 rounded-md border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          待真实评测
        </p>
      )}
    </div>
  )
}
