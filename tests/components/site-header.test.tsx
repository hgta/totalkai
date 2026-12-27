import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/wiki' }))

import { SiteHeader } from '@/components/site-header'
import tailwindConfig from '@/tailwind.config'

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

function resolveTextColor(className: string): string {
  const token = className.split(/\s+/).find((c) => /^text-(brand|ink)-/.test(c))
  expect(token, '期望 .ai span 使用 text-* 颜色 token').toBeDefined()
  const [group, ...rest] = token!.slice('text-'.length).split('-')
  const colors = tailwindConfig.theme.extend.colors as Record<string, Record<string, string>>
  const palette = colors[group]
  const camel = rest[0] + rest.slice(1).map((s) => s[0].toUpperCase() + s.slice(1)).join('')
  const color = palette[camel] ?? palette[rest.join('-')]
  expect(color, `期望 token ${token} 来自 tailwind.config.ts theme.extend.colors`).toBeDefined()
  return color
}

describe('SiteHeader 吸顶品牌导航', () => {
  it('保留全部 7 个导航目标与品牌链接', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    for (const href of ['/', '/wiki', '/assistants', '/reviews', '/compare', '/methodology', '/about']) {
      expect(html).toContain(`href="${href}"`)
    }
    expect(html).toContain('totalk')
    expect(html).toContain('.ai')
  })

  it('使用深墨蓝吸顶样式并高亮当前路由', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    expect(html).toContain('sticky top-0 z-40')
    expect(html).toContain('bg-brand-ink')
    expect(html).toContain('aria-current="page"')
  })

  it('移动端菜单按钮具备可访问标签与 44px 点击区域', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    expect(html).toContain('aria-label="切换导航菜单"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('min-h-11')
  })

  it('品牌 .ai 前景色在 bg-brand-ink 上满足 WCAG AA（≥ 4.5:1）', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    const match = html.match(/<span class="([^"]*)">\.ai<\/span>/)
    expect(match, '期望渲染出 .ai span').not.toBeNull()
    const fg = resolveTextColor(match![1])
    const bg = tailwindConfig.theme.extend.colors.brand.ink
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })
})
