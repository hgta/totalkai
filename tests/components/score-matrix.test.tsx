import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import tailwindConfig from '@/tailwind.config'
import type { VisualSeries } from '@/lib/visual-data'

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: number[], b: number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const series: VisualSeries[] = [
  { label: '示例甲', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 59 : i === 1 ? 60 : i === 2 ? 74 : i === 3 ? 75 : i === 4 ? 89 : i === 5 ? 90 : null])) },
  { label: '示例乙', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 59 : 88])) },
]

describe('ScoreMatrix 对比矩阵', () => {
  it('语义表格按九维度顺序输出，色阶之外始终有数值文本与 — 空态', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    expect(html).toContain('<table')
    expect(html).toContain('scope="row"')
    expect(html).toContain('>59<')
    expect(html).toContain('>60<')
    expect(html).toContain('>74<')
    expect(html).toContain('>75<')
    expect(html).toContain('>89<')
    expect(html).toContain('>90<')
    expect(html).toContain('—')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[8].name),
    )
    expect(html).toContain('text-brand-coral')
    expect(html).toContain('text-brand-amber')
    expect(html).toContain('text-brand-indigo')
    expect(html).toContain('text-brand-teal')
  })

  it('每行最优项给出文字标记，并列时两列都标记', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    expect(html.match(/最优/g)?.length).toBeGreaterThanOrEqual(9)
  })

  it('移动端首列 sticky 且其余列可横向滚动', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    expect(html).toContain('overflow-x-auto')
    expect(html).toContain('sticky left-0')
    expect(html).toContain('min-w-[640px]')
  })

  it('preview=true 显示示例预览徽标与 /about 链接', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview />)
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })

  it('色阶单元格数值文本在淡色底上仍满足 WCAG AA（≥ 4.5:1）', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    const brand = tailwindConfig.theme.extend.colors.brand
    for (const band of ['coral', 'amber', 'indigo', 'teal'] as const) {
      const match = html.match(new RegExp(`bg-brand-${band}/(\\d+)`))
      expect(match, `bg-brand-${band} 色阶背景`).not.toBeNull()
      const alpha = Number(match![1]) / 100
      const fg = channels(brand[band])
      const card = channels(tailwindConfig.theme.extend.colors.surface.card)
      const bg = fg.map((v, i) => v * alpha + card[i] * (1 - alpha))
      expect(contrast(fg, bg), `${band} 数值文本与单元格背景`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('源码无字面色值与 use client', () => {
    const src = readFileSync('components/visuals/score-matrix.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
  })
})
