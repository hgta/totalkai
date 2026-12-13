'use client'

import Link from 'next/link'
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

export function SiteHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight" onClick={() => setOpen(false)}>
          totalk<span className="text-slate-400">.ai</span>
        </Link>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="切换导航菜单"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm md:hidden"
        >
          菜单
        </button>

        <nav className="hidden items-center gap-5 md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm text-slate-700 hover:text-slate-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      {open ? (
        <nav className="border-t border-slate-200 px-4 py-3 md:hidden">
          <ul className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block text-sm text-slate-700"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
