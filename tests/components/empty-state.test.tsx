import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EmptyState } from '@/components/empty-state'

describe('EmptyState 图形空态', () => {
  it('保留标题与引导文案并提供图形示意', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="还没有已发布的内容" description="内容需经人工审核后才会出现在这里。" />,
    )
    expect(html).toContain('还没有已发布的内容')
    expect(html).toContain('内容需经人工审核后才会出现在这里。')
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="空态示意图形"')
    expect(html).toContain('<svg')
    expect(html).not.toContain('<img')
  })

  it('无 description 时仍正常渲染', () => {
    const html = renderToStaticMarkup(<EmptyState title="暂无数据" />)
    expect(html).toContain('暂无数据')
    expect(html).toContain('role="img"')
  })

  it('404 页面返回首页按钮使用 ink-inverse token，不使用 text-white', () => {
    const sourcePath = fileURLToPath(new URL('../../app/not-found.tsx', import.meta.url))
    const source = readFileSync(sourcePath, 'utf8')
    expect(source).not.toContain('text-white')
    expect(source).toContain('text-ink-inverse')
  })
})
