import { describe, expect, it } from 'vitest'
import { computeCommunityBadge } from '@/lib/community-badge'

describe('徽章档位纯函数', () => {
  it('0 贡献为新成员，1–4 为贡献者，5–19 为活跃贡献者，>=20 为资深评测员', () => {
    expect(computeCommunityBadge(0)).toEqual({ label: '新成员', level: 1, tone: 'ink' })
    for (const n of [1, 4]) {
      expect(computeCommunityBadge(n)).toEqual({ label: '贡献者', level: 2, tone: 'teal' })
    }
    for (const n of [5, 19]) {
      expect(computeCommunityBadge(n)).toEqual({ label: '活跃贡献者', level: 3, tone: 'amber' })
    }
    for (const n of [20, 100]) {
      expect(computeCommunityBadge(n)).toEqual({ label: '资深评测员', level: 4, tone: 'coral' })
    }
  })

  it('负数、NaN、Infinity 与小数按 0 或向下取整处理，不抛异常', () => {
    expect(computeCommunityBadge(-1)).toEqual(computeCommunityBadge(0))
    expect(computeCommunityBadge(Number.NaN)).toEqual(computeCommunityBadge(0))
    expect(computeCommunityBadge(Number.POSITIVE_INFINITY)).toEqual(computeCommunityBadge(0))
    expect(computeCommunityBadge(4.9)).toEqual(computeCommunityBadge(4))
    expect(computeCommunityBadge(19.9)).toEqual(computeCommunityBadge(19))
  })
})
