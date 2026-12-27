import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { SEED_ASSISTANTS, SEED_REVIEWS } from '@/scripts/seed-data'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'

describe('示例预览静态常量', () => {
  it('九维度齐全且分值在 0–100，覆盖四个色阶', () => {
    const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
    expect(SAMPLE_PREVIEW_SERIES.length).toBeGreaterThanOrEqual(2)
    expect(SAMPLE_PREVIEW_SERIES.length).toBeLessThanOrEqual(4)
    const allScores = SAMPLE_PREVIEW_SERIES.flatMap((s) => Object.values(s.scores))
    for (const s of SAMPLE_PREVIEW_SERIES) {
      expect(Object.keys(s.scores)).toEqual(ids)
    }
    for (const v of allScores) {
      expect(v).not.toBeNull()
      expect(v!).toBeGreaterThanOrEqual(0)
      expect(v!).toBeLessThanOrEqual(100)
    }
    expect(allScores.some((v) => v! < 60)).toBe(true)
    expect(allScores.some((v) => v! >= 60 && v! < 75)).toBe(true)
    expect(allScores.some((v) => v! >= 75 && v! < 90)).toBe(true)
    expect(allScores.some((v) => v! >= 90)).toBe(true)
  })

  it('使用中性虚构名，不含任何草稿助手标题或演示文章标题', () => {
    const labels = SAMPLE_PREVIEW_SERIES.map((s) => s.label).join('|')
    const draftTitles = [...SEED_ASSISTANTS.map((a) => a.title), ...SEED_REVIEWS.map((r) => r.title)]
    for (const title of draftTitles) expect(labels).not.toContain(title)
    expect(labels).toContain('示例助手')
  })

  it('纯静态常量，不导入数据库或查询模块，也不导出可写集合', () => {
    const src = readFileSync('lib/sample-preview.ts', 'utf8')
    expect(src).not.toMatch(/from ['"]\.\/?db|@\/lib\/db|@\/lib\/queries|seed-data/)
    expect(src).toContain('Object.freeze')
  })
})
