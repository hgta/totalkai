import type { EvaluationDimension } from '@/lib/evaluation-dimensions'

/** 评分口径卡：维度名 + 评分口径 + 证据要求。 */
export function CriteriaCard({ name, criteria, evidence }: EvaluationDimension) {
  return (
    <div className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <h3 className="text-base font-semibold text-ink-primary">{name}</h3>
      <div className="mt-3 space-y-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-brand-ink">评分口径</p>
          <p className="mt-1 text-body-sm text-ink-secondary">{criteria}</p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-brand-ink">证据要求</p>
          <p className="mt-1 text-body-sm text-ink-secondary">{evidence}</p>
        </div>
      </div>
    </div>
  )
}
