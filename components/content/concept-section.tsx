import Link from 'next/link'
import { coverToneForIndex } from '@/components/visuals/cover-art'
import {
  CONCEPT_CATEGORIES,
  groupByCategory,
} from '@/lib/evaluation-concepts'

const CONCEPT_BAND: Record<ReturnType<typeof coverToneForIndex>, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}

/** 核心概念区块：按四类分组的紧凑卡片（名称 + 摘要），链接到知识库词条。
 *  首页罗盘与方法论页共用此组件，保证概念名称/分类/顺序同源一致。 */
export function ConceptSection() {
  const grouped = groupByCategory()
  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-display font-semibold text-ink-primary">核心概念</h2>
        <p className="mt-2 text-body-sm text-ink-secondary">
          评测集、评分量规、评测方法论与指标统计的核心定义，点击可查看完整词条。
        </p>
      </div>
      {CONCEPT_CATEGORIES.map((cat, catIndex) => (
        <div key={cat.id}>
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-ink">
            <span className={`h-2.5 w-2.5 rounded-pill ${CONCEPT_BAND[coverToneForIndex(catIndex)]}`} />
            {cat.label}
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {grouped[cat.id].map((concept) => (
              <li
                key={concept.id}
                className="relative rounded-card border border-surface-border bg-surface-card p-4 shadow-card transition-shadow hover:shadow-lift"
              >
                <Link
                  href={`/wiki/concept-${concept.id}`}
                  className="text-sm font-semibold text-ink-primary hover:text-brand-indigo hover:underline focus-ring after:absolute after:inset-0"
                >
                  {concept.name}
                </Link>
                <p className="mt-1 text-body-sm text-ink-secondary">{concept.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
