'use client'

import { useEffect, useRef, useState } from 'react'
import type { SiteAgentPageContext, SiteAgentResponse } from '@/lib/site-agent/types'
import { AgentEvidenceCard } from './evidence-card'

export interface SiteAgentWorkspaceProps {
  compact?: boolean
  initialContext?: SiteAgentPageContext
  initialPrompt?: string
  modelConfigured?: boolean
  modelApiKeyMask?: string | null
  quickTasks?: readonly string[]
}

const DEFAULT_QUICK_TASKS = [
  '有哪些关于基准污染的知识条目？',
  '对比已发布助手的九维度评分',
  '解释九维度评测方法论',
  '社区里有哪些已发布话题？',
] as const

interface ChatTurn {
  question: string
  response: SiteAgentResponse | null
  error?: string
}

type SiteAgentResponseBody = Partial<SiteAgentResponse> & {
  modelApiKeyMask?: string | null
  error?: string
  rateLimited?: boolean
}

export function siteAgentErrorMessage(status: number, body: SiteAgentResponseBody): string {
  if (status === 429 && body.reply) {
    return body.reply
  }
  return body.error ?? 'Agent 暂时不可用，请稍后再试'
}

export function siteAgentModelBadge(configured: boolean, mask?: string | null): string {
  return configured ? `共享模型已启用${mask ? ` · ${mask}` : ''}` : '站内确定性模式'
}

/** 从 /api/site-agent（与 askSiteAgentAction 同构）响应同步运行状态与掩码，不接触密钥。 */
export function siteAgentModelStateFromResponse(body: SiteAgentResponseBody): {
  configured: boolean
  modelApiKeyMask: string | null
} {
  return {
    configured: body.modelConfigured ?? false,
    modelApiKeyMask: body.modelApiKeyMask ?? null,
  }
}

export function SiteAgentWorkspace({
  compact = false,
  initialContext,
  initialPrompt,
  modelConfigured = false,
  modelApiKeyMask = null,
  quickTasks = DEFAULT_QUICK_TASKS,
}: SiteAgentWorkspaceProps) {
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [busy, setBusy] = useState(false)
  const [modelState, setModelState] = useState({
    configured: modelConfigured,
    modelApiKeyMask,
  })
  const startedRef = useRef(false)

  async function ask(question: string, context?: SiteAgentPageContext) {
    const text = question.trim().slice(0, 800)
    if (!text || busy) {
      return
    }
    setBusy(true)
    setInput('')
    setTurns((prev) => [...prev, { question: text, response: null }])
    try {
      const response = await fetch('/api/site-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, context: context ?? initialContext }),
      })
      const body = await response.json() as SiteAgentResponseBody
      if (!response.ok || !body.reply) {
        throw new Error(siteAgentErrorMessage(response.status, body))
      }
      const parsed: SiteAgentResponse = {
        reply: body.reply,
        steps: body.steps ?? [],
        evidence: body.evidence ?? [],
        followUps: body.followUps ?? [],
        degraded: body.degraded ?? true,
        modelConfigured: body.modelConfigured ?? false,
      }
      setModelState(siteAgentModelStateFromResponse(body))
      setTurns((prev) => {
        const next = [...prev]
        next[next.length - 1] = { question: text, response: parsed }
        return next
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Agent 暂时不可用'
      setTurns((prev) => {
        const next = [...prev]
        next[next.length - 1] = { question: text, response: null, error: message }
        return next
      })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (startedRef.current || !initialPrompt) {
      return
    }
    startedRef.current = true
    void ask(initialPrompt, initialContext)
    // 仅首次带入页面上下文提示时自动发起一次对话。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt])

  return (
    <section aria-label="全站 Agent 工作台" className={compact ? 'space-y-4' : 'space-y-6'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-section font-semibold text-ink-primary">
          {compact ? '让 Agent 解读本页' : '告诉 Agent 你想完成什么评测任务'}
        </h2>
        <span className="rounded-pill bg-surface-subtle px-3 py-1 text-xs text-ink-secondary">
          {siteAgentModelBadge(modelState.configured, modelState.modelApiKeyMask)}
        </span>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void ask(input)
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label className="sr-only" htmlFor={compact ? 'site-agent-input-compact' : 'site-agent-input'}>
          输入评测任务
        </label>
        <input
          id={compact ? 'site-agent-input-compact' : 'site-agent-input'}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={800}
          placeholder="例如：有哪些关于基准污染的知识条目？"
          className="min-h-11 flex-1 rounded-card border border-surface-border bg-surface-card px-4 text-body-sm text-ink-primary focus-ring"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-ink-inverse focus-ring"
        >
          {busy ? '执行中…' : '交给 Agent'}
        </button>
      </form>
      {!compact ? (
        <div className="flex flex-wrap gap-2">
          {quickTasks.map((task) => (
            <button
              key={task}
              type="button"
              onClick={() => { void ask(task) }}
              className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-card px-3 text-body-sm text-ink-primary hover:bg-surface-subtle focus-ring"
            >
              {task}
            </button>
          ))}
        </div>
      ) : null}
      {turns.length > 0 ? (
        <ol className="space-y-4">
          {turns.map((turn, index) => (
            <li key={`${index}-${turn.question}`} className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card">
              <p className="text-body-sm font-semibold text-ink-primary">{`问：${turn.question}`}</p>
              {turn.error ? (
                <p className="mt-2 text-body-sm text-brand-coral">{turn.error}</p>
              ) : turn.response ? (
                <div className="mt-3 space-y-3">
                  <p className="text-body-sm text-ink-secondary">{turn.response.reply}</p>
                  {turn.response.steps.length > 0 ? (
                    <ul className="space-y-1">
                      {turn.response.steps.map((step, stepIndex) => (
                        <li key={`${step.tool}-${stepIndex}`} className="text-xs text-ink-muted">
                          {`${step.status === 'done' ? '·' : '×'} ${step.label}：${step.detail}`}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {turn.response.evidence.length > 0 ? (
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {turn.response.evidence.map((evidence, evIndex) => (
                        <AgentEvidenceCard key={`${evidence.href}-${evIndex}`} evidence={evidence} />
                      ))}
                    </ul>
                  ) : null}
                  {turn.response.followUps.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {turn.response.followUps.map((followUp) => (
                        <button
                          key={followUp}
                          type="button"
                          onClick={() => { void ask(followUp) }}
                          className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-subtle px-3 text-xs text-ink-primary focus-ring"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="mt-2 text-body-sm text-ink-muted">Agent 正在检索站内证据…</p>
              )}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  )
}
