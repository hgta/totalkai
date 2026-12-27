import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/wiki' }))

import { SiteHeader } from '@/components/site-header'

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
})
