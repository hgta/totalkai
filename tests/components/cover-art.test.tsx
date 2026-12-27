import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CoverArt, coverToneForIndex } from '@/components/visuals/cover-art'

describe('CoverArt 本地 SVG 封面', () => {
  it('同一 seed 输出逐字确定', () => {
    const a = renderToStaticMarkup(<CoverArt seed="dimension:decision-quality" tone="indigo" label="决策质量封面" />)
    const b = renderToStaticMarkup(<CoverArt seed="dimension:decision-quality" tone="indigo" label="决策质量封面" />)
    expect(a).toBe(b)
  })

  it('不同 seed 产生不同图形', () => {
    const a = renderToStaticMarkup(<CoverArt seed="concept-a" tone="teal" />)
    const b = renderToStaticMarkup(<CoverArt seed="concept-b" tone="teal" />)
    expect(a).not.toBe(b)
  })

  it('具备 role="img" 与描述性 aria-label，且不引用外链资源', () => {
    const html = renderToStaticMarkup(<CoverArt seed="wiki-1" tone="amber" label="评测集构成封面" />)
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="评测集构成封面"')
    expect(html).toContain('<svg')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('http://')
    expect(html).not.toContain('https://')
  })

  it('未提供 label 时生成可读默认可访问名称', () => {
    const html = renderToStaticMarkup(<CoverArt seed="wiki-1" />)
    expect(html).toContain('aria-label="图文封面：wiki-1"')
  })

  it('按索引循环返回稳定色调', () => {
    expect(coverToneForIndex(0)).toBe('indigo')
    expect(coverToneForIndex(2)).toBe('amber')
    expect(coverToneForIndex(5)).toBe('indigo')
  })

  it('色值仅来自 tailwind.config.ts，且使用 rounded-card 圆角', () => {
    const sourcePath = fileURLToPath(new URL('../../components/visuals/cover-art.tsx', import.meta.url))
    expect(readFileSync(sourcePath, 'utf8')).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    const html = renderToStaticMarkup(<CoverArt seed="wiki-1" tone="amber" />)
    expect(html).toContain('rounded-card')
  })
})
