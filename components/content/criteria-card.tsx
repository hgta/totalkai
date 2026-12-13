import type { EvaluationDimension } from '@/lib/evaluation-dimensions'

/** 评分口径卡：维度名 + 评分口径 + 证据要求。 */
export function CriteriaCard({ name, criteria, evidence }: EvaluationDimension) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <h3 className="text-base font-semibold text-slate-900">{name}</h3>
      <div className="mt-3 space-y-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">评分口径</p>
          <p className="mt-1 text-sm text-slate-700">{criteria}</p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">证据要求</p>
          <p className="mt-1 text-sm text-slate-700">{evidence}</p>
        </div>
      </div>
    </div>
  )
}
