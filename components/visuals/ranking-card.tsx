import type { JSX } from 'react'
import { buildVisualData, visualSeriesKeys, type VisualSeries } from '@/lib/visual-data'
import { PreviewBadge } from './preview-badge'

export interface RankingCardProps {
  series: VisualSeries[]
  preview: boolean
}

/** 按 0–100 平均分降序的榜单卡，附最优维度文字等价物。 */
export function RankingCard({ series, preview }: RankingCardProps): JSX.Element {
  const data = buildVisualData(series, { preview })
  const keys = visualSeriesKeys(data.series)
  const ranked = data.series
    .map((s, i) => {
      const dimScores = data.rows.map((row) => ({ name: row.name, value: row.values[i] }))
      const valid = dimScores.filter((d): d is { name: string; value: number } => d.value != null)
      const best = valid.reduce<{ name: string; value: number } | null>(
        (acc, cur) => (acc == null || cur.value > acc.value ? cur : acc),
        null,
      )
      return { key: keys[i], label: s.label, average: data.averages[i], best }
    })
    .sort((a, b) => {
      if (a.average == null && b.average == null) return a.label.localeCompare(b.label, 'zh')
      if (a.average == null) return 1
      if (b.average == null) return -1
      return b.average - a.average || a.label.localeCompare(b.label, 'zh')
    })

  return (
    <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      {preview ? <PreviewBadge /> : null}
      <h3 className="mt-3 text-section font-semibold text-ink-primary">综合分榜单</h3>
      <ol className="mt-4 divide-y divide-surface-border">
        {ranked.map((item, index) => (
          <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
            <div className="flex items-center gap-3">
              <span className="flex h-8 min-w-8 items-center justify-center rounded-pill bg-brand-ink px-2 text-xs font-semibold text-ink-inverse">
                第 {index + 1} 名
              </span>
              <span className="font-semibold text-ink-primary">{item.label}</span>
            </div>
            <div className="text-right text-xs text-ink-secondary">
              <p className="text-base font-semibold text-brand-indigo">
                均分 {item.average ?? '—'}
              </p>
              <p>最优维度：{item.best ? `${item.best.name} ${item.best.value}` : '—'}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
