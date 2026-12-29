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

  it('缺失维度不生成圆心顶点、不跨越缺口连线，且标记未评分轴位', () => {
    const values: (number | null)[] = [80, null, 90, 70, null, null, null, null, null]
    const partial: VisualSeries[] = [{
      label: '缺分甲',
      scores: Object.fromEntries(ids.map((id, i) => [id, values[i] ?? null])),
    }]
    const html = renderToStaticMarkup(
      <DimensionRadar series={partial} title="缺分雷达" preview={false} />,
    )
    const pointAt = (index: number, ratio: number) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / values.length
      const round = (n: number) => Math.round(n * 100) / 100
      return `${round(240 + 145 * ratio * Math.cos(angle))},${round(210 + 145 * ratio * Math.sin(angle))}`
    }

    const polylines = [...html.matchAll(/<polyline[^>]*points="([^"]+)"/g)].map((m) =>
      m[1].split(' ').map((p) => p.split(',').map(Number)),
    )
    // 有效分连续段仅 2→3，孤立有效点 0 以实心点呈现；绝无跨越缺失维度 1 的连线
    const expectedSegment = [pointAt(2, 0.9), pointAt(3, 0.7)].join(' ')
    expect(polylines).toHaveLength(1)
    expect(polylines[0].map((p) => p.join(','))).toEqual(
      expectedSegment.split(' ').map((s) => s.split(',').map(Number)).map((p) => p.join(',')),
    )
    for (const line of polylines) {
      for (const [x, y] of line) {
        expect(Math.hypot(x - 240, y - 210)).toBeGreaterThan(1)
      }
    }
    expect(html).toContain(`cx="${Number(pointAt(0, 0.8).split(',')[0])}"`)
    // 6 个缺失轴位以空心圆标记，且图例给出「未评分 / 缺失」注记
    const hollowMarkers = html.match(/<circle[^>]*fill="none"/g) ?? []
    expect(hollowMarkers).toHaveLength(6)
    expect(html).toContain('未评分 / 缺失')
    // 文本等价物仍保留「—」
    expect(html).toContain('缺分甲 —')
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
