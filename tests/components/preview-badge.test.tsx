import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PREVIEW_LABEL, PreviewBadge } from '@/components/visuals/preview-badge'
import { buildSitemapEntries } from '@/lib/sitemap'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'

describe('示例预览徽标与 sitemap 隔离', () => {
  it('显示精确文案并链接 /about', () => {
    const html = renderToStaticMarkup(<PreviewBadge />)
    expect(html).toContain('示例预览 · 非真实评测结论')
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
    expect(html).toContain('text-brand-amber')
  })

  it('示例助手名不进入 sitemap 条目', () => {
    const entries = buildSitemapEntries([], 'https://totalk.ai')
    const serialized = JSON.stringify(entries)
    for (const s of SAMPLE_PREVIEW_SERIES) expect(serialized).not.toContain(s.label)
  })
})
