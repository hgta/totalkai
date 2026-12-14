import { describe, expect, it } from 'vitest'
import { EVALUATION_CONCEPTS } from '@/lib/evaluation-concepts'
import {
  SEED_ASSISTANTS,
  SEED_REVIEWS,
  SEED_WIKI,
  shouldAutoPublish,
} from '@/scripts/seed-data'

describe('种子内容数据', () => {
  it('包含全部 seed wiki（18 条原有 + 概念词条）', () => {
    expect(SEED_WIKI).toHaveLength(18 + EVALUATION_CONCEPTS.length)
  })

  it('概念词条存在且 slug 为 concept-<id>', () => {
    const concepts = SEED_WIKI.filter((w) => w.slug.startsWith('concept-'))
    expect(concepts).toHaveLength(EVALUATION_CONCEPTS.length)
    const expected = EVALUATION_CONCEPTS.map((c) => `concept-${c.id}`)
    expect(concepts.map((w) => w.slug).sort()).toEqual(expected.sort())
  })

  it('概念词条与真相源同源：title/summary/body 一致', () => {
    for (const c of EVALUATION_CONCEPTS) {
      const w = SEED_WIKI.find((x) => x.slug === `concept-${c.id}`)
      expect(w).toBeDefined()
      expect(w!.title).toBe(c.name)
      expect(w!.summary).toBe(c.summary)
      expect(w!.body).toBe(c.body)
    }
  })

  it('概念词条标注齐全且可直接发布', () => {
    const concepts = SEED_WIKI.filter((w) => w.slug.startsWith('concept-'))
    for (const w of concepts) {
      expect(w.demo).toBe(false)
      expect(w.aiGenerated).toBe(true)
      expect(w.dataDate).toBeGreaterThan(0)
      expect(w.source).toBeTruthy()
      expect(w.body).toContain('## 定义')
      expect(w.body).toContain('## 评量口径')
      expect(shouldAutoPublish(w)).toBe(true)
    }
  })

  it('概念词条不带 scenario 标签（由默认「全部」视图保证可见）', () => {
    const concepts = SEED_WIKI.filter((w) => w.slug.startsWith('concept-'))
    for (const w of concepts) expect(w.scenario).toBeUndefined()
  })

  it('包含 6 个助手档案与 3 篇文章', () => {
    expect(SEED_ASSISTANTS).toHaveLength(6)
    expect(SEED_REVIEWS).toHaveLength(3)
  })

  it('所有 wiki slug 唯一', () => {
    const slugs = SEED_WIKI.map((w) => w.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('所有内容 slug 全局唯一（含助手与文章）', () => {
    const slugs = [...SEED_WIKI, ...SEED_ASSISTANTS, ...SEED_REVIEWS].map((x) => x.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('每条内容都带 AI 生成标记与数据日期', () => {
    const all = [...SEED_WIKI, ...SEED_ASSISTANTS, ...SEED_REVIEWS]
    for (const item of all) {
      expect(item.aiGenerated).toBe(true)
      expect(item.dataDate).toBeGreaterThan(0)
      expect(item.source).toBeTruthy()
    }
  })

  it('九维度口径词条覆盖全部九维', () => {
    const dimIds = SEED_WIKI.filter((w) => w.dimension).map((w) => w.dimension)
    expect(new Set(dimIds).size).toBe(9)
  })

  it('演示评分与横评文章默认不自动发布', () => {
    const demoAssistants = SEED_ASSISTANTS.filter((a) => a.demo)
    const demoReviews = SEED_REVIEWS.filter((r) => r.demo)
    expect(demoAssistants.length).toBeGreaterThan(0)
    expect(demoReviews.length).toBeGreaterThan(0)
    for (const item of [...demoAssistants, ...demoReviews]) {
      expect(shouldAutoPublish(item)).toBe(false)
    }
  })

  it('专业 wiki 词条可自动发布', () => {
    const professional = SEED_WIKI.find((w) => !w.demo)
    expect(professional).toBeDefined()
    if (professional) expect(shouldAutoPublish(professional)).toBe(true)
  })

  it('缺 AI 生成标注时降级为不发布（即使 demo=false）', () => {
    expect(
      shouldAutoPublish({ demo: false, aiGenerated: false, dataDate: 20261213, source: 'x' }),
    ).toBe(false)
  })

  it('缺数据日期时降级为不发布（即使 demo=false）', () => {
    expect(
      shouldAutoPublish({ demo: false, aiGenerated: true, dataDate: 0, source: 'x' }),
    ).toBe(false)
  })

  it('缺来源时降级为不发布（即使 demo=false）', () => {
    expect(
      shouldAutoPublish({ demo: false, aiGenerated: true, dataDate: 20261213, source: '' }),
    ).toBe(false)
  })

  it('标注齐全且非演示时可自动发布', () => {
    expect(
      shouldAutoPublish({ demo: false, aiGenerated: true, dataDate: 20261213, source: 'OpenCompass' }),
    ).toBe(true)
  })
})
