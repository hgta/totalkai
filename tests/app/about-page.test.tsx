import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import AboutPage from '@/app/about/page'

describe('/about 社区内容与众测口径', () => {
  it('含社区众测非官方评分与先审后显口径', () => {
    const html = renderToStaticMarkup(<AboutPage />)
    expect(html).toContain('社区内容与众测口径')
    expect(html).toContain('社区众测 · 非官方评分')
    expect(html).toContain('先审后显')
    expect(html).toContain('不计入官方评分')
    expect(html).toContain('贡献数')
  })

  it('含全站 Agent 与共享模型接入说明及独立运行记录口径', () => {
    const html = renderToStaticMarkup(<AboutPage />)
    expect(html).toContain('全站 Agent 与模型接入说明')
    expect(html).toContain('火山引擎方舟')
    expect(html).toContain('OpenAI 兼容')
    expect(html).toContain('加密存储')
    expect(html).toContain('掩码')
    expect(html).toContain('站内确定性模式')
    expect(html).toContain('不计入官方评分')
    expect(html).toContain('href="/admin/agent"')
  })
})
