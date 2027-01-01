import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'

const nav = vi.hoisted(() => ({ pathname: '/wiki' }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('@/app/(community)/actions', () => ({ logoutAction: async () => {} }))

import { usePathname } from 'next/navigation'
import * as SiteHeaderModule from '@/components/site-header'
import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from '@/components/site-agent/events'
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
  it('以 Agent 为主入口并保留全部二级页面目标，移除独立 /agent 导航', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    for (const href of ['/', '/wiki', '/assistants', '/reviews', '/community', '/compare', '/methodology', '/about']) {
      expect(html).toContain(`href="${href}"`)
    }
    expect(html).not.toContain('href="/agent"')
    expect(html).toContain('Agent')
    expect(html).toContain('aria-label="打开 Agent 抽屉"')
    expect(html).toContain('totalk')
    expect(html).toContain('.ai')

    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-header.tsx', import.meta.url)),
      'utf8',
    )
    expect(source.match(/NAV_ITEMS\.map/g)).toHaveLength(2)
  })

  it('使用深墨蓝吸顶样式并高亮当前路由', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    expect(html).toContain('sticky top-0 z-40')
    expect(html).toContain('bg-brand-ink')
    expect(html).toContain('aria-current="page"')
  })

  it('移动端菜单按钮具备可访问标签与 44px 点击区域', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    expect(html).toContain('aria-label="切换导航菜单"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('min-h-11')
  })

  it('品牌 .ai 前景色在 bg-brand-ink 上满足 WCAG AA（≥ 4.5:1）', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    const match = html.match(/<span class="([^"]*)">\.ai<\/span>/)
    expect(match, '期望渲染出 .ai span').not.toBeNull()
    const fg = resolveTextColor(match![1])
    const bg = tailwindConfig.theme.extend.colors.brand.ink
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('导航包含社区入口 /community', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    expect(html).toContain('href="/community"')
    expect(html).toContain('社区')
    expect(html).toContain('min-h-11')
  })
})

const MEMBER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

describe('SiteHeader 社区登录态', () => {
  it('未登录时桌面端呈现登录与注册入口，保留既有导航目标', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    expect(html).toContain('href="/login"')
    expect(html).toContain('href="/register"')
    expect(html).not.toContain('退出登录')
  })

  it('已登录时桌面端显示昵称主页入口与登出表单', () => {
    const html = renderToStaticMarkup(<SiteHeader user={MEMBER} />)
    expect(html).toContain('href="/members/alice_01"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('退出登录')
    expect(html).toContain('<form')
    expect(html).not.toContain('href="/login"')
  })
})

type TriggerFactory = (props: { pathname: string; onNavigate?: () => void }) => {
  props: { onClick: () => void }
}

describe('SiteHeader 全局抽屉自动携带页面上下文', () => {
  const dispatched: Array<CustomEvent<SiteAgentOpenDetail>> = []

  beforeEach(() => {
    dispatched.length = 0
    nav.pathname = '/wiki'
    vi.stubGlobal('window', {
      dispatchEvent: (event: Event) => {
        dispatched.push(event as CustomEvent<SiteAgentOpenDetail>)
        return true
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    ['/wiki/benchmark-contamination', { type: 'wiki', slug: 'benchmark-contamination' }],
    ['/assistants/shopping-helper', { type: 'assistant_profile', slug: 'shopping-helper' }],
    ['/reviews/2027-annual', { type: 'review_article', slug: '2027-annual' }],
    ['/wiki/benchmark-contamination/extra', { type: 'wiki', slug: 'benchmark-contamination' }],
    ['/wiki', { type: 'navigation' }],
    ['/assistants', { type: 'navigation' }],
    ['/compare', { type: 'navigation' }],
  ])('从 %s 唤起抽屉时派发 %j 上下文', (pathname, expected) => {
    nav.pathname = pathname
    const trigger = (SiteHeaderModule as unknown as { AgentDrawerTrigger?: TriggerFactory })
      .AgentDrawerTrigger
    expect(trigger, '期望 SiteHeader 导出可测试的 AgentDrawerTrigger').toBeTypeOf('function')
    trigger!({ pathname: usePathname() ?? '/' }).props.onClick()
    expect(dispatched).toHaveLength(1)
    expect(dispatched[0]?.type).toBe(SITE_AGENT_OPEN_EVENT)
    expect(dispatched[0]?.detail.context).toEqual(expected)
  })

  it('移动端触发时先收起菜单再派发当前页上下文', () => {
    nav.pathname = '/assistants/shopping-helper'
    const onNavigate = vi.fn()
    const trigger = (SiteHeaderModule as unknown as { AgentDrawerTrigger?: TriggerFactory })
      .AgentDrawerTrigger
    expect(trigger).toBeTypeOf('function')
    trigger!({ pathname: usePathname() ?? '/', onNavigate }).props.onClick()
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(dispatched[0]?.detail.context).toEqual({
      type: 'assistant_profile', slug: 'shopping-helper',
    })
  })
})
