import { describe, expect, it } from 'vitest'
import tailwindConfig from '@/tailwind.config'

const extend = tailwindConfig.theme.extend

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('前沿数据编辑部设计 token', () => {
  it('定义品牌色、表面色与文字色板', () => {
    expect(Object.keys(extend.colors.brand).sort()).toEqual([
      'amber', 'coral', 'coralLight', 'indigo', 'ink', 'inkDeep', 'teal',
    ])
    expect(Object.keys(extend.colors.surface).sort()).toEqual([
      'border', 'canvas', 'card', 'subtle',
    ])
    expect(Object.keys(extend.colors.ink).sort()).toEqual([
      'inverse', 'muted', 'primary', 'secondary',
    ])
  })

  it('定义字号阶梯、圆角、阴影与渐变工具类', () => {
    expect(Object.keys(extend.fontSize)).toEqual(
      expect.arrayContaining(['hero', 'display', 'section', 'body-sm']),
    )
    expect(extend.borderRadius).toMatchObject({ card: '1rem', panel: '1.25rem', pill: '9999px' })
    expect(extend.boxShadow).toMatchObject({ card: expect.any(String), lift: expect.any(String) })
    expect(extend.backgroundImage).toMatchObject({
      'editorial-grid': expect.any(String),
      'editorial-hero': expect.any(String),
      'editorial-glow': expect.any(String),
    })
  })

  it('正文与按钮配色满足 WCAG AA（≥ 4.5:1）', () => {
    const pairs: [string, string][] = [
      [extend.colors.ink.inverse, extend.colors.brand.ink],
      [extend.colors.ink.primary, extend.colors.surface.canvas],
      [extend.colors.ink.secondary, extend.colors.surface.canvas],
      [extend.colors.ink.muted, extend.colors.surface.card],
      [extend.colors.brand.teal, extend.colors.surface.card],
      [extend.colors.brand.amber, extend.colors.surface.card],
      [extend.colors.brand.coral, extend.colors.surface.card],
      [extend.colors.brand.coralLight, extend.colors.brand.ink],
    ]
    for (const [fg, bg] of pairs) {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('所有正文前景色在浅色表面上均满足 WCAG AA（≥ 4.5:1）', () => {
    const foregrounds = [
      ...Object.entries(extend.colors.brand).filter(([name]) => name !== 'coralLight'),
      ...Object.entries(extend.colors.ink).filter(([name]) => name !== 'inverse'),
    ]
    const backgrounds = Object.entries(extend.colors.surface)
      .filter(([name]) => name !== 'border')

    for (const [fgName, fg] of foregrounds) {
      for (const [bgName, bg] of backgrounds) {
        expect(
          contrast(fg, bg),
          `${fgName} (${fg}) on surface.${bgName} (${bg})`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
