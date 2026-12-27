import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DimensionMap } from '@/components/visuals/dimension-map'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

describe('DimensionMap 维度关系图谱', () => {
  it('SVG 提供标题与描述以及九维度文本列表', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    expect(html).toContain('<svg')
    expect(html).toContain('<title>')
    expect(html).toContain('<desc>')
    expect(html).toContain('购物助手评测')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[1].name),
    )
  })

  it('每个维度节点链接到 /wiki?dimension=<id> 且热区 ≥ 44px', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    for (const dim of EVALUATION_DIMENSIONS) {
      expect(html).toContain(`href="/wiki?dimension=${dim.id}"`)
    }
    expect(html.match(/width="44"/g)?.length).toBe(9)
    expect(html.match(/height="44"/g)?.length).toBe(9)
  })

  it('源码无字面色值与 use client', () => {
    const src = readFileSync('components/visuals/dimension-map.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
    expect(src).toContain('tailwind.config')
  })
})
