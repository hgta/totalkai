import Link from 'next/link'
import {
  CONCEPT_CATEGORIES,
  groupByCategory,
} from '@/lib/evaluation-concepts'

/** 核心概念区块：按四类分组的紧凑卡片（名称 + 摘要），链接到知识库词条。
 *  首页罗盘与方法论页共用此组件，保证概念名称/分类/顺序同源一致。 */
export function ConceptSection() {
  const grouped = groupByCategory()
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">核心概念</h2>
        <p className="mt-2 text-sm text-slate-600">
          评测集、评分量规、评测方法论与指标统计的核心定义，点击可查看完整词条。
        </p>
      </div>
      {CONCEPT_CATEGORIES.map((cat) => (
        <div key={cat.id}>
          <h3 className="text-sm font-medium uppercase tracking-wide text-slate-500">{cat.label}</h3>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {grouped[cat.id].map((concept) => (
              <li
                key={concept.id}
                className="rounded-md border border-slate-200 px-3 py-2 transition-colors hover:border-slate-300"
              >
                <Link
                  href={`/wiki/concept-${concept.id}`}
                  className="text-sm font-semibold text-slate-900 hover:underline"
                >
                  {concept.name}
                </Link>
                <p className="mt-1 text-xs leading-5 text-slate-600">{concept.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
