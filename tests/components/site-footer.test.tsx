import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AUTHORITATIVE_SITES } from '@/lib/authoritative-sites'
import { SiteFooter } from '@/components/site-footer'

vi.mock('next/navigation', () => ({ usePathname: () => '/' }))
vi.mock('@/lib/community-auth', () => ({ getCurrentUser: async () => null }))
vi.mock('@/app/(community)/actions', () => ({ logoutAction: async () => {} }))

import RootLayout, { metadata } from '@/app/layout'

describe('SiteFooter 分层页脚', () => {
  it('保留全部 4 个权威外链与安全属性', () => {
    const html = renderToStaticMarkup(<SiteFooter />)
    expect(AUTHORITATIVE_SITES).toHaveLength(4)
    for (const site of AUTHORITATIVE_SITES) {
      expect(html).toContain(`href="${site.url}"`)
      expect(html).toContain(site.name)
      expect(html).toContain('rel="noopener noreferrer"')
      expect(html).toContain('target="_blank"')
    }
  })

  it('保留数据说明链接并采用分层视觉 token', () => {
    const html = renderToStaticMarkup(<SiteFooter />)
    expect(html).toContain('href="/about"')
    expect(html).toContain('数据说明与免责声明')
    expect(html).toContain('bg-brand-ink')
    expect(html).toContain('max-w-7xl')
  })
})

describe('根布局宽屏主容器', () => {
  it('使用 max-w-7xl 响应式容器并保留 lang 与 metadata', async () => {
    const html = renderToStaticMarkup(await RootLayout({ children: '内容' }))
    expect(html).toContain('<html lang="zh-CN">')
    expect(html).toMatch(
      /<main class="[^"]*max-w-7xl[^"]*px-4 py-8 sm:px-6 lg:px-8 lg:py-12[^"]*"/,
    )
    expect(metadata.metadataBase).toBeInstanceOf(URL)
    expect(metadata.title).toBeDefined()
  })
})
