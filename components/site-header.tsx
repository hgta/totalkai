'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

const NAV_ITEMS = [
  { href: '/', label: '首页' },
  { href: '/wiki', label: '评测知识库' },
  { href: '/assistants', label: '助手档案' },
  { href: '/reviews', label: '评测文章' },
  { href: '/compare', label: '横向对比' },
  { href: '/methodology', label: '评测方法论' },
  { href: '/about', label: '数据说明' },
]

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function SiteHeader() {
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

        <nav aria-label="主导航" className="hidden items-center gap-1 md:flex">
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
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
