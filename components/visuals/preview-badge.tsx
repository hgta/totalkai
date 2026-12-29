import Link from 'next/link'

export const PREVIEW_LABEL = '示例预览 · 非真实评测结论'

/** 所有示例位强制渲染的显著标注，链接到 /about 数据说明。 */
export function PreviewBadge() {
  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-pill border border-brand-amber bg-surface-subtle px-3 py-1 text-xs font-semibold text-brand-amber">
      <span>{PREVIEW_LABEL}</span>
      <Link href="/about" className="inline-flex min-h-11 items-center underline hover:text-brand-ink focus-ring">
        查看数据说明
      </Link>
    </div>
  )
}
