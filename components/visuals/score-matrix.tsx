import type { JSX } from 'react'
import { BAND_STYLE, buildVisualData, visualSeriesKeys, type VisualSeries } from '@/lib/visual-data'
import { PreviewBadge } from './preview-badge'

export interface ScoreMatrixProps {
  series: VisualSeries[]
  preview: boolean
}

/** 语义对比矩阵：色阶分档 + 每行最优文字标记 + 始终输出数值文本。 */
export function ScoreMatrix({ series, preview }: ScoreMatrixProps): JSX.Element {
  const data = buildVisualData(series, { preview })
  const keys = visualSeriesKeys(data.series)

  return (
    <div className="overflow-x-auto rounded-card border border-surface-border bg-surface-card shadow-card">
      {preview ? (
        <div className="border-b border-surface-border bg-surface-subtle px-4 py-3">
          <PreviewBadge />
        </div>
      ) : null}
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-surface-border bg-surface-subtle">
            <th scope="col" className="sticky left-0 z-10 min-w-[150px] bg-surface-subtle px-4 py-3 text-left font-semibold text-ink-primary">
              评测维度
            </th>
            {data.series.map((s, i) => (
              <th key={keys[i]} scope="col" className="min-w-[120px] px-4 py-3 text-left font-semibold text-ink-primary">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.dimId} className="border-b border-surface-border last:border-b-0">
              <th scope="row" className="sticky left-0 z-10 bg-surface-card px-4 py-3 text-left font-medium text-ink-primary">
                {row.name}
              </th>
              {row.values.map((value, i) => {
                const band = row.bands[i]
                const best = row.bestIndices.includes(i)
                return (
                  <td
                    key={keys[i]}
                    className={`px-4 py-3 ${band ? BAND_STYLE[band].bg : ''}`}
                  >
                    <span className={`font-semibold ${band ? BAND_STYLE[band].text : 'text-ink-muted'}`}>
                      {value ?? '—'}
                    </span>
                    {best ? (
                      <span className="ml-2 rounded-pill bg-brand-ink px-2 py-0.5 text-xs font-medium text-ink-inverse">
                        最优
                      </span>
                    ) : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
