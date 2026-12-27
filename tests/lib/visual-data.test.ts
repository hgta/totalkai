import { describe, expect, it } from 'vitest'
import tailwindConfig from '@/tailwind.config'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { buildVisualData, scoreBand, BAND_COLORS, SERIES_COLORS } from '@/lib/visual-data'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)

function series(label: string, values: (number | null)[]): VisualSeries {
  return { label, scores: Object.fromEntries(ids.map((id, i) => [id, values[i] ?? null])) }
}

describe('视觉数据视图模型', () => {
  it('分档边界 59/60/74/75/89/90 严格按 0–100 口径', () => {
    expect(scoreBand(59)).toBe('low')
    expect(scoreBand(60)).toBe('mid')
    expect(scoreBand(74)).toBe('mid')
    expect(scoreBand(75)).toBe('high')
    expect(scoreBand(89)).toBe('high')
    expect(scoreBand(90)).toBe('excellent')
  })

  it('色板仅来自 tailwind.config.ts 的 theme.extend', () => {
    const { brand } = tailwindConfig.theme.extend.colors
    expect(SERIES_COLORS).toEqual([brand.indigo, brand.teal, brand.amber, brand.coral])
    expect(BAND_COLORS).toEqual({
      low: brand.coral,
      mid: brand.amber,
      high: brand.indigo,
      excellent: brand.teal,
    })
  })

  it('按九维度顺序生成行，缺失分保留 null，最优项支持并列', () => {
    const a = series('甲', [58, 70, 80, 90, null, 60, 74, 75, 89])
    const b = series('乙', [58, 72, 80, 88, 85, null, 74, 75, 89])
    const data = buildVisualData([a, b], { preview: true })

    expect(data.preview).toBe(true)
    expect(data.rows).toHaveLength(9)
    expect(data.rows.map((r) => r.dimId)).toEqual(ids)
    expect(data.rows.map((r) => r.name)).toEqual(EVALUATION_DIMENSIONS.map((d) => d.name))
    expect(data.rows[0].values).toEqual([58, 58])
    expect(data.rows[0].bestIndices).toEqual([0, 1])
    expect(data.rows[4].values).toEqual([null, 85])
    expect(data.rows[4].bands).toEqual([null, 'high'])
    expect(data.rows[3].bestIndices).toEqual([0])
  })

  it('平均分忽略 null 且无有效分时为 undefined', () => {
    const a = series('甲', [60, 80, null, null, null, null, null, null, null])
    const b = series('乙', [null, null, null, null, null, null, null, null, null])
    expect(buildVisualData([a, b], { preview: false }).averages).toEqual([70, undefined])
  })

  it('越界分数归一化为 null，不补零', () => {
    const a = series('甲', [-1, 101, 72.6, null, null, null, null, null, null])
    expect(buildVisualData([a], { preview: false }).rows[0].values).toEqual([null])
    expect(buildVisualData([a], { preview: false }).rows[1].values).toEqual([null])
    expect(buildVisualData([a], { preview: false }).rows[2].values).toEqual([73])
  })
})
