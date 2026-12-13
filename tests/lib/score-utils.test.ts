import { describe, expect, it } from 'vitest'
import { computeAverageScore } from '@/lib/score-utils'
import type { AssistantScoreView } from '@/lib/queries'

function score(dimId: string, value: number): AssistantScoreView {
  return { id: dimId, assistantId: 'a1', dimId, score: value, evidence: '' }
}

describe('综合分计算', () => {
  it('无评分返回 undefined', () => {
    expect(computeAverageScore([])).toBeUndefined()
  })

  it('按有效分数求平均并四舍五入', () => {
    expect(computeAverageScore([score('a', 80), score('b', 90)])).toBe(85)
  })

  it('忽略无分数或超出范围的记录', () => {
    const scores = [
      score('a', 80),
      { ...score('b', 0), score: null },
      { ...score('c', 1), score: 150 },
      { ...score('d', 1), score: -5 },
    ]
    expect(computeAverageScore(scores)).toBe(80)
  })

  it('空值导致的平均也正确取整', () => {
    expect(computeAverageScore([score('a', 70), score('b', 71), score('c', 72)])).toBe(71)
  })
})
