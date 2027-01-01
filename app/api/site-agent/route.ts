import { NextResponse } from 'next/server'
import { handleSiteAgentTurn } from './service'
import { issueSiteAgentSessionCookie, readSiteAgentSession } from '@/lib/site-agent/session'

export const dynamic = 'force-dynamic'

function withSessionCookie(response: NextResponse, headers: Headers): NextResponse {
  if (readSiteAgentSession(headers)) {
    return response
  }
  const cookie = issueSiteAgentSessionCookie()
  response.cookies.set(cookie.name, cookie.value, cookie.options)
  return response
}

export async function POST(request: Request): Promise<NextResponse> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return withSessionCookie(NextResponse.json({ error: '请求格式不正确' }, { status: 400 }), request.headers)
  }
  const result = await handleSiteAgentTurn(raw, request.headers)
  if (!result.ok) {
    return withSessionCookie(NextResponse.json(result.body, { status: result.status }), request.headers)
  }
  if (result.status === 429) {
    return withSessionCookie(NextResponse.json(result.body, {
      status: 429,
      headers: { 'Retry-After': String(result.retryAfterSeconds) },
    }), request.headers)
  }
  return withSessionCookie(NextResponse.json(result.body, { status: 200 }), request.headers)
}
