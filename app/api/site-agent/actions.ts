'use server'

import { headers } from 'next/headers'
import type { SiteAgentPageContext, SiteAgentResponse } from '@/lib/site-agent/types'
import { handleSiteAgentTurn } from './service'

export type AskSiteAgentResult = SiteAgentResponse & {
  modelApiKeyMask: string | null
  rateLimited?: true
  error?: string
}

export async function askSiteAgentAction(input: {
  message: string
  context?: SiteAgentPageContext
}): Promise<AskSiteAgentResult> {
  const incoming = await headers()
  const forwarded = new Headers()
  incoming.forEach((value, key) => forwarded.set(key, value))
  const result = await handleSiteAgentTurn(input, forwarded)
  if (!result.ok) {
    return {
      reply: result.body.error,
      steps: [],
      evidence: [],
      followUps: [],
      degraded: true,
      modelConfigured: false,
      modelApiKeyMask: null,
      error: result.body.error,
    }
  }
  return result.body
}
