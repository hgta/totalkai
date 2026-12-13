import { describe, expect, it } from 'vitest'
import { parseCompareIds } from '@/lib/compare'

const published = ['a', 'b', 'c', 'd', 'e']

describe('/compare 参数校验', () => {
  it('无参数返回 too-few', () => {
    expect(parseCompareIds(undefined, published)).toEqual({ ok: false, reason: 'too-few' })
  })

  it('单个 slug 返回 too-few', () => {
    expect(parseCompareIds('a', published)).toEqual({ ok: false, reason: 'too-few' })
  })

  it('两个有效 slug 正常解析', () => {
    expect(parseCompareIds('a,b', published)).toEqual({
      ok: true,
      ids: ['a', 'b'],
      truncated: false,
      ignored: [],
    })
  })

  it('超过 4 个取前 4 并标记 truncated', () => {
    const result = parseCompareIds('a,b,c,d,e', published)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.ids).toEqual(['a', 'b', 'c', 'd'])
      expect(result.truncated).toBe(true)
    }
  })

  it('忽略无效/未发布的 slug', () => {
    const result = parseCompareIds('a, unpublished, b', published)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.ids).toEqual(['a', 'b'])
      expect(result.ignored).toContain('unpublished')
    }
  })

  it('去重与清理空白', () => {
    const result = parseCompareIds(' a , b , a ', published)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.ids).toEqual(['a', 'b'])
  })

  it('有效项不足 2 时返回 too-few', () => {
    expect(parseCompareIds('a,unpublished,x', published)).toEqual({ ok: false, reason: 'too-few' })
  })

  it('数组形式的 ids（重复查询参数）正常解析', () => {
    const result = parseCompareIds(['a', 'b'], published)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.ids).toEqual(['a', 'b'])
  })
})
