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

/** 判断主机名是否为私网、环回、链路本地或保留地址，阻断内网 SSRF。 */
function isPrivateOrReservedHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true
  }
  if (host.includes(':')) {
    if (host.startsWith('::ffff:')) {
      const tail = host.slice(7)
      if (tail.includes('.')) {
        return isPrivateOrReservedHost(tail)
      }
      // URL 会把 ::ffff:127.0.0.1 规范化为 ::ffff:7f00:1，需还原成 IPv4 再判定。
      const groups = tail.split(':').map((part) => parseInt(part, 16))
      if (groups.length === 2 && groups.every((part) => Number.isFinite(part))) {
        const ipv4 = `${groups[0] >> 8}.${groups[0] & 0xff}.${groups[1] >> 8}.${groups[1] & 0xff}`
        return isPrivateOrReservedHost(ipv4)
      }
      return true
    }
    const normalized = host
    const firstGroup = parseInt(normalized.split(':')[0] ?? '0', 16)
    if (Number.isNaN(firstGroup)) {
      return true
    }
    // ::1 环回、fc00::/7 唯一本地、fe80::/10 链路本地、:: 未指定
    return firstGroup === 0 || (firstGroup >= 0xfc00 && firstGroup <= 0xfdff)
      || (firstGroup >= 0xfe80 && firstGroup <= 0xfebf)
  }
  const parts = host.split('.')
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) {
    return false
  }
  const [a, b] = parts.map(Number)
  if (a === 10 || a === 127 || a === 0
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127)
    || a >= 224) {
    return true
  }
  return false
}

/**
 * 规范化模型服务地址：仅允许公网 https 或本机开发 http（localhost / 127.0.0.1，含端口）。
 * 拒绝私网/环回/链路本地目标，避免出站请求触达内网；非法地址抛出 AgentConfigError。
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
  const host = parsed.hostname.toLowerCase()
  const isLocalHost = host === 'localhost' || host === '127.0.0.1'
  const isHttps = parsed.protocol === 'https:'
  const allowDevLocalHttp = process.env.NODE_ENV !== 'production'
  const isLocalHttp = parsed.protocol === 'http:' && isLocalHost && allowDevLocalHttp
  if (!isHttps && !isLocalHttp) {
    throw new AgentConfigError('模型服务地址仅允许 https 或本机开发地址 http://localhost / http://127.0.0.1')
  }
  if (!isLocalHttp && isPrivateOrReservedHost(host)) {
    throw new AgentConfigError('模型服务地址不能指向内网、环回或保留 IP')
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
