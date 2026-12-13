import { describe, expect, it } from 'vitest'
import {
  SEED_ASSISTANTS,
  SEED_REVIEWS,
  SEED_WIKI,
  shouldAutoPublish,
} from '@/scripts/seed-data'

describe('种子内容数据', () => {
  it('包含 18 条 wiki 词条', () => {
    expect(SEED_WIKI).toHaveLength(18)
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
