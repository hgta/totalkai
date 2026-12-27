import Link from 'next/link'
import { CoverArt } from '@/components/visuals/cover-art'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl py-16 text-center">
      <div className="mx-auto h-48 w-full overflow-hidden rounded-panel shadow-card">
        <CoverArt seed="not-found-404" tone="ink" label="404 页面装饰图形" />
      </div>
      <p className="mt-8 text-display font-semibold tracking-tight text-ink-primary">404</p>
      <p className="mt-2 text-body-sm text-ink-secondary">页面不存在，或内容尚未发布。</p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-medium text-ink-inverse shadow-card hover:bg-brand-ink focus-ring"
      >
        返回首页
      </Link>
    </div>
  )
}
