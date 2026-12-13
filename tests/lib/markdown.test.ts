import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '@/lib/markdown'

describe('Markdown 子集解析与安全', () => {
  it('解析二级与三级标题', () => {
    const tokens = parseMarkdown('## 定义\n\n### 细则')
    expect(tokens).toEqual([
      { type: 'h2', text: '定义' },
      { type: 'h3', text: '细则' },
    ])
  })

  it('解析无序列表', () => {
    const tokens = parseMarkdown('- 第一项\n- 第二项')
    expect(tokens).toHaveLength(1)
    expect(tokens[0].type).toBe('ul')
    if (tokens[0].type === 'ul') {
      expect(tokens[0].items).toHaveLength(2)
    }
  })

  it('解析加粗行内标记', () => {
    const tokens = parseMarkdown('这是 **重点** 内容')
    expect(tokens).toHaveLength(1)
    if (tokens[0].type === 'p') {
      expect(tokens[0].tokens).toContainEqual({ type: 'strong', value: '重点' })
    }
  })

  it('仅允许 http/https 链接', () => {
    const tokens = parseMarkdown('[官网](https://example.com) 与 [坏链](javascript:alert(1))')
    const p = tokens[0]
    if (p.type === 'p') {
      const links = p.tokens.filter((t) => t.type === 'link')
      expect(links).toHaveLength(1)
      expect((links[0] as { href: string }).href).toMatch(/^https:\/\/example\.com\/?$/)
      // javascript: 链接降级为纯文本，保留可见文本（不含可点击 link token）
      const texts = p.tokens.filter((t) => t.type === 'text').map((t) => (t as { value: string }).value)
      expect(texts.join('')).toContain('坏链')
      expect(links.some((l) => (l as { href: string }).href.includes('javascript'))).toBe(false)
    }
  })

  it('script 标签被转义为纯文本', () => {
    const tokens = parseMarkdown('<script>alert(1)</script>')
    const json = JSON.stringify(tokens)
    expect(json).not.toContain('<script>')
    expect(json).toContain('&lt;script&gt;')
  })

  it('img onerror 等内联事件被转义', () => {
    const tokens = parseMarkdown('<img src=x onerror=alert(1)>')
    const json = JSON.stringify(tokens)
    expect(json).not.toContain('<img')
    expect(json).toContain('&lt;img')
  })

  it('保留普通段落文本', () => {
    const tokens = parseMarkdown('一段普通文字')
    expect(tokens).toEqual([{ type: 'p', tokens: [{ type: 'text', value: '一段普通文字' }] }])
  })
})
