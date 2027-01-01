'use client'

import { useEffect, useRef, useState } from 'react'
import type { SiteAgentPageContext } from '@/lib/site-agent/types'
import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from './events'
import { SiteAgentWorkspace } from './workspace'

const OPEN_EVENT: typeof SITE_AGENT_OPEN_EVENT = 'site-agent:open'

export function SiteAgentDrawer({
  modelConfigured = false,
  modelApiKeyMask = null,
}: {
  modelConfigured?: boolean
  modelApiKeyMask?: string | null
} = {}) {
  const [open, setOpen] = useState(false)
  const [context, setContext] = useState<SiteAgentPageContext | undefined>(undefined)
  const [prompt, setPrompt] = useState<string | undefined>(undefined)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<SiteAgentOpenDetail>).detail
      setContext(detail?.context)
      setPrompt(detail?.prompt)
      setOpen(true)
    }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  useEffect(() => {
    if (!open) {
      return
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus()
    }
  }, [open])

  if (!open) {
    return null
  }

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className="fixed inset-0 z-40 bg-ink-primary/40"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="全站 Agent 抽屉"
        className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-lg overflow-y-auto border-l border-surface-border bg-surface-canvas p-4 shadow-hero sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-body-sm font-semibold text-ink-primary">全站 Agent</p>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="关闭 Agent 抽屉"
            className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-3 text-body-sm text-ink-primary focus-ring"
          >
            关闭
          </button>
        </div>
        <SiteAgentWorkspace
          compact
          initialContext={context}
          initialPrompt={prompt}
          modelConfigured={modelConfigured}
          modelApiKeyMask={modelApiKeyMask}
        />
      </aside>
    </>
  )
}
