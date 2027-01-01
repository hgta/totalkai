'use client'

import { useActionState, useState } from 'react'
import { applyProviderPreset } from '@/components/agent/presets'
import { VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'
import {
  deleteSharedModelAction,
  saveSharedModelAction,
  testSharedModelAction,
} from './actions'
import { INITIAL_SHARED_AGENT_FORM_STATE } from './form-state'

export interface SharedModelView {
  name: string
  providerType: 'volcengine' | 'openai-compatible'
  baseUrl: string
  modelId: string
  apiKeyMask: string
  status: 'active' | 'error'
  lastError: string | null
}

export function SharedModelForm({ shared }: { shared: SharedModelView | null }) {
  const [state, formAction, pending] = useActionState(
    saveSharedModelAction,
    INITIAL_SHARED_AGENT_FORM_STATE,
  )
  const [providerType, setProviderType] = useState<'volcengine' | 'openai-compatible'>(
    shared?.providerType ?? 'volcengine',
  )
  const [baseUrl, setBaseUrl] = useState(shared?.baseUrl ?? VOLCENGINE_ARK_BASE_URL)

  return (
    <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <h2 className="text-section font-semibold text-ink-primary">全站共享模型</h2>
      <p className="mt-2 text-body-sm text-ink-secondary">
        填入站长火山引擎订阅或自定义 OpenAI 兼容端点，保存后全站 Agent 共享使用；密钥加密保存，仅显示掩码。
      </p>
      {shared ? (
        <p className="mt-3 text-body-sm text-ink-secondary">
          {`当前配置：${shared.name} · ${shared.apiKeyMask} · ${shared.status === 'active' ? '正常' : '异常'}`}
        </p>
      ) : null}
      <form action={formAction} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-body-sm text-ink-primary">
          名称
          <input name="name" defaultValue={shared?.name ?? '全站共享模型'} className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        <label className="text-body-sm text-ink-primary">
          提供方
          <select
            name="providerType"
            value={providerType}
            onChange={(event) => {
              const next = event.target.value as 'volcengine' | 'openai-compatible'
              setProviderType(next)
              setBaseUrl(applyProviderPreset(next, baseUrl))
            }}
            className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2"
          >
            <option value="volcengine">火山引擎方舟</option>
            <option value="openai-compatible">OpenAI 兼容</option>
          </select>
        </label>
        <label className="text-body-sm text-ink-primary">
          服务地址
          <input name="baseUrl" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        <label className="text-body-sm text-ink-primary">
          模型名 / Endpoint ID
          <input name="modelId" defaultValue={shared?.modelId ?? 'doubao-pro-32k'} className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        <label className="text-body-sm text-ink-primary sm:col-span-2">
          API Key
          <input name="apiKey" type="password" autoComplete="off" required placeholder="填入新的 API Key（保存后替换现有密钥）" className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        {state.fieldErrors ? (
          <p className="text-body-sm text-brand-coral sm:col-span-2">{Object.values(state.fieldErrors).join('；')}</p>
        ) : null}
        {state.message ? (
          <p className="text-body-sm text-ink-secondary sm:col-span-2">{state.message}</p>
        ) : null}
        <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-4 text-sm font-medium text-ink-inverse focus-ring">
          保存共享模型
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => { void testSharedModelAction() }} className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-canvas px-3 text-sm font-medium text-ink-primary focus-ring">
          测试连接
        </button>
        <button type="button" onClick={() => { void deleteSharedModelAction() }} className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-canvas px-3 text-sm font-medium text-ink-secondary focus-ring">
          移除共享模型
        </button>
      </div>
    </section>
  )
}
