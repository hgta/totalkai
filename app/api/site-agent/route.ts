import { NextResponse } from 'next/server'
import { handleSiteAgentTurn } from './service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<NextResponse> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return NextResponse.json({ error: '请求格式不正确' }, { status: 400 })
  }
  const result = await handleSiteAgentTurn(raw, request.headers)
  if (!result.ok) {
    return NextResponse.json(result.body, { status: result.status })
  }
  if (result.status === 429) {
    return NextResponse.json(result.body, {
      status: 429,
      headers: { 'Retry-After': String(result.retryAfterSeconds) },
    })
  }
  return NextResponse.json(result.body, { status: 200 })
}
