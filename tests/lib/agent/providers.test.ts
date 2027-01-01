// tests/lib/agent/providers.test.ts
import { describe, expect, it } from 'vitest'
import {
  AgentConfigError,
  PROVIDER_PRESETS,
  VOLCENGINE_ARK_BASE_URL,
  isAllowedEndpoint,
  normalizeBaseUrl,
  resolveChatCompletionsUrl,
} from '@/lib/agent/providers'

describe('模型服务地址预设与白名单', () => {
  it('火山引擎预设地址与提供方配置一致', () => {
    expect(VOLCENGINE_ARK_BASE_URL).toBe('https://ark.cn-beijing.volces.com/api/v3')
    expect(PROVIDER_PRESETS.volcengine.baseUrl).toBe(VOLCENGINE_ARK_BASE_URL)
    expect(PROVIDER_PRESETS['openai-compatible']).toBeDefined()
  })

  it('规范化地址去掉首尾空白与尾斜杠', () => {
    expect(normalizeBaseUrl('  https://api.example.com/v1///  ')).toBe('https://api.example.com/v1')
    expect(normalizeBaseUrl(`${VOLCENGINE_ARK_BASE_URL}/`)).toBe(VOLCENGINE_ARK_BASE_URL)
    expect(normalizeBaseUrl('http://localhost:8000/v1/')).toBe('http://localhost:8000/v1')
    expect(normalizeBaseUrl('http://127.0.0.1:9000///')).toBe('http://127.0.0.1:9000')
  })

  it('生成 chat completions 地址且不重复拼接', () => {
    expect(resolveChatCompletionsUrl(VOLCENGINE_ARK_BASE_URL))
      .toBe('https://ark.cn-beijing.volces.com/api/v3/chat/completions')
    expect(resolveChatCompletionsUrl('https://api.example.com/v1/chat/completions'))
      .toBe('https://api.example.com/v1/chat/completions')
    expect(resolveChatCompletionsUrl('https://api.example.com/v1/chat/completions/'))
      .toBe('https://api.example.com/v1/chat/completions')
  })

  it('isAllowedEndpoint 仅放行 https 与本机开发 http', () => {
    expect(isAllowedEndpoint(VOLCENGINE_ARK_BASE_URL)).toBe(true)
    expect(isAllowedEndpoint('https://api.openai.com/v1')).toBe(true)
    expect(isAllowedEndpoint('http://localhost:3000/v1')).toBe(true)
    expect(isAllowedEndpoint('http://127.0.0.1:8080/v1')).toBe(true)
    expect(isAllowedEndpoint('http://api.example.com/v1')).toBe(false)
    expect(isAllowedEndpoint('http://192.168.1.10/v1')).toBe(false)
    expect(isAllowedEndpoint('javascript:alert(1)')).toBe(false)
    expect(isAllowedEndpoint('file:///etc/passwd')).toBe(false)
    expect(isAllowedEndpoint('ftp://example.com/v1')).toBe(false)
    expect(isAllowedEndpoint('https://user:pass@example.com/v1')).toBe(false)
    expect(isAllowedEndpoint('')).toBe(false)
    expect(isAllowedEndpoint('不是地址')).toBe(false)
  })

  it('拒绝指向私网、环回与链路本地地址的公网 https 端点', () => {
    for (const url of [
      'https://192.168.1.10/v1',
      'https://10.0.0.5/v1',
      'https://172.16.2.3/v1',
      'https://169.254.169.254/latest/meta-data',
      'https://127.0.0.1/v1',
      'https://[::1]/v1',
      'https://[::ffff:7f00:1]/v1',
      'https://[::ffff:c0a8:101]/v1',
      'https://[::ffff:127.0.0.1]/v1',
      'https://[fe80::1]/v1',
      'https://service.internal/v1',
    ]) {
      expect(isAllowedEndpoint(url), url).toBe(false)
      expect(() => normalizeBaseUrl(url)).toThrow(AgentConfigError)
    }
  })

  it('非法地址抛出语义明确的 AgentConfigError', () => {
    expect(() => normalizeBaseUrl('')).toThrow(AgentConfigError)
    expect(() => normalizeBaseUrl('http://evil.example.com/v1')).toThrow(/https|本机/)
    expect(() => normalizeBaseUrl('javascript:alert(1)')).toThrow(/https|本机/)
    expect(() => resolveChatCompletionsUrl('http://evil.example.com/v1')).toThrow(AgentConfigError)
  })
})
