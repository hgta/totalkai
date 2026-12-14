import { describe, expect, it } from 'vitest'
import {
  CONCEPT_CATEGORIES,
  EVALUATION_CONCEPTS,
  groupByCategory,
  type ConceptCategory,
} from '@/lib/evaluation-concepts'

const CATEGORY_IDS: ConceptCategory[] = ['benchmark', 'rubric', 'methodology', 'statistics']

describe('评测概念单一真相源', () => {
  it('四类分类齐备且顺序稳定', () => {
    expect(CONCEPT_CATEGORIES.map((c) => c.id)).toEqual(CATEGORY_IDS)
  })

  it('四类概念齐备：每类至少 2 个概念', () => {
    const grouped = groupByCategory()
    for (const id of CATEGORY_IDS) {
      expect(grouped[id].length).toBeGreaterThanOrEqual(2)
    }
  })

  it('分组结果覆盖全部概念且不丢不重', () => {
    const grouped = groupByCategory()
    const flat = CATEGORY_IDS.flatMap((id) => grouped[id])
    expect(flat).toHaveLength(EVALUATION_CONCEPTS.length)
    expect(new Set(flat.map((c) => c.id)).size).toBe(EVALUATION_CONCEPTS.length)
  })

  it('概念 id 唯一且为 kebab-case', () => {
    const ids = EVALUATION_CONCEPTS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/)
  })

  it('每个概念字段完整：name/summary/body 非空、category 合法', () => {
    for (const c of EVALUATION_CONCEPTS) {
      expect(c.name.length).toBeGreaterThan(0)
      expect(c.summary.length).toBeGreaterThan(0)
      expect(c.body.length).toBeGreaterThan(0)
      expect(CATEGORY_IDS).toContain(c.category)
      expect(c.body).toContain('## 定义')
      expect(c.body).toContain('## 评量口径')
    }
  })
})
