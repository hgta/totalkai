import type { JSX } from 'react'
import Link from 'next/link'
import tailwindConfig from '../../tailwind.config'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { coverToneForIndex, type CoverTone } from './cover-art'

const { brand, ink } = tailwindConfig.theme.extend.colors

const TONE_COLOR: Record<CoverTone, string> = {
  indigo: brand.indigo,
  teal: brand.teal,
  amber: brand.amber,
  coral: brand.coral,
  ink: brand.ink,
}

const CX = 300
const CY = 230
const RADIUS_X = 210
const RADIUS_Y = 155

function position(index: number, total: number): [number, number] {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / total
  return [CX + RADIUS_X * Math.cos(angle), CY + RADIUS_Y * Math.sin(angle)]
}

/** 中心「购物助手评测」放射至九维度的 SVG 关系图谱，节点链接到对应维度筛选。 */
export function DimensionMap(): JSX.Element {
  const total = EVALUATION_DIMENSIONS.length
  const desc = `购物助手评测包含以下九个维度：${EVALUATION_DIMENSIONS.map((d) => d.name).join('、')}`

  return (
    <section className="rounded-panel border border-surface-border bg-surface-card p-5 shadow-card">
      <h2 className="text-section font-semibold text-ink-primary">九维度关系图谱</h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <svg
          role="group"
          aria-labelledby="dimension-map-title dimension-map-desc"
          viewBox="0 0 600 460"
          className="w-full"
        >
          <title id="dimension-map-title">购物助手评测九维度关系图谱</title>
          <desc id="dimension-map-desc">{desc}</desc>
          {EVALUATION_DIMENSIONS.map((dim, i) => {
            const [x, y] = position(i, total)
            const color = TONE_COLOR[coverToneForIndex(i)]
            return (
              <g key={dim.id}>
                <line x1={CX} y1={CY} x2={x} y2={y} stroke={color} strokeOpacity="0.45" strokeWidth="2" />
                <a href={`/wiki?dimension=${dim.id}`} aria-label={dim.name}>
                  <rect x={x - 44} y={y - 44} width="88" height="88" fill="transparent" />
                  <rect x={x - 22} y={y - 22} width="44" height="44" rx="12" fill={color} />
                  <text
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="11"
                    fill={ink.inverse}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </text>
                </a>
              </g>
            )
          })}
          <circle cx={CX} cy={CY} r="62" fill={brand.inkDeep} />
          <text x={CX} y={CY} textAnchor="middle" dominantBaseline="middle" fontSize="14" fill={ink.inverse}>
            购物助手评测
          </text>
        </svg>
        <ol className="space-y-2 text-sm">
          {EVALUATION_DIMENSIONS.map((dim, i) => (
            <li key={dim.id} className="flex items-center gap-3 border-b border-surface-border pb-2 last:border-b-0">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-pill"
                style={{ backgroundColor: TONE_COLOR[coverToneForIndex(i)] }}
              />
              <Link href={`/wiki?dimension=${dim.id}`} className="inline-flex min-h-11 items-center font-medium text-ink-primary hover:text-brand-indigo hover:underline focus-ring">
                {dim.name}
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
