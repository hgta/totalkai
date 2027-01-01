import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AgentEvidenceCard } from '@/components/site-agent/evidence-card'
import {
  SiteAgentWorkspace,
  siteAgentErrorMessage,
  siteAgentModelBadge,
  siteAgentModelStateFromResponse,
} from '@/components/site-agent/workspace'
import { makeEvidence } from '@/lib/site-agent/types'

describe('首页 Agent 工作台与证据卡', () => {
  it('首屏可见输入、快捷任务与运行模式，且只调用 /api/site-agent', () => {
    const html = renderToStaticMarkup(
      <SiteAgentWorkspace modelConfigured modelApiKeyMask="****9876" />,
    )
    expect(html).toContain('告诉 Agent 你想完成什么评测任务')
    expect(html).toContain('交给 Agent')
    expect(html).toContain('有哪些关于基准污染的知识条目？')
    expect(html).toContain('共享模型已启用 · ****9876')
    expect(html).not.toContain('ark-sk-')
    expect(html).not.toContain('v1:')
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/workspace.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain("fetch('/api/site-agent'")
    expect(source).not.toContain('apiKey')
  })

  it('证据卡展示链接、来源类型与示例预览标注', () => {
    const preview = makeEvidence({
      title: '示例预览 · 九维度对比',
      summary: '示例助手·甲、示例助手·乙',
      href: '/compare',
      source: 'sample-preview',
    })
    const html = renderToStaticMarkup(<AgentEvidenceCard evidence={preview} />)
    expect(html).toContain('href="/compare"')
    expect(html).toContain('来源：示例预览 · 非真实评测结论')
    expect(html).toContain('min-h-11')
  })

  it('确定性模式展示清晰的状态标签与 44px 交互区域', () => {
    const html = renderToStaticMarkup(<SiteAgentWorkspace compact />)
    expect(html).toContain('让 Agent 解读本页')
    expect(html).toContain('站内确定性模式')
    expect(html).toContain('min-h-11')
    expect(html).toContain('focus-ring')
  })

  it('429 响应展示响应体中的限流文案，其他错误保留错误字段或通用提示', () => {
    expect(siteAgentErrorMessage(429, { reply: '请求过于频繁，请稍后再试。', rateLimited: true }))
      .toBe('请求过于频繁，请稍后再试。')
    expect(siteAgentErrorMessage(500, { error: '服务异常', reply: '忽略此文案' }))
      .toBe('服务异常')
    expect(siteAgentErrorMessage(503, {}))
      .toBe('Agent 暂时不可用，请稍后再试')
  })

  it('共享模型响应仅提取运行模式与掩码更新徽标，不接触完整密钥', () => {
    expect(siteAgentModelStateFromResponse({
      modelConfigured: true,
      modelApiKeyMask: '****9876',
    })).toEqual({ configured: true, modelApiKeyMask: '****9876' })
    expect(siteAgentModelStateFromResponse({
      modelConfigured: false,
      modelApiKeyMask: null,
    })).toEqual({ configured: false, modelApiKeyMask: null })
    expect(siteAgentModelStateFromResponse({})).toEqual({ configured: false, modelApiKeyMask: null })
    expect(siteAgentModelBadge(true, '****9876')).toBe('共享模型已启用 · ****9876')
    expect(siteAgentModelBadge(false, null)).toBe('站内确定性模式')

    const html = renderToStaticMarkup(
      <SiteAgentWorkspace compact modelConfigured modelApiKeyMask="****9876" />,
    )
    expect(html).toContain('共享模型已启用 · ****9876')
    expect(html).not.toContain('v1:')
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/workspace.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain('setModelState(siteAgentModelStateFromResponse(body))')
  })
})
