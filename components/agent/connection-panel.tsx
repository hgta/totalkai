// components/agent/connection-panel.tsx
'use client'

import { useActionState, useState, useTransition } from 'react'
import {
  createConnectionAction,
  deleteConnectionAction,
  testConnectionAction,
} from '@/app/agent/actions'
import { INITIAL_AGENT_FORM_STATE } from '@/app/agent/form-state'
import { PROVIDER_PRESETS, VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'
import type { AgentConnectionView } from '@/lib/agent/queries'
import { applyProviderPreset, formatRunDateTime } from './presets'

type ProviderType = 'volcengine' | 'openai-compatible'

export function ConnectionPanel({
  connections,
  isAdmin,
}: {
  connections: AgentConnectionView[]
  isAdmin: boolean
}) {
  const [state, formAction, pending] = useActionState(createConnectionAction, INITIAL_AGENT_FORM_STATE)
  const [providerType, setProviderType] = useState<ProviderType>('volcengine')
  const [baseUrl, setBaseUrl] = useState(VOLCENGINE_ARK_BASE_URL)
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const fieldErrors = state.fieldErrors ?? {}

  const handleTest = (connectionId: string) => {
    startTransition(async () => {
      const result = await testConnectionAction({ connectionId })
      setFeedback({ ok: result.ok, message: result.message })
    })
  }

  const handleDelete = (connectionId: string) => {
    startTransition(async () => {
      const result = await deleteConnectionAction({ connectionId })
      setFeedback({ ok: result.ok, message: result.message })
    })
  }

  return (
    <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-display font-semibold text-ink-primary">模型连接管理</h2>
          <p className="mt-2 text-body-sm text-ink-secondary">
            API Key 仅以密文保存，列表只显示掩码；共享连接由管理员统一维护。
          </p>
        </div>
        <span className="rounded-pill bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
          {connections.length} 条连接
        </span>
      </div>

      <form action={formAction} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="connection-name" className="block text-sm font-medium text-ink-primary">
            连接名称
          </label>
          <input
            id="connection-name"
            name="name"
            type="text"
            required
            maxLength={60}
            placeholder="例如：火山主力订阅"
            className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
          />
          {fieldErrors.name ? <p className="mt-1 text-xs text-brand-coral">{fieldErrors.name}</p> : null}
        </div>

        <div>
          <label htmlFor="connection-provider" className="block text-sm font-medium text-ink-primary">
            模型提供方
          </label>
          <select
            id="connection-provider"
            name="providerType"
            value={providerType}
            onChange={(event) => {
              const next = event.target.value as ProviderType
              setProviderType(next)
              setBaseUrl(applyProviderPreset(next, baseUrl))
            }}
            className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
          >
            <option value="volcengine">{PROVIDER_PRESETS.volcengine.label}</option>
            <option value="openai-compatible">自定义 OpenAI 兼容</option>
          </select>
          {fieldErrors.providerType ? <p className="mt-1 text-xs text-brand-coral">{fieldErrors.providerType}</p> : null}
        </div>

        <div>
          <label htmlFor="connection-base-url" className="block text-sm font-medium text-ink-primary">
            Base URL
          </label>
          <input
            id="connection-base-url"
            name="baseUrl"
            type="text"
            required
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://ark.cn-beijing.volces.com/api/v3"
            className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
          />
          {fieldErrors.baseUrl ? <p className="mt-1 text-xs text-brand-coral">{fieldErrors.baseUrl}</p> : null}
        </div>

        <div>
          <label htmlFor="connection-model-id" className="block text-sm font-medium text-ink-primary">
            模型名 / Endpoint ID
          </label>
          <input
            id="connection-model-id"
            name="modelId"
            type="text"
            required
            maxLength={120}
            placeholder="doubao-pro-32k"
            className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
          />
          {fieldErrors.modelId ? <p className="mt-1 text-xs text-brand-coral">{fieldErrors.modelId}</p> : null}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="connection-api-key" className="block text-sm font-medium text-ink-primary">
            API Key
          </label>
          <input
            id="connection-api-key"
            name="apiKey"
            type="password"
            autoComplete="off"
            required
            className="mt-1.5 min-h-11 w-full rounded-card border border-surface-border bg-surface-card px-3 text-sm text-ink-primary focus-ring"
          />
          {fieldErrors.apiKey ? <p className="mt-1 text-xs text-brand-coral">{fieldErrors.apiKey}</p> : null}
        </div>

        {isAdmin ? (
          <label className="flex min-h-11 items-center gap-2 text-sm text-ink-secondary sm:col-span-2">
            <input
              type="checkbox"
              name="shared"
              value="true"
              className="h-4 w-4 rounded border-surface-border accent-brand-indigo focus-ring"
            />
            共享给全站（仅管理员生效）
          </label>
        ) : null}

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={pending || isPending}
            className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-ink-inverse hover:bg-brand-teal focus-ring disabled:opacity-60"
          >
            新增连接
          </button>
        </div>
      </form>

      {state.message || feedback ? (
        <div
          role="alert"
          className={`mt-4 rounded-card border px-4 py-3 text-body-sm ${
            feedback ? (feedback.ok ? 'border-brand-teal bg-surface-subtle text-brand-teal' : 'border-brand-coral bg-surface-subtle text-brand-coral')
              : (state.status === 'success' ? 'border-brand-teal bg-surface-subtle text-brand-teal' : 'border-brand-coral bg-surface-subtle text-brand-coral')
          }`}
        >
          {feedback ? feedback.message : state.message}
        </div>
      ) : null}

      <div className="mt-6">
        <h3 className="text-section font-semibold text-ink-primary">已配置连接</h3>
        {connections.length === 0 ? (
          <p className="mt-3 rounded-card border border-surface-border bg-surface-subtle p-4 text-body-sm text-ink-secondary">
            还没有模型连接，请先添加火山引擎方舟或 OpenAI 兼容端点。
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {connections.map((connection) => (
              <li
                key={connection.id}
                className="rounded-card border border-surface-border bg-surface-subtle p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink-primary">{connection.name}</span>
                      <span className="rounded-pill bg-brand-indigo px-2.5 py-0.5 text-xs text-ink-inverse">
                        {PROVIDER_PRESETS[connection.providerType]?.label ?? connection.providerType}
                      </span>
                      {connection.isShared ? (
                        <span className="rounded-pill bg-brand-teal px-2.5 py-0.5 text-xs text-ink-inverse">共享</span>
                      ) : null}
                      <span className={`rounded-pill px-2.5 py-0.5 text-xs font-medium ${
                        connection.status === 'active'
                          ? 'bg-brand-teal text-ink-inverse'
                          : 'bg-brand-coral text-ink-inverse'
                      }`}>
                        {connection.status === 'active' ? '正常' : '异常'}
                      </span>
                    </div>
                    <p className="break-all text-body-sm text-ink-secondary">
                      模型：{connection.modelId} · 密钥：{connection.apiKeyMask} · 地址：{connection.baseUrl}
                    </p>
                    {connection.lastCheckedAt ? (
                      <p className="text-xs text-ink-muted">最近检测：{formatRunDateTime(connection.lastCheckedAt)}</p>
                    ) : null}
                    {connection.lastError ? (
                      <p className="text-body-sm text-brand-coral" role="alert">
                        检测错误：{connection.lastError}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleTest(connection.id)}
                      className="min-h-11 rounded-card border border-brand-indigo px-4 text-sm font-medium text-brand-indigo hover:bg-surface-card focus-ring disabled:opacity-60"
                    >
                      测试连接
                    </button>
                    {connection.isShared && !isAdmin ? null : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(connection.id)}
                        className="min-h-11 rounded-card border border-brand-coral px-4 text-sm font-medium text-brand-coral hover:bg-surface-card focus-ring disabled:opacity-60"
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
