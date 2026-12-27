import { describe, expect, it } from 'vitest'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { selectVisualChannel } from '@/lib/visual-channel'
import type { ChannelAssistant, ChannelScoreRow } from '@/lib/visual-channel'

const dimId = EVALUATION_DIMENSIONS[0].id
const published: ChannelAssistant[] = [
  { id: 'a1', label: '已发布助手甲', demo: false },
  { id: 'a2', label: '已发布助手乙', demo: false },
]
const realScores: Record<string, ChannelScoreRow[]> = {
  a1: [{ dimId, score: 82 }],
  a2: [{ dimId, score: 74 }],
}

describe('真实/示例通道选择', () => {
  it('已发布助手 ≥ 2 且存在非 demo 已发布评分时走真实通道', () => {
    const channel = selectVisualChannel(published, realScores)
    expect(channel.preview).toBe(false)
    expect(channel.series.map((s) => s.label)).toEqual(['已发布助手甲', '已发布助手乙'])
    expect(channel.series[0].scores[dimId]).toBe(82)
  })

  it('真实通道序列携带已发布助手 id，示例序列不携带 id', () => {
    const channel = selectVisualChannel(published, realScores)
    expect(channel.series.map((s) => s.id)).toEqual(['a1', 'a2'])
    expect(SAMPLE_PREVIEW_SERIES.every((s) => s.id == null)).toBe(true)
  })

  it('已发布助手不足 2 个时走示例通道', () => {
    const channel = selectVisualChannel([published[0]], { a1: realScores.a1 })
    expect(channel.preview).toBe(true)
    expect(channel.series).toEqual(SAMPLE_PREVIEW_SERIES)
  })

  it('只有 demo 评分时走示例通道，不把 demo 分当真实结论', () => {
    const demoAssistants: ChannelAssistant[] = [
      { id: 'd1', label: '演示助手一', demo: true },
      { id: 'd2', label: '演示助手二', demo: true },
    ]
    const demoScores: Record<string, ChannelScoreRow[]> = {
      d1: [{ dimId, score: 77 }],
      d2: [{ dimId, score: 81 }],
    }
    const channel = selectVisualChannel(demoAssistants, demoScores)
    expect(channel.preview).toBe(true)
    expect(channel.series).toEqual(SAMPLE_PREVIEW_SERIES)
  })

  it('真实通道排除 demo 助手的分数，缺失维度保留 null', () => {
    const mixed: ChannelAssistant[] = [...published, { id: 'd1', label: '演示助手一', demo: true }]
    const mixedScores = { ...realScores, d1: [{ dimId, score: 99 }] }
    const channel = selectVisualChannel(mixed, mixedScores)
    expect(channel.preview).toBe(false)
    expect(channel.series).toHaveLength(2)
    expect(channel.series[0].scores[EVALUATION_DIMENSIONS[1].id]).toBeNull()
  })
})
