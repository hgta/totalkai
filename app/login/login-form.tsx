'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import type { CommunityFormState } from '@/app/(community)/actions'

const INPUT_CLASS = 'min-h-11 rounded-card border border-surface-border bg-surface-canvas px-3 text-body-sm text-ink-primary focus-ring'
const ERROR_CLASS = 'text-body-sm text-brand-coral'
const LABEL_CLASS = 'text-body-sm font-medium text-ink-primary'

export interface LoginFormProps {
  action: (prev: CommunityFormState, formData: FormData) => Promise<CommunityFormState>
  initialState: CommunityFormState
}

export function LoginForm({ action, initialState }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState)
  const errors = state.fieldErrors

  return (
    <div className="mx-auto max-w-xl">
      <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card sm:p-8">
        <p className="text-body-sm font-semibold text-brand-indigo">欢迎回来</p>
        <h1 className="mt-2 text-display font-semibold tracking-tight text-ink-primary">登录社区账号</h1>
        {state.message ? (
          <p role="alert" className="mt-4 rounded-card bg-brand-coral/10 px-4 py-3 text-body-sm text-brand-coral">{state.message}</p>
        ) : null}
        <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-account" className={LABEL_CLASS}>邮箱或用户名</label>
            <input id="login-account" name="account" type="text" autoComplete="username" defaultValue={state.values?.account ?? ''} aria-invalid={Boolean(errors?.account)} aria-describedby={errors?.account ? 'login-account-error' : undefined} className={INPUT_CLASS} />
            {errors?.account ? <p id="login-account-error" role="alert" className={ERROR_CLASS}>{errors.account}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className={LABEL_CLASS}>密码</label>
            <input id="login-password" name="password" type="password" autoComplete="current-password" aria-invalid={Boolean(errors?.password)} aria-describedby={errors?.password ? 'login-password-error' : undefined} className={INPUT_CLASS} />
            {errors?.password ? <p id="login-password-error" role="alert" className={ERROR_CLASS}>{errors.password}</p> : null}
          </div>
          <button type="submit" disabled={pending} className="min-h-11 rounded-card bg-brand-indigo px-5 text-sm font-medium text-ink-inverse hover:bg-brand-ink focus-ring disabled:opacity-60">
            {pending ? '提交中…' : '登录'}
          </button>
        </form>
        <p className="mt-6 text-body-sm text-ink-secondary">还没有账号？<Link href="/register" className="inline-flex min-h-11 items-center font-medium text-brand-indigo focus-ring">立即注册</Link></p>
      </section>
    </div>
  )
}
