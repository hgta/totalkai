// components/agent/harness-panel.tsx
'use client'

import { useActionState, useEffect, useState } from 'react'
import { runHarnessAction } from '@/app/agent/actions'
import { INITIAL_AGENT_FORM_STATE } from '@/app/agent/form-state'
import type { AgentConnectionView, AgentRunItemView, AgentRunView } from '@/lib/agent/queries'
import {
  DEFAULT_AGENT_CASES,
  normalizeRunResult,
  scoringModeLabel,
  type RunSummary,
} from './presets'
import { RunDetailCard } from './run-detail-card'

interface EditableCase {
  title: string
  prompt: string
  rubric: string
  expectedKeywordsText: string
}

function toEditableCases(): EditableCase[] {
  return DEFAULT_AGENT_CASES.map((item) => ({
    title: item.title,
    prompt: item.prompt,
    rubric: item.rubric,
    expectedKeywordsText: item.expectedKeywords.join('、'),
  }))
}

function toCasesJson(cases: EditableCase[]): string {
  return JSON.stringify(cases.map((item) => ({
    title: item.title,
    prompt: item.prompt,
    rubric: item.rubric,
    expectedKeywords: item.expectedKeywordsText
      .split(/[,，、\n]/)
      .map((keyword) => keyword.trim())
      .filter(Boolean),
  })))
}

export function HarnessPanel({
  connections,
  runs,
  runItemsByRunId,
}: {
  connections: AgentConnectionView[]
  runs: AgentRunView[]
  runItemsByRunId: Record<string, AgentRunItemView[]>
}) {
  const [state, formAction, pending] = useActionState(runHarnessAction, INITIAL_AGENT_FORM_STATE)
  const [connectionId, setConnectionId] = useState(connections[0]?.id ?? '')
  const [scoringMode, setScoringMode] = useState<'keyword' | 'llm-judge'>('keyword')

  // 连接新增或删除后 revalidatePath 会更新 props，及时纠正失效的选中项。
  useEffect(() => {
    if (!connections.some((item) => item.id === connectionId)) {
      setConnectionId(connections[0]?.id ?? '')
    }
  }, [connections, connectionId])
  const [cases, setCases] = useState<EditableCase[]>(toEditableCases)

  const updateCase = (index: number, field: keyof EditableCase, value: string) => {
    setCases((prev) => prev.map((item, current) => (
      current === index ? { ...item, [field]: value } : item
    )))
  }

  const resultSummary: RunSummary | null = state.status === 'success'
    ? normalizeRunResult(state.result)
    : null
  const resultRunId = resultSummary?.runId ?? runs[0]?.id ?? null
  const resultItems = resultSummary?.items.length
    ? resultSummary.items
    : (resultRunId ? (runItemsByRunId[resultRunId] ?? []) : [])

  return (
    <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card">
      <h2 className="text-display font-semibold text-ink-primary">评测执行台</h2>
      <p className="mt-2 text-body-sm text-ink-secondary">
        选择模型连接与评分方式，编辑默认用例后提交；单次运行独立保存，不计入官方评分。
      </p>

      <form action={formAction} className="mt-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="harness-connection" className="block text-sm font-medium text-ink-primary">
              模型连接
            </label>
            <select
              id="harness-connection"
              name="connectionId"
              value={connectionId}
              onChange={(event) => setConnectionId(event.target.value)}
              required
              className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
            >
              {connections.length === 0 ? <option value="">暂无可用连接</option> : null}
              {connections.map((connection) => (
                <option key={connection.id} value={connection.id}>
                  {connection.name} · {connection.modelId}
                </option>
              ))}
            </select>
            {state.fieldErrors?.connectionId ? (
              <p className="mt-1 text-xs text-brand-coral">{state.fieldErrors.connectionId}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="harness-scoring" className="block text-sm font-medium text-ink-primary">
              评分方式
            </label>
            <select
              id="harness-scoring"
              name="scoringMode"
              value={scoringMode}
              onChange={(event) => setScoringMode(event.target.value as 'keyword' | 'llm-judge')}
              className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
            >
              <option value="keyword">关键词要点</option>
              <option value="llm-judge">LLM 裁判</option>
            </select>
          </div>
        </div>

        <input type="hidden" name="cases" value={toCasesJson(cases)} />

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-section font-semibold text-ink-primary">评测用例（内置 3 条，可编辑）</h3>
            <span className="text-xs text-ink-muted">评分口径：{scoringModeLabel(scoringMode)}</span>
          </div>
          {cases.map((item, index) => (
            <div key={index} className="rounded-card border border-surface-border bg-surface-subtle p-4">
              <p className="text-sm font-semibold text-ink-primary">用例 {index + 1}</p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`case-title-${index}`} className="block text-xs font-medium text-ink-secondary">
                    用例标题
                  </label>
                  <input
                    id={`case-title-${index}`}
                    name={`case-title-${index}`}
                    type="text"
                    value={item.title}
                    onChange={(event) => updateCase(index, 'title', event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-lg border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
                  />
                </div>
                <div>
                  <label htmlFor={`case-keywords-${index}`} className="block text-xs font-medium text-ink-secondary">
                    预期关键词（顿号或逗号分隔）
                  </label>
                  <input
                    id={`case-keywords-${index}`}
                    name={`case-keywords-${index}`}
                    type="text"
                    value={item.expectedKeywordsText}
                    onChange={(event) => updateCase(index, 'expectedKeywordsText', event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-lg border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`case-prompt-${index}`} className="block text-xs font-medium text-ink-secondary">
                    评测提示词
                  </label>
                  <textarea
                    id={`case-prompt-${index}`}
                    name={`case-prompt-${index}`}
                    rows={2}
                    value={item.prompt}
                    onChange={(event) => updateCase(index, 'prompt', event.target.value)}
                    className="mt-1 w-full rounded-lg border border-surface-border bg-surface-card px-3 py-2 text-sm text-ink-primary focus-ring"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`case-rubric-${index}`} className="block text-xs font-medium text-ink-secondary">
                    评分标准
                  </label>
                  <input
                    id={`case-rubric-${index}`}
                    name={`case-rubric-${index}`}
                    type="text"
                    value={item.rubric}
                    onChange={(event) => updateCase(index, 'rubric', event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-lg border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={pending || connections.length === 0}
          className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-ink-inverse hover:bg-brand-teal focus-ring disabled:opacity-60"
        >
          运行评测
        </button>
      </form>

      {state.message ? (
        <div
          role="alert"
          className={`mt-4 rounded-card border px-4 py-3 text-body-sm ${
            state.status === 'success'
              ? 'border-brand-teal bg-surface-subtle text-brand-teal'
              : 'border-brand-coral bg-surface-subtle text-brand-coral'
          }`}
        >
          {state.message}
        </div>
      ) : null}

      {resultSummary ? (
        <RunDetailCard summary={resultSummary} items={resultItems} title="本次运行结果" />
      ) : null}
    </section>
  )
}
