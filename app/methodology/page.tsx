import type { Metadata } from 'next'
import { ConceptSection } from '@/components/content/concept-section'
import { CriteriaCard } from '@/components/content/criteria-card'
import { DimensionMap } from '@/components/visuals/dimension-map'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

export const metadata: Metadata = {
  title: '评测方法论',
  description: '九维度评测体系的逐项评分口径与证据要求。',
}

export default function MethodologyPage() {
  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">评测方法论</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          平台的每一条评分都基于以下九个维度，逐维度给出评分口径与证据要求。
          本页口径与首页评测罗盘、助手评分卡、横向对比完全同源。
        </p>
      </header>

      <DimensionMap />

      <ol className="space-y-4">
        {EVALUATION_DIMENSIONS.map((dim, i) => (
          <li key={dim.id}>
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-ink text-xs font-medium text-ink-inverse">
                {i + 1}
              </span>
              <span className="text-sm font-medium text-ink-muted">{dim.id}</span>
            </div>
            <CriteriaCard {...dim} />
          </li>
        ))}
      </ol>

      <ConceptSection />
    </div>
  )
}
