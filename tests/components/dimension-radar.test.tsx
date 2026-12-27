import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const series: VisualSeries[] = [
  { label: '示例甲', scores: Object.fromEntries(ids.map((id, i) => [id, 60 + i * 3])) },
  { label: '示例乙', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? null : 90])) },
]

describe('DimensionRadar 九维度雷达', () => {
  it('输出 SVG 标题与描述，并提供九维度数值列表等价物', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar series={series} title="九维度雷达示例" preview={false} />,
    )
    expect(html).toContain('<svg')
    expect(html).toContain('<title>九维度雷达示例</title>')
    expect(html).toContain('<desc>')
    expect(html).toContain('示例甲')
    expect(html).toContain('示例乙')
    expect(html).toContain('—')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[1].name),
    )
  })

  it('preview=true 时强制显示示例预览徽标并链接 /about', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar series={series} title="示例雷达" preview />,
    )
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })

  it('preview=false 时不显示示例预览徽标', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar series={series} title="真实雷达" preview={false} />,
    )
    expect(html).not.toContain(PREVIEW_LABEL)
  })

  it('源码不含字面色值与 use client，颜色来自 tailwind 配置', () => {
    const src = readFileSync('components/visuals/dimension-radar.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
    expect(src).toContain('tailwind.config')
  })
})
