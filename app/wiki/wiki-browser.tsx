'use client'

import { useMemo, useState } from 'react'
import { WikiListItem } from '@/components/content/wiki-list-item'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { filterWikiEntries, WIKI_SCENARIOS } from '@/lib/wiki-filters'
import type { WikiEntryView } from '@/lib/queries'

/** 客户端筛选：场景 tab + 维度下拉，基于服务端传入的已发布词条。 */
export function WikiBrowser({
  entries,
  initialDimension = '',
}: {
  entries: WikiEntryView[]
  initialDimension?: string
}) {
  // 默认「全部」：scenario='' 不过滤，使无场景标签的概念词条在默认视图可见
  const [scenario, setScenario] = useState<string>('')
  const [dimension, setDimension] = useState<string>(initialDimension)

  const filtered = useMemo(
    () => filterWikiEntries(entries, scenario, dimension || undefined),
    [entries, scenario, dimension],
  )

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-muted">应用场景</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setScenario('')}
              aria-pressed={scenario === ''}
              className={`min-h-11 rounded-card px-3 py-1.5 text-sm transition-colors ${
                scenario === ''
                  ? 'bg-brand-ink text-ink-inverse'
                  : 'border border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              全部场景
            </button>
            {WIKI_SCENARIOS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScenario(s)}
                aria-pressed={scenario === s}
                className={`min-h-11 rounded-card px-3 py-1.5 text-sm transition-colors ${
                  scenario === s
                    ? 'bg-brand-ink text-ink-inverse'
                    : 'border border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="wiki-dimension" className="mb-2 block text-xs font-medium uppercase tracking-wide text-ink-muted">
            评测维度
          </label>
          <select
            id="wiki-dimension"
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
            className="min-h-11 rounded-card border border-surface-border bg-surface-card px-3 py-1.5 text-sm text-ink-primary"
          >
            <option value="">全部维度</option>
            {EVALUATION_DIMENSIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mb-3 text-sm text-ink-muted">共 {filtered.length} 条词条</p>
      {filtered.length > 0 ? (
        <ul className="space-y-3">
          {filtered.map((entry) => (
            <WikiListItem key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <p className="rounded-panel border border-dashed border-surface-border p-8 text-center text-body-sm text-ink-muted">
          该筛选条件下暂无词条
        </p>
      )}
    </div>
  )
}
