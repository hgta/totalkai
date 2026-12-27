import Link from 'next/link'
import { AUTHORITATIVE_SITES } from '@/lib/authoritative-sites'

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-ink text-ink-inverse">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-display font-semibold tracking-tight">
              totalk<span className="text-brand-coralLight">.ai</span>
            </p>
            <p className="mt-3 text-body-sm text-ink-inverse/90">
              中文 AI 购物助手评测知识与内容平台
            </p>
            <p className="mt-1 text-body-sm text-ink-inverse/75">
              评测数据均标注来源与数据日期，结论可复核。
            </p>
            <p className="mt-5 text-sm">
              <Link
                href="/about"
                className="inline-flex min-h-11 items-center rounded-lg border border-ink-inverse/25 px-3 text-ink-inverse underline-offset-4 hover:bg-ink-inverse/10 hover:underline focus-ring"
              >
                数据说明与免责声明
              </Link>
            </p>
          </div>

          <div className="lg:col-span-7">
            <h2 className="text-section font-semibold text-ink-inverse">权威中文评测站</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {AUTHORITATIVE_SITES.map((site) => (
                <li
                  key={site.url}
                  className="rounded-card border border-ink-inverse/15 bg-ink-inverse/5 p-4"
                >
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center font-medium text-ink-inverse underline-offset-4 hover:underline focus-ring"
                  >
                    {site.name} ↗
                  </a>
                  <p className="mt-1 text-body-sm text-ink-inverse/75">{site.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-ink-inverse/15 pt-6 text-body-sm text-ink-inverse/70">
          totalk.ai · 中文 AI 购物助手评测平台
        </div>
      </div>
    </footer>
  )
}
