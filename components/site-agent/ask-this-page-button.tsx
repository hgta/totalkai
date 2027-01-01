'use client'

import type { SiteAgentPageContext } from '@/lib/site-agent/types'
import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from './events'

const OPEN_EVENT: typeof SITE_AGENT_OPEN_EVENT = 'site-agent:open'

export function AskThisPageButton({ context }: { context: SiteAgentPageContext }) {
  const open = () => {
    const detail: SiteAgentOpenDetail = {
      context,
      prompt: context.title
        ? `请解读本页「${context.title}」并给出可复核证据`
        : '请解读本页内容并给出可复核证据',
    }
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail }))
  }
  return (
    <button
      type="button"
      onClick={open}
      className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-4 text-sm font-semibold text-ink-inverse hover:bg-brand-teal focus-ring"
    >
      交给 Agent 解读本页
    </button>
  )
}
