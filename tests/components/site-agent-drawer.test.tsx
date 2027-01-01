import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AskThisPageButton } from '@/components/site-agent/ask-this-page-button'
import { SITE_AGENT_OPEN_EVENT } from '@/components/site-agent/events'
import { SiteAgentDrawer } from '@/components/site-agent/drawer'

describe('全局 Agent 抽屉与页面上下文注入', () => {
  it('未打开时不渲染遮罩或工作台', () => {
    expect(renderToStaticMarkup(<SiteAgentDrawer />)).toBe('')
  })

  it('内容页按钮通过统一事件携带类型、slug 与标题', () => {
    const html = renderToStaticMarkup(
      <AskThisPageButton context={{ type: 'wiki', slug: 'contamination', title: '基准污染' }} />,
    )
    expect(html).toContain('交给 Agent 解读本页')
    expect(html).toContain('min-h-11')
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/ask-this-page-button.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain(SITE_AGENT_OPEN_EVENT)
    expect(source).toContain('new CustomEvent')
  })

  it('抽屉监听打开事件并渲染紧凑型工作台与关闭控件', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/drawer.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain('window.addEventListener')
    expect(source).toContain(SITE_AGENT_OPEN_EVENT)
    expect(source).toContain('<SiteAgentWorkspace')
    expect(source).toContain('compact')
    expect(source).toContain('aria-label="关闭 Agent 抽屉"')
  })

  it('模态抽屉提供遮罩关闭、Esc 关闭、滚动锁定与关闭后焦点归还', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/drawer.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain("event.key === 'Escape'")
    expect(source).toContain("document.body.style.overflow = 'hidden'")
    expect(source).toContain('previousFocusRef.current?.focus()')
    expect(source).toContain('closeButtonRef.current?.focus()')
    expect(source).toContain('onClick={() => setOpen(false)}')
    expect(source).toContain('aria-hidden="true"')
  })

  it('三个内容详情页均提供「交给 Agent 解读本页」入口', () => {
    for (const relative of [
      '../../app/wiki/[slug]/page.tsx',
      '../../app/assistants/[slug]/page.tsx',
      '../../app/reviews/[slug]/page.tsx',
    ]) {
      const source = readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')
      expect(source, relative).toContain('<AskThisPageButton')
    }
  })
})
