import { DIMENSION_BY_ID } from './evaluation-dimensions'
import { SAMPLE_PREVIEW_SERIES } from './sample-preview'
import type { VisualSeries } from './visual-data'

export interface ChannelAssistant {
  id: string
  label: string
  demo?: boolean | null
}

export interface ChannelScoreRow {
  dimId: string | null
  score: number | null
}

export interface VisualChannel {
  preview: boolean
  series: VisualSeries[]
}

function validScore(row: ChannelScoreRow): boolean {
  return (
    row.dimId != null &&
    DIMENSION_BY_ID[row.dimId] != null &&
    typeof row.score === 'number' &&
    Number.isFinite(row.score) &&
    row.score >= 0 &&
    row.score <= 100
  )
}

/**
 * 通道判据：仅当已发布助手 ≥ 2 且存在非 demo 的已发布评分时走真实通道；
 * 否则返回强制带 PreviewBadge 的静态示例预览。调用方保证 assistants 来自 publishedOnly() 查询。
 */
export function selectVisualChannel(
  assistants: ChannelAssistant[],
  scoresById: Record<string, ChannelScoreRow[]>,
): VisualChannel {
  const realAssistants = assistants.filter((a) => a.demo !== true)
  const hasRealScore = realAssistants.some((a) => (scoresById[a.id] ?? []).some(validScore))

  if (realAssistants.length < 2 || !hasRealScore) {
    return { preview: true, series: [...SAMPLE_PREVIEW_SERIES] }
  }

  const series: VisualSeries[] = realAssistants.map((a) => {
    const scores: Record<string, number | null> = {}
    for (const dim of Object.keys(DIMENSION_BY_ID)) scores[dim] = null
    for (const row of scoresById[a.id] ?? []) {
      if (validScore(row)) scores[row.dimId!] = Math.round(row.score!)
    }
    return { id: a.id, label: a.label, scores }
  })

  return { preview: false, series }
}
