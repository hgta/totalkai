import type { JSX } from 'react'
import tailwindConfig from '../../tailwind.config'
import { buildVisualData, SERIES_COLORS, visualSeriesKeys, type VisualSeries } from '@/lib/visual-data'
import { PreviewBadge } from './preview-badge'

export interface DimensionRadarProps {
  series: VisualSeries[]
  title: string
  preview: boolean
}

const { ink } = tailwindConfig.theme.extend.colors
const CX = 240
const CY = 210
const RADIUS = 145
const LABEL_RADIUS = 178

function pointAt(index: number, total: number, ratio: number): [number, number] {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / total
  const round = (n: number) => Math.round(n * 100) / 100
  return [round(CX + RADIUS * ratio * Math.cos(angle)), round(CY + RADIUS * ratio * Math.sin(angle))]
}

/** 将某序列按连续有效维度切分为折线段，缺失维度不生成顶点、不跨缺口连线。 */
function validRuns(values: (number | null)[]): { index: number; value: number }[][] {
  const runs: { index: number; value: number }[][] = []
  for (let i = 0; i < values.length; i++) {
    const value = values[i]
    if (value == null) continue
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1].index === i - 1) last.push({ index: i, value })
    else runs.push([{ index: i, value }])
  }
  return runs
}

/** 九维度 SVG 雷达（0–100 归一半径，最多 4 序列叠加），附数值列表等价物。 */
export function DimensionRadar({ series, title, preview }: DimensionRadarProps): JSX.Element {
  const data = buildVisualData(series, { preview })
  const shown = data.series.slice(0, 4)
  const keys = visualSeriesKeys(shown)
  const total = data.rows.length
  const desc = data.rows
    .map((row) => `${row.name}：${row.values.map((v, i) => `${shown[i]?.label ?? ''} ${v ?? '—'}`).join('，')}`)
    .join('；')

  return (
    <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      {preview ? <PreviewBadge /> : null}
      <h3 className="mt-3 text-section font-semibold text-ink-primary">{title}</h3>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <svg role="img" aria-label={title} viewBox="0 0 480 440" className="w-full max-w-md">
          <title>{title}</title>
          <desc>{desc}</desc>
          {[0.25, 0.5, 0.75, 1].map((ratio) => (
            <polygon
              key={ratio}
              fill="none"
              stroke={ink.muted}
              strokeOpacity="0.35"
              points={data.rows.map((_, i) => pointAt(i, total, ratio).join(',')).join(' ')}
            />
          ))}
          {data.rows.map((row, i) => {
            const [x, y] = pointAt(i, total, 1)
            const [lx, ly] = pointAt(i, total, LABEL_RADIUS / RADIUS)
            return (
              <g key={row.dimId}>
                <line x1={CX} y1={CY} x2={x} y2={y} stroke={ink.muted} strokeOpacity="0.35" />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="11"
                  fill={ink.secondary}
                >
                  {row.name}
                </text>
              </g>
            )
          })}
          {shown.map((s, si) => {
            const values = data.rows.map((row) => row.values[si])
            const color = SERIES_COLORS[si]
            return (
              <g key={keys[si]}>
                {validRuns(values).map((run, ri) =>
                  run.length === 1 ? (
                    <circle
                      key={ri}
                      cx={pointAt(run[0].index, total, run[0].value / 100)[0]}
                      cy={pointAt(run[0].index, total, run[0].value / 100)[1]}
                      r="3"
                      fill={color}
                    />
                  ) : (
                    <polyline
                      key={ri}
                      fill="none"
                      stroke={color}
                      strokeWidth="2.5"
                      points={run.map((p) => pointAt(p.index, total, p.value / 100).join(',')).join(' ')}
                    />
                  ),
                )}
                {values.flatMap((v, i) => v == null
                  ? [<circle
                      key={`missing-${i}`}
                      cx={pointAt(i, total, 1)[0]}
                      cy={pointAt(i, total, 1)[1]}
                      r="4"
                      fill="none"
                      stroke={color}
                      strokeWidth="1.5"
                      strokeOpacity="0.7"
                    />]
                  : [])}
              </g>
            )
          })}
        </svg>
        <div className="space-y-4">
          <ul className="flex flex-wrap gap-3">
            {shown.map((s, si) => (
              <li key={keys[si]} className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                <span
                  className="inline-block h-3 w-3 rounded-pill"
                  style={{ backgroundColor: SERIES_COLORS[si] }}
                />
                {s.label}
              </li>
            ))}
            {shown.some((_, si) => data.rows.some((row) => row.values[si] == null)) ? (
              <li className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                <span className="inline-block h-3 w-3 rounded-pill border border-ink-secondary" />
                未评分 / 缺失
              </li>
            ) : null}
          </ul>
          <ul className="divide-y divide-surface-border text-sm">
            {data.rows.map((row) => (
              <li key={row.dimId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium text-ink-primary">{row.name}</span>
                <span className="text-ink-secondary">
                  {shown.map((s, si) => `${s.label} ${row.values[si] ?? '—'}`).join(' / ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
