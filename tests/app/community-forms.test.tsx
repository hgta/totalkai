import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  state: { status: 'idle' as 'idle' | 'error', message: undefined as string | undefined, fieldErrors: undefined as Record<string, string> | undefined, values: undefined as Record<string, string> | undefined },
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useActionState: () => [mock.state, () => {}, false] }
})
vi.mock('@/app/(community)/actions', () => ({
  INITIAL_COMMUNITY_FORM_STATE: { status: 'idle' },
  registerAction: vi.fn(),
  loginAction: vi.fn(),
}))

import RegisterPage from '@/app/register/page'
import LoginPage from '@/app/login/page'

describe('注册与登录表单可访问性', () => {
  beforeEach(() => {
    mock.state = { status: 'idle', message: undefined, fieldErrors: undefined, values: undefined }
  })

  it('注册表单为每个输入绑定 label、44px 热区与错误 role=alert', () => {
    const html = renderToStaticMarkup(<RegisterPage />)
    for (const id of ['register-email', 'register-username', 'register-nickname', 'register-password']) {
      expect(html).toContain(`for="${id}"`)
      expect(html).toContain(`id="${id}"`)
    }
    expect(html).toContain('min-h-11')
    expect(html).toContain('href="/login"')
    const loginLink = html.match(/<a[^>]*href="\/login"[^>]*>/)?.[0] ?? ''
    expect(loginLink).toContain('inline-flex min-h-11 items-center')
    expect(loginLink).toContain('focus-ring')

    mock.state = { status: 'error', message: '请检查填写内容', fieldErrors: { email: '该邮箱已注册' }, values: { email: 'a@b.com' } }
    const errorHtml = renderToStaticMarkup(<RegisterPage />)
    expect(errorHtml).toContain('role="alert"')
    expect(errorHtml).toContain('该邮箱已注册')
    expect(errorHtml).toContain('value="a@b.com"')
  })

  it('登录表单失败时保留账号输入并展示统一文案', () => {
    const html = renderToStaticMarkup(<LoginPage />)
    expect(html).toContain('for="login-account"')
    expect(html).toContain('for="login-password"')
    expect(html).toContain('href="/register"')
    const registerLink = html.match(/<a[^>]*href="\/register"[^>]*>/)?.[0] ?? ''
    expect(registerLink).toContain('inline-flex min-h-11 items-center')
    expect(registerLink).toContain('focus-ring')

    mock.state = { status: 'error', message: '账号或密码错误', fieldErrors: undefined, values: { account: 'alice@example.com' } }
    const errorHtml = renderToStaticMarkup(<LoginPage />)
    expect(errorHtml).toContain('role="alert"')
    expect(errorHtml).toContain('账号或密码错误')
    expect(errorHtml).toContain('value="alice@example.com"')
    expect(errorHtml).not.toContain('login-account-error')
    expect(errorHtml).not.toContain('login-password-error')
  })

  it('登录表单渲染字段校验错误并关联 aria-describedby，认证失败不显示字段错误', () => {
    mock.state = {
      status: 'error',
      message: '账号或密码错误',
      fieldErrors: { account: '请输入账号', password: '密码不超过 128 位' },
      values: { account: '' },
    }
    const fieldErrorHtml = renderToStaticMarkup(<LoginPage />)
    expect(fieldErrorHtml).toContain('id="login-account-error"')
    expect(fieldErrorHtml).toContain('aria-describedby="login-account-error"')
    expect(fieldErrorHtml).toContain('请输入账号')
    expect(fieldErrorHtml).toContain('id="login-password-error"')
    expect(fieldErrorHtml).toContain('aria-describedby="login-password-error"')
    expect(fieldErrorHtml).toContain('密码不超过 128 位')
    expect(fieldErrorHtml).toContain('aria-invalid="true"')
    expect(fieldErrorHtml).toContain('role="alert"')

    mock.state = { status: 'error', message: '账号或密码错误', fieldErrors: undefined, values: { account: 'alice@example.com' } }
    const authFailHtml = renderToStaticMarkup(<LoginPage />)
    expect(authFailHtml).toContain('账号或密码错误')
    expect(authFailHtml).not.toContain('login-account-error')
    expect(authFailHtml).not.toContain('login-password-error')
    expect(authFailHtml).not.toContain('aria-invalid="true"')
  })
})
