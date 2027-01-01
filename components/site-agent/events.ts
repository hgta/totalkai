import type { SiteAgentPageContext } from '@/lib/site-agent/types'

export const SITE_AGENT_OPEN_EVENT = 'site-agent:open'

export interface SiteAgentOpenDetail {
  context: SiteAgentPageContext
  prompt?: string
}
