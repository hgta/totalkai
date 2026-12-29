import tailwindConfig from '../tailwind.config'
import { EVALUATION_DIMENSIONS } from './evaluation-dimensions'

export interface VisualSeries {
  /** 真实通道填已发布助手 id，示例常量留空；用于区分重名助手。 */
  id?: string
  label: string
  scores: Record<string, number | null>
}

/** 优先以 id ?? label 作 React key，重名时以索引兜底。 */
export function visualSeriesKeys(series: VisualSeries[]): string[] {
  const counts = new Map<string, number>()
  return series.map((s, i) => {
    const base = s.id ?? s.label
    const seen = counts.get(base) ?? 0
    counts.set(base, seen + 1)
    return seen === 0 ? base : `${base}-${i}`
  })
}

export type ScoreBand = 'low' | 'mid' | 'high' | 'excellent'

export interface VisualRow {
  dimId: string
  name: string
  order: number
  values: (number | null)[]
  bands: (ScoreBand | null)[]
  bestIndices: number[]
}

export interface VisualData {
  preview: boolean
  series: VisualSeries[]
  rows: VisualRow[]
  averages: (number | undefined)[]
}

const { brand } = tailwindConfig.theme.extend.colors

export const SERIES_COLORS: readonly [string, string, string, string] = [
  brand.indigo,
  brand.teal,
  brand.amber,
  brand.coral,
]

export const BAND_COLORS: Record<ScoreBand, string> = {
  low: brand.coral,
  mid: brand.amber,
  high: brand.indigo,
  excellent: brand.teal,
}

export const BAND_STYLE: Record<ScoreBand, { text: string; bg: string }> = {
  low: { text: 'text-brand-coral', bg: 'bg-brand-coral/5' },
  mid: { text: 'text-brand-amber', bg: 'bg-brand-amber/10' },
  high: { text: 'text-brand-indigo', bg: 'bg-brand-indigo/10' },
  excellent: { text: 'text-brand-teal', bg: 'bg-brand-teal/10' },
}

/** 0–100 分档：<60 珊瑚 / 60–74 琥珀 / 75–89 靛蓝 / ≥90 青绿。 */
export function scoreBand(score: number): ScoreBand {
  if (score < 60) return 'low'
  if (score < 75) return 'mid'
  if (score < 90) return 'high'
  return 'excellent'
}

/** 将外部分值归一化为 0–100 整数；越界或非有限值视为缺失，绝不补零。 */
function normalizeScore(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) return null
  return Math.round(value)
}

/** 从查询行或示例常量构建统一视图模型，按九维度真相源输出行、色阶与每行最优项。 */
export function buildVisualData(
  series: VisualSeries[],
  { preview }: { preview: boolean },
): VisualData {
  const valuesBySeries = series.map((s) =>
    EVALUATION_DIMENSIONS.map((dim) => normalizeScore(s.scores[dim.id])),
  )

  const rows: VisualRow[] = EVALUATION_DIMENSIONS.map((dim, order) => {
    const values = valuesBySeries.map((row) => row[order])
    const bands = values.map((v) => (v == null ? null : scoreBand(v)))
    const valid = values.filter((v): v is number => v != null)
    const max = valid.length > 0 ? Math.max(...valid) : null
    const bestIndices = max == null
      ? []
      : values.flatMap((v, i) => (v === max ? [i] : []))
    return { dimId: dim.id, name: dim.name, order, values, bands, bestIndices }
  })

  const averages = valuesBySeries.map((row) => {
    const valid = row.filter((v): v is number => v != null)
    return valid.length === 0
      ? undefined
      : Math.round(valid.reduce((sum, v) => sum + v, 0) / valid.length)
  })

  return { preview, series, rows, averages }
}
