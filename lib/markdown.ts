/**
 * 轻量 Markdown 子集解析器。
 * 仅支持 h2/h3、无序列表、加粗、http(s) 链接；其余一切 HTML 字符转义为实体，
 * 不引入 MDX/第三方依赖，杜绝 XSS。
 */

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'strong'; value: string }
  | { type: 'link'; text: string; href: string }

export type MarkdownToken =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: InlineToken[][] }
  | { type: 'p'; tokens: InlineToken[] }

/** 转义 HTML 危险字符。所有进入 token 的文本都经过这里。 */
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** 解析行内标记，输入为原始文本，输出已转义的 token。 */
function parseInline(raw: string): InlineToken[] {
  const tokens: InlineToken[] = []
  // 依次匹配加粗、链接，其余作为文本。用正则捕获顺序推进。
  const pattern = /(\*\*([^*]+)\*\*)|(\[([^\]]+)\]\(([^)]+)\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  const pushText = (text: string) => {
    if (!text) return
    const prev = tokens[tokens.length - 1]
    if (prev && prev.type === 'text') prev.value += escapeHtml(text)
    else tokens.push({ type: 'text', value: escapeHtml(text) })
  }

  while ((match = pattern.exec(raw)) !== null) {
    pushText(raw.slice(lastIndex, match.index))
    if (match[2] !== undefined) {
      // 加粗
      tokens.push({ type: 'strong', value: escapeHtml(match[2]) })
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const text = escapeHtml(match[4])
      // 用 URL 解析校验协议，并用 href 重建安全 URL，杜绝属性注入。
      // 不接受引号、空白等危险字符（new URL 会保留它们，需显式拒绝）。
      const rawHref = match[5]
      let safeHref: string | null = null
      if (!/[\s"']/.test(rawHref)) {
        try {
          const url = new URL(rawHref)
          if (url.protocol === 'http:' || url.protocol === 'https:') {
            safeHref = url.href
          }
        } catch {
          safeHref = null
        }
      }
      if (safeHref) {
        tokens.push({ type: 'link', text, href: safeHref })
      } else {
        // 非法协议或危险字符降级为纯文本，保留可见文字
        pushText(match[4])
      }
    }
    lastIndex = match.index + match[0].length
  }
  pushText(raw.slice(lastIndex))

  return tokens.length ? tokens : [{ type: 'text', value: '' }]
}

/** 将源文本解析为 token 数组。 */
export function parseMarkdown(src: string): MarkdownToken[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const tokens: MarkdownToken[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (line.startsWith('## ')) {
      tokens.push({ type: 'h2', text: escapeHtml(line.slice(3)) })
      i++
      continue
    }
    if (line.startsWith('### ')) {
      tokens.push({ type: 'h3', text: escapeHtml(line.slice(4)) })
      i++
      continue
    }
    if (line.startsWith('- ')) {
      const items: InlineToken[][] = []
      while (i < lines.length && lines[i].startsWith('- ')) {
        items.push(parseInline(lines[i].slice(2)))
        i++
      }
      tokens.push({ type: 'ul', items })
      continue
    }
    if (line.trim() === '') {
      i++
      continue
    }

    // 普通段落：连续非空且非块级标记的行合并为一段
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('## ') &&
      !lines[i].startsWith('### ') &&
      !lines[i].startsWith('- ')
    ) {
      para.push(lines[i])
      i++
    }
    tokens.push({ type: 'p', tokens: parseInline(para.join(' ')) })
  }

  return tokens
}
