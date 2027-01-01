'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { logoutAction } from '@/app/(community)/actions'
import { SiteAgentDrawer } from '@/components/site-agent/drawer'
import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from '@/components/site-agent/events'
import type { CommunityUserView } from '@/lib/community-auth'
import type { SiteAgentPageContext } from '@/lib/site-agent/types'

const NAV_ITEMS = [
  { href: '/', label: 'Agent' },
  { href: '/wiki', label: '评测知识库' },
  { href: '/assistants', label: '助手档案' },
  { href: '/reviews', label: '评测文章' },
  { href: '/community', label: '社区' },
  { href: '/compare', label: '横向对比' },
  { href: '/methodology', label: '评测方法论' },
  { href: '/about', label: '数据说明' },
]

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

function CommunityAuthControls({
  user,
  onNavigate,
}: {
  user: CommunityUserView | null
  onNavigate?: () => void
}) {
  if (!user) {
    return (
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-2">
        <Link href="/login" onClick={onNavigate} className="flex min-h-11 items-center justify-center rounded-card px-3 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring">
          登录
        </Link>
        <Link href="/register" onClick={onNavigate} className="flex min-h-11 items-center justify-center rounded-card bg-brand-coralLight px-3 text-sm font-semibold text-brand-ink hover:opacity-90 focus-ring">
          注册
        </Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-2">
      <Link href={`/members/${user.username}`} onClick={onNavigate} className="flex min-h-11 items-center justify-center rounded-card px-3 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring">
        {user.nickname}
      </Link>
      <form action={logoutAction}>
        <button type="submit" onClick={onNavigate} className="flex min-h-11 w-full items-center justify-center rounded-card border border-ink-inverse/30 px-3 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring md:w-auto">
          退出登录
        </button>
      </form>
    </div>
  )
}

const DETAIL_CONTEXT_TYPES: Record<string, SiteAgentPageContext['type']> = {
  wiki: 'wiki',
  assistants: 'assistant_profile',
  reviews: 'review_article',
}

/** 从当前路由解析抽屉的页面上下文；非内容详情页保持 navigation。 */
export function pageContextFromPathname(pathname: string): SiteAgentPageContext {
  const [section, slug] = pathname.split('/').filter(Boolean)
  const type = section ? DETAIL_CONTEXT_TYPES[section] : undefined
  return type && slug ? { type, slug } : { type: 'navigation' }
}

export function AgentDrawerTrigger({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <button
      type="button"
      onClick={() => {
        onNavigate?.()
        const detail: SiteAgentOpenDetail = { context: pageContextFromPathname(pathname) }
        window.dispatchEvent(new CustomEvent(SITE_AGENT_OPEN_EVENT, { detail }))
      }}
      aria-label="打开 Agent 抽屉"
      className="inline-flex min-h-11 items-center rounded-card bg-brand-coralLight px-3 text-sm font-semibold text-brand-ink hover:opacity-90 focus-ring"
    >
      唤起 Agent
    </button>
  )
}

export function SiteHeader({
  user,
  modelConfigured = false,
  modelApiKeyMask = null,
}: {
  user: CommunityUserView | null
  modelConfigured?: boolean
  modelApiKeyMask?: string | null
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname() ?? '/'

  return (
    <header className="sticky top-0 z-40 border-b border-brand-ink/70 bg-brand-ink text-ink-inverse shadow-hero">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center gap-2.5 rounded-card px-1 text-lg font-semibold tracking-tight text-ink-inverse focus-ring"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-indigo text-sm font-bold text-ink-inverse"
          >
            T
          </span>
          <span>
            totalk<span className="text-brand-coralLight">.ai</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="切换导航菜单"
          className="min-h-11 rounded-card border border-ink-inverse/30 px-4 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring md:hidden"
        >
          菜单
        </button>

        <div className="hidden flex-1 flex-col items-end gap-2 md:flex">
          <nav aria-label="主导航" className="flex flex-wrap items-center justify-end gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-ring ${
                    active
                      ? 'bg-ink-inverse/15 text-ink-inverse'
                      : 'text-ink-inverse/85 hover:bg-ink-inverse/10 hover:text-ink-inverse'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
          <AgentDrawerTrigger pathname={pathname} />
          <CommunityAuthControls user={user} />
        </div>
      </div>

      {open ? (
        <nav aria-label="移动端导航" className="border-t border-ink-inverse/15 bg-brand-inkDeep px-4 py-3 md:hidden">
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium focus-ring ${
                      active
                        ? 'bg-ink-inverse/15 text-ink-inverse'
                        : 'text-ink-inverse/90 hover:bg-ink-inverse/10'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
            <li>
              <AgentDrawerTrigger pathname={pathname} onNavigate={() => setOpen(false)} />
            </li>
            <li className="pt-2">
              <CommunityAuthControls user={user} onNavigate={() => setOpen(false)} />
            </li>
          </ul>
        </nav>
      ) : null}
      <SiteAgentDrawer modelConfigured={modelConfigured} modelApiKeyMask={modelApiKeyMask} />
    </header>
  )
}
