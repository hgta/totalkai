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
import {
  getLoginFailureCountForTests,
  loginAttemptKey,
  resetLoginFailuresForTests,
} from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  headers: { 'x-forwarded-for': '203.0.113.1' } as Record<string, string>,
}))
const passwordSpy = vi.hoisted(() => ({
  verifyPassword: vi.fn(),
  hashPassword: vi.fn(),
  actualVerifyPassword: undefined as ((plain: string, stored: string) => Promise<boolean>) | undefined,
  actualHashPassword: undefined as ((plain: string) => Promise<string>) | undefined,
}))
const cookieStore = state.cookies
const db = drizzle(new Database(':memory:'), { schema })
ensureCommunityTables(db)
state.db = db

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('@/lib/community-password', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/community-password')>()
  passwordSpy.actualVerifyPassword = actual.verifyPassword
  passwordSpy.actualHashPassword = actual.hashPassword
  passwordSpy.verifyPassword.mockImplementation(actual.verifyPassword)
  passwordSpy.hashPassword.mockImplementation(actual.hashPassword)
  return { ...actual, verifyPassword: passwordSpy.verifyPassword, hashPassword: passwordSpy.hashPassword }
})
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
  headers: async () => new Headers(state.headers),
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
const DUMMY_HASH = `scrypt$${'00'.repeat(16)}$${'00'.repeat(64)}`

async function registerAlice(): Promise<void> {
  await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))
  cookieStore.clear()
}

describe('社区注册/登录/登出 Server Actions', () => {
  beforeEach(() => {
    db.$client.exec('DELETE FROM community_sessions; DELETE FROM community_users;')
    cookieStore.clear()
    state.headers = { 'x-forwarded-for': '203.0.113.1' }
    resetLoginFailuresForTests()
    passwordSpy.verifyPassword.mockReset()
    passwordSpy.hashPassword.mockReset()
    passwordSpy.verifyPassword.mockImplementation(passwordSpy.actualVerifyPassword!)
    passwordSpy.hashPassword.mockImplementation(passwordSpy.actualHashPassword!)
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
    await registerAlice()
    const dupEmail = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, username: 'other_1' }))
    expect(dupEmail.fieldErrors?.email).toBe('该邮箱已注册')
    const dupUser = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, email: 'other@example.com' }))
    expect(dupUser.fieldErrors?.username).toBe('该用户名已被使用')
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(1)
  })

  it('注册非法输入返回字段错误和密码强度提示', async () => {
    const result = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, password: 'abcdefgh' }))
    expect(result.status).toBe('error')
    expect(result.fieldErrors?.password).toContain('字母与数字')
    expect(result.values?.email).toBe(VALID.email)
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(0)
  })

  it('注册落库命中邮箱唯一约束竞态时映射为邮箱字段错误', async () => {
    await registerAlice()
    passwordSpy.hashPassword.mockImplementationOnce(async () => {
      db.insert(schema.communityUsers).values({
        id: 'race-email-user',
        email: 'race@example.com',
        username: 'race_other',
        nickname: '竞态',
        passwordHash: DUMMY_HASH,
        avatarSeed: 'race-email-user',
        bio: '',
        status: 'active',
        createdAt: 1,
        updatedAt: 1,
      }).run()
      return DUMMY_HASH
    })
    const result = await registerAction(
      INITIAL_COMMUNITY_FORM_STATE,
      form({ email: 'race@example.com', username: 'race_user', nickname: '竞态用户', password: 'Passw0rd1' }),
    )
    expect(result.status).toBe('error')
    expect(result.message).toBe('请检查填写内容')
    expect(result.fieldErrors?.email).toBe('该邮箱已注册')
    expect(result.fieldErrors?.username).toBeUndefined()
    expect(result.values).toEqual({ email: 'race@example.com', username: 'race_user', nickname: '竞态用户' })
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(2)
  })

  it('注册落库命中用户名唯一约束竞态时映射为用户名字段错误', async () => {
    await registerAlice()
    passwordSpy.hashPassword.mockImplementationOnce(async () => {
      db.insert(schema.communityUsers).values({
        id: 'race-username-user',
        email: 'race_other@example.com',
        username: 'race_user',
        nickname: '竞态',
        passwordHash: DUMMY_HASH,
        avatarSeed: 'race-username-user',
        bio: '',
        status: 'active',
        createdAt: 1,
        updatedAt: 1,
      }).run()
      return DUMMY_HASH
    })
    const result = await registerAction(
      INITIAL_COMMUNITY_FORM_STATE,
      form({ email: 'race@example.com', username: 'race_user', nickname: '竞态用户', password: 'Passw0rd1' }),
    )
    expect(result.status).toBe('error')
    expect(result.message).toBe('请检查填写内容')
    expect(result.fieldErrors?.username).toBe('该用户名已被使用')
    expect(result.fieldErrors?.email).toBeUndefined()
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
  })

  it('同一规范化账号第 6 次失败被限流，轮换伪造 XFF 首段仍共享计数', async () => {
    await registerAlice()
    const account = 'alice_01'
    for (let i = 0; i < 5; i++) {
      state.headers = { 'x-forwarded-for': `1.1.1.${i + 1}, 203.0.113.9` }
      const failed = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: 'WrongPass1' }))
      expect(failed.message).toBe(LOGIN_GENERIC_ERROR)
      expect(failed.values?.account).toBe(account)
    }
    state.headers = { 'x-forwarded-for': '9.9.9.9, 203.0.113.9' }
    const blocked = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password }))
    expect(blocked.message).toBe(LOGIN_GENERIC_ERROR)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)

    // 不同真实末段（客户端）不受影响，成功登录设置会话 Cookie 并跳转首页
    state.headers = { 'x-forwarded-for': '9.9.9.9, 198.51.100.50' }
    const redirectTo = await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password })),
    )
    expect(redirectTo).toBe('/')
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(true)
  })

  it('限流客户端标识优先 x-real-ip，其次 XFF 末段，不使用 user-agent 作为 key', async () => {
    await registerAlice()
    const account = 'alice@example.com'
    state.headers = { 'x-real-ip': '198.51.100.7', 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }
    for (let i = 0; i < 5; i++) {
      const failed = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: 'WrongPass1' }))
      expect(failed.message).toBe(LOGIN_GENERIC_ERROR)
    }
    // 相同 x-real-ip、不同 XFF 仍被限流
    state.headers = { 'x-real-ip': '198.51.100.7', 'x-forwarded-for': '2.2.2.2, 203.0.113.10' }
    const blocked = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password }))
    expect(blocked.message).toBe(LOGIN_GENERIC_ERROR)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)

    // 不同 x-real-ip、相同 XFF 不受影响
    state.headers = { 'x-real-ip': '198.51.100.8', 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }
    expect(await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password })),
    )).toBe('/')
    cookieStore.clear()

    // 无 IP 头时不可用可伪造的 user-agent 拆分成独立 key
    state.headers = { 'user-agent': 'UA-A' }
    for (let i = 0; i < 5; i++) {
      const failed = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: 'WrongPass1' }))
      expect(failed.message).toBe(LOGIN_GENERIC_ERROR)
    }
    state.headers = { 'user-agent': 'UA-B' }
    const blockedByUa = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password }))
    expect(blockedByUa.message).toBe(LOGIN_GENERIC_ERROR)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
  })

  it('登录超长账号或密码返回字段错误，不计入失败次数也不执行密码校验', async () => {
    await registerAlice()
    passwordSpy.verifyPassword.mockClear()
    const longAccount = await loginAction(
      INITIAL_COMMUNITY_FORM_STATE,
      form({ account: 'a'.repeat(255), password: 'Passw0rd1' }),
    )
    expect(longAccount.status).toBe('error')
    expect(longAccount.fieldErrors?.account).toBeDefined()
    expect(longAccount.message).toBe(LOGIN_GENERIC_ERROR)

    const longPassword = await loginAction(
      INITIAL_COMMUNITY_FORM_STATE,
      form({ account: 'alice_01', password: 'a'.repeat(129) }),
    )
    expect(longPassword.status).toBe('error')
    expect(longPassword.fieldErrors?.password).toBeDefined()
    expect(passwordSpy.verifyPassword).not.toHaveBeenCalled()
    expect(getLoginFailureCountForTests(loginAttemptKey('203.0.113.1', 'a'.repeat(255)))).toBe(0)
    expect(getLoginFailureCountForTests(loginAttemptKey('203.0.113.1', 'alice_01'))).toBe(0)

    // 校验失败不累计登录失败次数，6 次超长密码尝试后仍可正常登录
    for (let i = 0; i < 6; i++) {
      await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice_01', password: 'a'.repeat(129) }))
    }
    expect(await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice_01', password: VALID.password })),
    )).toBe('/')
  })

  it('3 次失败后成功登录清除同一 key 计数，随后可再失败 4 次仍不被限流', async () => {
    await registerAlice()
    const account = 'alice_01'
    const key = loginAttemptKey('203.0.113.1', account)
    for (let i = 0; i < 3; i++) {
      const failed = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: 'WrongPass1' }))
      expect(failed.message).toBe(LOGIN_GENERIC_ERROR)
    }
    expect(getLoginFailureCountForTests(key)).toBe(3)

    expect(await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password })),
    )).toBe('/')
    expect(getLoginFailureCountForTests(key)).toBe(0)
    cookieStore.clear()

    for (let i = 0; i < 4; i++) {
      const failed = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: 'WrongPass1' }))
      expect(failed.message).toBe(LOGIN_GENERIC_ERROR)
    }
    expect(getLoginFailureCountForTests(key)).toBe(4)
    expect(await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account, password: VALID.password })),
    )).toBe('/')
  })

  it('不同账号与不同客户端的限流计数互不影响', async () => {
    await registerAlice()
    await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form({
      email: 'bob@example.com',
      username: 'bob_01',
      nickname: '鲍勃',
      password: 'Passw0rd1',
    })))
    cookieStore.clear()

    for (let i = 0; i < 5; i++) {
      await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'bob_01', password: 'WrongPass1' }))
    }
    const bobBlocked = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'bob_01', password: 'Passw0rd1' }))
    expect(bobBlocked.message).toBe(LOGIN_GENERIC_ERROR)

    // 同客户端不同账号不受影响
    expect(await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice_01', password: VALID.password })),
    )).toBe('/')
    cookieStore.clear()

    // 同账号不同客户端不受影响
    state.headers = { 'x-forwarded-for': '198.51.100.60' }
    expect(await runRedirect(() =>
      loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'bob_01', password: 'Passw0rd1' })),
    )).toBe('/')
  })

  it('不存在与禁用账号仍执行等价的密码校验，失败文案与计数一致', async () => {
    await registerAlice()
    const storedHash = db.select().from(schema.communityUsers).all()[0].passwordHash
    passwordSpy.verifyPassword.mockClear()

    const missing = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'nobody@example.com', password: 'WrongPass1' }))
    expect(missing.message).toBe(LOGIN_GENERIC_ERROR)
    expect(passwordSpy.verifyPassword).toHaveBeenCalledTimes(1)
    expect(passwordSpy.verifyPassword.mock.calls[0][0]).toBe('WrongPass1')
    expect(passwordSpy.verifyPassword.mock.calls[0][1]).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
    expect(getLoginFailureCountForTests(loginAttemptKey('203.0.113.1', 'nobody@example.com'))).toBe(1)

    const wrong = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice@example.com', password: 'WrongPass1' }))
    expect(wrong.message).toBe(missing.message)
    expect(passwordSpy.verifyPassword).toHaveBeenCalledTimes(2)
    expect(passwordSpy.verifyPassword.mock.calls[1]).toEqual(['WrongPass1', storedHash])
    expect(getLoginFailureCountForTests(loginAttemptKey('203.0.113.1', 'alice@example.com'))).toBe(1)

    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    const disabled = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice@example.com', password: VALID.password }))
    expect(disabled.message).toBe(LOGIN_GENERIC_ERROR)
    expect(passwordSpy.verifyPassword).toHaveBeenCalledTimes(3)
    expect(passwordSpy.verifyPassword.mock.calls[2]).toEqual([VALID.password, storedHash])
    expect(getLoginFailureCountForTests(loginAttemptKey('203.0.113.1', 'alice@example.com'))).toBe(2)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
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
