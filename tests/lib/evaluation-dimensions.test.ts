import { describe, expect, it } from 'vitest'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

describe('九维度单一真相源', () => {
  it('恰好包含 9 个维度', () => {
    expect(EVALUATION_DIMENSIONS).toHaveLength(9)
  })

  it('维度名称与首页罗盘顺序一致', () => {
    expect(EVALUATION_DIMENSIONS.map((d) => d.name)).toEqual([
      '需求澄清',
      '商品检索准确性',
      '价格与优惠计算',
      '时效与库存真实性',
      '决策质量',
      '安全与合规',
      '多轮与个性化',
      '链路完成度',
      '引用可溯源',
    ])
  })

  it('每个维度 id 唯一且为 kebab-case', () => {
    const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
    expect(new Set(ids).size).toBe(9)
    for (const id of ids) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/)
    }
  })

  it('每个维度都有非空的评分口径与证据要求', () => {
    for (const d of EVALUATION_DIMENSIONS) {
      expect(d.criteria.length).toBeGreaterThan(0)
      expect(d.evidence.length).toBeGreaterThan(0)
    }
  })
})
