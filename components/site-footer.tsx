import Link from 'next/link'
import { AUTHORITATIVE_SITES } from '@/lib/authoritative-sites'

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 text-sm text-slate-500">
        <div className="grid gap-8 sm:grid-cols-2">
          <div>
            <p className="font-medium text-slate-700">totalk.ai</p>
            <p className="mt-2">中文 AI 购物助手评测知识与内容平台</p>
            <p className="mt-1">评测数据均标注来源与数据日期，结论可复核。</p>
            <p className="mt-3 text-xs">
              <Link href="/about" className="underline hover:text-slate-700">
                数据说明与免责声明
              </Link>
            </p>
          </div>

          <div>
            <h2 className="font-medium text-slate-700">权威中文评测站</h2>
            <ul className="mt-3 space-y-3">
              {AUTHORITATIVE_SITES.map((site) => (
                <li key={site.url}>
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-700 underline hover:text-slate-900"
                  >
                    {site.name} ↗
                  </a>
                  <p className="mt-0.5 text-xs text-slate-500">{site.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  )
}
