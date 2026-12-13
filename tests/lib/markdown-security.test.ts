import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MarkdownContent } from '@/components/content/markdown-content'
import { parseMarkdown } from '@/lib/markdown'

describe('Markdown href 安全（回归守护）', () => {
  it('拒绝含引号的 href，不产生额外属性', () => {
    const tokens = parseMarkdown('[x](https://a.com" onmouseover="alert(1))')
    const json = JSON.stringify(tokens)
    expect(json).not.toContain('onmouseover')
    expect(json).not.toContain('alert(1)')
  })

  it('渲染后的 a 标签不含注入属性', () => {
    const html = renderToStaticMarkup(
      MarkdownContent({ source: '[x](https://a.com" onmouseover="alert(1))' }),
    )
    expect(html).not.toContain('onmouseover')
    expect(html).not.toContain('alert(1)')
  })

  it('合法 https 链接仍正常渲染', () => {
    const tokens = parseMarkdown('[官网](https://example.com/path?q=1)')
    const p = tokens[0]
    if (p.type === 'p') {
      const links = p.tokens.filter((t) => t.type === 'link')
      expect(links).toHaveLength(1)
      expect(links[0]).toMatchObject({ href: 'https://example.com/path?q=1' })
    }
  })

  it('协议相对与 data: 链接被拒绝', () => {
    for (const src of ['[x](//evil.com)', '[x](data:text/html;base64,xxx)']) {
      const tokens = parseMarkdown(src)
      const p = tokens[0]
      if (p.type === 'p') {
        expect(p.tokens.some((t) => t.type === 'link')).toBe(false)
      }
    }
  })
})
