import Link from 'next/link'
import { CoverArt, coverToneForIndex } from '@/components/visuals/cover-art'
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

/** 核心概念区块：按四类分组的图文卡片（封面 + 分类色带 + 名称 + 摘要），链接知识库词条。
 *  首页罗盘与方法论页共用此组件，与 DataStoryCard 共用同一套封面与色带视觉语言。 */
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
      {CONCEPT_CATEGORIES.map((cat, catIndex) => {
        const tone = coverToneForIndex(catIndex)
        return (
          <div key={cat.id}>
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-ink">
              <span className={`h-2.5 w-2.5 rounded-pill ${CONCEPT_BAND[tone]}`} />
              {cat.label}
            </h3>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {grouped[cat.id].map((concept) => (
                <li
                  key={concept.id}
                  className="relative overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift"
                >
                  <div className="relative h-20 w-full overflow-hidden">
                    <CoverArt
                      seed={`concept-${concept.id}`}
                      tone={tone}
                      label={`${cat.label}封面：${concept.name}`}
                    />
                    <span className={`absolute bottom-0 left-0 inline-flex min-h-7 items-center px-3 text-xs font-semibold text-ink-inverse ${CONCEPT_BAND[tone]}`}>
                      {cat.label}
                    </span>
                  </div>
                  <div className="p-4">
                    <Link
                      href={`/wiki/concept-${concept.id}`}
                      className="text-sm font-semibold text-ink-primary hover:text-brand-indigo hover:underline focus-ring after:absolute after:inset-0"
                    >
                      {concept.name}
                    </Link>
                    <p className="mt-1 text-body-sm text-ink-secondary">{concept.summary}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
