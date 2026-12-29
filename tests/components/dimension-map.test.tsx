import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DimensionMap } from '@/components/visuals/dimension-map'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

describe('DimensionMap 维度关系图谱', () => {
  it('SVG 提供标题与描述以及九维度文本列表', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    expect(html).toContain('<svg')
    expect(html).toContain('<title')
    expect(html).toContain('<desc')
    expect(html).toContain('购物助手评测')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[1].name),
    )
  })

  it('九节点命中热区在 375px 视口下 ≥ 44 CSS px、覆盖可见图形且互不重叠', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    for (const dim of EVALUATION_DIMENSIONS) {
      expect(html).toContain(`href="/wiki?dimension=${dim.id}"`)
    }
    const viewBox = html.match(/viewBox="0 0 (\d+) (\d+)"/)
    expect(viewBox).not.toBeNull()
    // 375px 视口：main px-4 (32) + section p-5 (40) → SVG 渲染宽 303 CSS px
    const scale = (375 - 32 - 40) / Number(viewBox![1])
    const svg = html.match(/<svg[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? ''
    const anchors = [...svg.matchAll(/<a href="\/wiki\?dimension=([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    expect(anchors).toHaveLength(EVALUATION_DIMENSIONS.length)

    const hits = anchors.map(([, id, body]) => {
      const match = body.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"([^>]*?)(?:\s*\/>|>)/)
      expect(match, `${id} 命中热区`).not.toBeNull()
      const [x, y, width, height] = match!.slice(1, 5).map(Number)
      expect(match![5], `${id} 透明命中层`).toContain('fill="transparent"')
      expect(width * scale, `${id} 命中宽度 CSS px`).toBeGreaterThanOrEqual(44)
      expect(height * scale, `${id} 命中高度 CSS px`).toBeGreaterThanOrEqual(44)
      const visible = body.match(/<rect x="([\d.]+)" y="([\d.]+)" width="44" height="44"/)
      expect(visible, `${id} 可见 44×44 图形`).not.toBeNull()
      const [vx, vy] = visible!.slice(1, 3).map(Number)
      expect(x).toBeLessThanOrEqual(vx)
      expect(y).toBeLessThanOrEqual(vy)
      expect(x + width).toBeGreaterThanOrEqual(vx + 44)
      expect(y + height).toBeGreaterThanOrEqual(vy + 44)
      return { id, x, y, width, height }
    })

    for (let i = 0; i < hits.length; i++) {
      for (let j = i + 1; j < hits.length; j++) {
        const a = hits[i]
        const b = hits[j]
        const overlap = a.x < b.x + b.width && b.x < a.x + a.width
          && a.y < b.y + b.height && b.y < a.y + a.height
        expect(overlap, `${a.id} 与 ${b.id} 命中区不重叠`).toBe(false)
      }
    }
  })

  it('SVG 链接不置于 role="img" 展示容器内，下方 next/link 列表提供 44px 等价路径', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    const svg = html.match(/<svg[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? ''
    expect(svg).toContain('role="group"')
    expect(svg).not.toContain('role="img"')
    expect(svg).toContain('aria-labelledby="dimension-map-title dimension-map-desc"')
    expect(svg).toContain('<title id="dimension-map-title">')
    expect(svg).toContain('<desc id="dimension-map-desc">')
    const ol = html.match(/<ol[^>]*>[\s\S]*?<\/ol>/)?.[0] ?? ''
    expect((ol.match(/min-h-11/g) ?? []).length).toBe(EVALUATION_DIMENSIONS.length)
    const src = readFileSync('components/visuals/dimension-map.tsx', 'utf8')
    expect(src).toContain("from 'next/link'")
    expect(src).toContain('<Link href=')
  })

  it('源码无字面色值与 use client', () => {
    const src = readFileSync('components/visuals/dimension-map.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
    expect(src).toContain('tailwind.config')
  })
})
