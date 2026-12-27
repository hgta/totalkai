'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import type { CommunityFormState } from '@/app/(community)/actions'

const INPUT_CLASS = 'min-h-11 rounded-card border border-surface-border bg-surface-canvas px-3 text-body-sm text-ink-primary focus-ring'
const ERROR_CLASS = 'text-body-sm text-brand-coral'
const LABEL_CLASS = 'text-body-sm font-medium text-ink-primary'

export interface RegisterFormProps {
  action: (prev: CommunityFormState, formData: FormData) => Promise<CommunityFormState>
  initialState: CommunityFormState
}

export function RegisterForm({ action, initialState }: RegisterFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState)
  const errors = state.fieldErrors

  return (
    <div className="mx-auto max-w-xl">
      <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card sm:p-8">
        <p className="text-body-sm font-semibold text-brand-indigo">加入 totalk.ai 社区</p>
        <h1 className="mt-2 text-display font-semibold tracking-tight text-ink-primary">注册社区账号</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">社区账号用于个人主页与后续互动，不具备管理后台权限。</p>
        {state.message ? (
          <p role="alert" className="mt-4 rounded-card bg-brand-coral/10 px-4 py-3 text-body-sm text-brand-coral">{state.message}</p>
        ) : null}
        <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-email" className={LABEL_CLASS}>邮箱</label>
            <input id="register-email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email ?? ''} aria-invalid={Boolean(errors?.email)} aria-describedby={errors?.email ? 'register-email-error' : undefined} className={INPUT_CLASS} />
            {errors?.email ? <p id="register-email-error" role="alert" className={ERROR_CLASS}>{errors.email}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-username" className={LABEL_CLASS}>用户名</label>
            <input id="register-username" name="username" type="text" autoComplete="username" defaultValue={state.values?.username ?? ''} aria-invalid={Boolean(errors?.username)} aria-describedby={errors?.username ? 'register-username-error' : undefined} className={INPUT_CLASS} />
            <p className="text-body-sm text-ink-muted">3–24 位小写字母、数字或下划线</p>
            {errors?.username ? <p id="register-username-error" role="alert" className={ERROR_CLASS}>{errors.username}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-nickname" className={LABEL_CLASS}>昵称</label>
            <input id="register-nickname" name="nickname" type="text" autoComplete="nickname" defaultValue={state.values?.nickname ?? ''} aria-invalid={Boolean(errors?.nickname)} aria-describedby={errors?.nickname ? 'register-nickname-error' : undefined} className={INPUT_CLASS} />
            {errors?.nickname ? <p id="register-nickname-error" role="alert" className={ERROR_CLASS}>{errors.nickname}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-password" className={LABEL_CLASS}>密码</label>
            <input id="register-password" name="password" type="password" autoComplete="new-password" aria-invalid={Boolean(errors?.password)} aria-describedby={errors?.password ? 'register-password-error' : undefined} className={INPUT_CLASS} />
            <p className="text-body-sm text-ink-muted">8–128 位，需同时包含字母与数字</p>
            {errors?.password ? <p id="register-password-error" role="alert" className={ERROR_CLASS}>{errors.password}</p> : null}
          </div>
          <button type="submit" disabled={pending} className="min-h-11 rounded-card bg-brand-indigo px-5 text-sm font-medium text-ink-inverse hover:bg-brand-ink focus-ring disabled:opacity-60">
            {pending ? '提交中…' : '创建账号'}
          </button>
        </form>
        <p className="mt-6 text-body-sm text-ink-secondary">已有账号？<Link href="/login" className="inline-flex min-h-11 items-center font-medium text-brand-indigo focus-ring">去登录</Link></p>
      </section>
    </div>
  )
}
