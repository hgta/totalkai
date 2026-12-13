import { parseMarkdown, type InlineToken, type MarkdownToken } from '@/lib/markdown'

/** 把行内 token 渲染为 React 元素（文本已由解析器转义）。 */
function renderInline(tokens: InlineToken[]) {
  return tokens.map((t, i) => {
    if (t.type === 'strong') return <strong key={i}>{t.value}</strong>
    if (t.type === 'link') {
      return (
        <a key={i} href={t.href} target="_blank" rel="noopener noreferrer" className="text-slate-700 underline">
          {t.text}
        </a>
      )
    }
    return <span key={i}>{t.value}</span>
  })
}

/** 把 token 数组渲染为受控的 HTML 子集。 */
export function MarkdownContent({ source }: { source: string }) {
  const tokens: MarkdownToken[] = parseMarkdown(source)
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
      {tokens.map((t, i) => {
        if (t.type === 'h2') {
          return (
            <h2 key={i} className="mt-4 text-lg font-semibold text-slate-900 first:mt-0">
              {t.text}
            </h2>
          )
        }
        if (t.type === 'h3') {
          return (
            <h3 key={i} className="mt-3 text-base font-semibold text-slate-900 first:mt-0">
              {t.text}
            </h3>
          )
        }
        if (t.type === 'ul') {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {t.items.map((item, j) => (
                <li key={j}>{renderInline(item)}</li>
              ))}
            </ul>
          )
        }
        return <p key={i}>{renderInline(t.tokens)}</p>
      })}
    </div>
  )
}
