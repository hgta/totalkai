// lib/agent/providers.ts
/** 模型接入配置非法时抛出的错误。 */
export class AgentConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AgentConfigError'
  }
}

/** 火山引擎方舟默认 OpenAI 兼容端点。 */
export const VOLCENGINE_ARK_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3'

/** 模型提供方预设；自定义端点由用户填写完整 baseUrl。 */
export const PROVIDER_PRESETS = {
  volcengine: {
    label: '火山引擎方舟',
    baseUrl: VOLCENGINE_ARK_BASE_URL,
    defaultModel: 'doubao-pro-32k',
  },
  'openai-compatible': {
    label: 'OpenAI 兼容',
    baseUrl: '',
    defaultModel: '',
  },
} as const

const CHAT_COMPLETIONS_SUFFIX = '/chat/completions'

/**
 * 规范化模型服务地址：仅允许 https 或本机开发 http（localhost / 127.0.0.1，含端口）。
 * 去掉首尾空白与路径尾斜杠，非法地址抛出 AgentConfigError。
 */
export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw new AgentConfigError('模型服务地址不能为空')
  }
  if (/\s/.test(trimmed)) {
    throw new AgentConfigError('模型服务地址不能包含空白字符')
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new AgentConfigError('模型服务地址格式不正确，需为完整 URL')
  }
  const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  const isHttps = parsed.protocol === 'https:'
  const isLocalHttp = parsed.protocol === 'http:' && isLocalHost
  if (!isHttps && !isLocalHttp) {
    throw new AgentConfigError('模型服务地址仅允许 https 或本机开发地址 http://localhost / http://127.0.0.1')
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new AgentConfigError('模型服务地址不能包含账号密码、查询参数或锚点')
  }
  const path = parsed.pathname.replace(/\/+$/, '')
  return `${parsed.origin}${path}`
}

/** 判断地址是否符合模型服务白名单。 */
export function isAllowedEndpoint(url: string): boolean {
  try {
    normalizeBaseUrl(url)
    return true
  } catch {
    // 地址校验失败即视为不安全端点。
    return false
  }
}

/** 解析 chat completions 地址，已包含后缀时不重复拼接。 */
export function resolveChatCompletionsUrl(baseUrl: string): string {
  const normalized = normalizeBaseUrl(baseUrl)
  return normalized.endsWith(CHAT_COMPLETIONS_SUFFIX)
    ? normalized
    : `${normalized}${CHAT_COMPLETIONS_SUFFIX}`
}
