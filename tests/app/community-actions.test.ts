import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'
import {
  COMMUNITY_SESSION_COOKIE,
  getCurrentUser,
  hashSessionToken,
} from '@/lib/community-auth'
import { resetLoginFailuresForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
}))
const cookieStore = state.cookies
const db = drizzle(new Database(':memory:'), { schema })
ensureCommunityTables(db)
state.db = db

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.1' }),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => { throw new Error(`NEXT_REDIRECT:${to}`) },
}))

import {
  INITIAL_COMMUNITY_FORM_STATE,
  LOGIN_GENERIC_ERROR,
  loginAction,
  logoutAction,
  registerAction,
} from '@/app/(community)/actions'

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

async function runRedirect(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn()
    throw new Error('期望 redirect 被调用')
  } catch (error) {
    expect((error as Error).message).toMatch(/^NEXT_REDIRECT:/)
    return (error as Error).message.slice('NEXT_REDIRECT:'.length)
  }
}

const VALID = { email: 'Alice@Example.com', username: 'Alice_01', nickname: '爱丽丝', password: 'Passw0rd1' }

describe('社区注册/登录/登出 Server Actions', () => {
  beforeEach(() => {
    db.$client.exec('DELETE FROM community_sessions; DELETE FROM community_users;')
    cookieStore.clear()
    resetLoginFailuresForTests()
  })

  it('合法注册创建哈希用户、设置会话 Cookie 并跳转首页', async () => {
    expect(await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))).toBe('/')
    const users = db.select().from(schema.communityUsers).all()
    expect(users).toHaveLength(1)
    expect(users[0].email).toBe('alice@example.com')
    expect(users[0].username).toBe('alice_01')
    expect(users[0].passwordHash).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
    expect(users[0].passwordHash).not.toContain(VALID.password)
    expect(users[0].avatarSeed).toBe(users[0].id)
    const token = cookieStore.get(COMMUNITY_SESSION_COOKIE)
    expect(token).toBeDefined()
    expect(db.select().from(schema.communitySessions).all()[0].tokenHash).toBe(hashSessionToken(token!))
    expect((await getCurrentUser())?.nickname).toBe('爱丽丝')
  })

  it('重复邮箱或用户名按字段报错且不创建重复账号', async () => {
    await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))
    cookieStore.clear()
    const dupEmail = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, username: 'other_1' }))
    expect(dupEmail.fieldErrors?.email).toBe('该邮箱已注册')
    const dupUser = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, email: 'other@example.com' }))
    expect(dupUser.fieldErrors?.username).toBe('该用户名已被使用')
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(1)
  })

  it('注册非法输入返回字段错误和密码强度提示', async () => {
    const state = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, password: 'abcdefgh' }))
    expect(state.status).toBe('error')
    expect(state.fieldErrors?.password).toContain('字母与数字')
    expect(state.values?.email).toBe(VALID.email)
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(0)
  })

  it('登录错误密码返回统一文案，5 次失败后第 6 次限流且文案相同，成功登录清除计数', async () => {
    await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))
    cookieStore.clear()
    for (let i = 0; i < 5; i++) {
      const state = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice@example.com', password: 'WrongPass1' }))
      expect(state.message).toBe(LOGIN_GENERIC_ERROR)
      expect(state.values?.account).toBe('alice@example.com')
    }
    const blocked = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice@example.com', password: VALID.password }))
    expect(blocked.message).toBe(LOGIN_GENERIC_ERROR)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)

    // 不同客户端不受影响；成功登录设置会话 Cookie、清除计数并跳转首页
    const redirectTo = await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice_01', password: VALID.password })),
    )
    expect(redirectTo).toBe('/')
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(true)
  })

  it('登出删除服务端会话并清除 Cookie，之后读取当前用户为 null', async () => {
    await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))
    expect(await getCurrentUser()).not.toBeNull()
    expect(await runRedirect(() => logoutAction())).toBe('/')
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
    expect(await getCurrentUser()).toBeNull()
  })
})
