import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { getEnv } from '@/lib/env'

export const SITE_AGENT_SESSION_COOKIE = 'totalk_site_agent'
export const SITE_AGENT_SESSION_MAX_AGE = 60 * 60 * 24 * 7

const ID_PATTERN = /^[0-9a-f]{32}$/
const MAC_PATTERN = /^[0-9a-f]{64}$/

function sign(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value, 'utf8').digest('hex')
}

export function signSiteAgentSession(id: string, secret: string = getEnv().SESSION_SECRET): string {
  return `${id}.${sign(id, secret)}`
}

export function verifySiteAgentSession(
  cookie: string | undefined | null,
  secret: string = getEnv().SESSION_SECRET,
): string | null {
  if (!cookie || !secret) {
    return null
  }
  const dot = cookie.lastIndexOf('.')
  if (dot < 0) {
    return null
  }
  const id = cookie.slice(0, dot)
  const mac = cookie.slice(dot + 1)
  if (!ID_PATTERN.test(id) || !MAC_PATTERN.test(mac)) {
    return null
  }
  const expected = Buffer.from(sign(id, secret), 'hex')
  const actual = Buffer.from(mac, 'hex')
  return expected.length === actual.length && timingSafeEqual(actual, expected) ? id : null
}

export function readCookieValue(headers: Headers, name: string): string | undefined {
  const raw = headers.get('cookie')
  if (!raw) {
    return undefined
  }
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0 || part.slice(0, eq).trim() !== name) {
      continue
    }
    const value = part.slice(eq + 1).trim()
    try {
      return decodeURIComponent(value)
    } catch {
      return value
    }
  }
  return undefined
}

export function readSiteAgentSession(headers: Headers): string | null {
  return verifySiteAgentSession(readCookieValue(headers, SITE_AGENT_SESSION_COOKIE))
}

export function issueSiteAgentSessionCookie(secret?: string) {
  const id = randomBytes(16).toString('hex')
  return {
    name: SITE_AGENT_SESSION_COOKIE,
    value: signSiteAgentSession(id, secret),
    options: {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      maxAge: SITE_AGENT_SESSION_MAX_AGE,
      secure: process.env.NODE_ENV === 'production',
    },
  }
}
