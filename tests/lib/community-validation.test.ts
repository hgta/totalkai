// tests/lib/community-validation.test.ts
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BIO_MAX_LENGTH,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
  clearLoginFailures,
  isLoginRateLimited,
  loginAttemptKey,
  parseLoginInput,
  parseRegisterInput,
  recordLoginFailure,
  resetLoginFailuresForTests,
} from '@/lib/community-validation'

const VALID = {
  email: 'Alice@Example.com',
  username: 'Alice_01',
  nickname: '  爱丽丝  ',
  password: 'Passw0rd1',
}

describe('社区输入校验', () => {
  it('合法输入通过并规范化邮箱与用户名、去除昵称首尾空白', () => {
    const result = parseRegisterInput(VALID)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({
        email: 'alice@example.com',
        username: 'alice_01',
        nickname: '爱丽丝',
        password: 'Passw0rd1',
      })
    }
  })

  it('邮箱非法或超过 254 字符时给出 email 字段错误', () => {
    expect(parseRegisterInput({ ...VALID, email: 'not-an-email' }).success).toBe(false)
    const long = parseRegisterInput({ ...VALID, email: `${'a'.repeat(250)}@b.com` })
    expect(long.success).toBe(false)
    if (!long.success) expect(long.fieldErrors.email).toBeDefined()
  })

  it('用户名必须小写字母数字下划线且 3–24 位', () => {
    for (const username of ['ab', 'a'.repeat(25), 'bad-name', '中文名', 'has space']) {
      const result = parseRegisterInput({ ...VALID, username })
      expect(result.success, username).toBe(false)
    }
    expect(parseRegisterInput({ ...VALID, username: 'a'.repeat(24) }).success).toBe(true)
  })

  it('昵称去空白后 1–24 字符，简介不超过 200 字符', () => {
    expect(parseRegisterInput({ ...VALID, nickname: '   ' }).success).toBe(false)
    expect(parseRegisterInput({ ...VALID, nickname: '字'.repeat(25) }).success).toBe(false)
    expect(parseRegisterInput({ ...VALID, nickname: '字'.repeat(24) }).success).toBe(true)
    expect(BIO_MAX_LENGTH).toBe(200)
  })

  it('密码 8–128 位且同时包含字母与数字', () => {
    for (const password of ['short1', 'abcdefgh', '12345678', 'a'.repeat(129), 'abcdefgh!']) {
      expect(parseRegisterInput({ ...VALID, password }).success, password).toBe(false)
    }
    expect(parseRegisterInput({ ...VALID, password: 'a1'.repeat(64) }).success).toBe(true)
  })

  it('登录账号规范化为小写且不能为空', () => {
    const ok = parseLoginInput({ account: '  ALICE_01  ', password: 'anything' })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.account).toBe('alice_01')
    expect(parseLoginInput({ account: '  ', password: 'anything' }).success).toBe(false)
  })
})

describe('登录失败限流（15 分钟 5 次）', () => {
  beforeEach(() => {
    resetLoginFailuresForTests()
  })

  it('按客户端标识 + 规范化账号分键，同一账号 5 次失败后第 6 次被限流', () => {
    expect(LOGIN_WINDOW_MS).toBe(15 * 60 * 1000)
    expect(LOGIN_MAX_FAILURES).toBe(5)
    const key = loginAttemptKey('203.0.113.1', '  ALICE@Example.com ')
    expect(key).toBe('203.0.113.1::alice@example.com')
    const now = 1_700_000_000_000
    for (let i = 0; i < 5; i++) {
      expect(isLoginRateLimited(key, now)).toBe(false)
      recordLoginFailure(key, now)
    }
    expect(isLoginRateLimited(key, now)).toBe(true)
    // 不同客户端或不同账号不受影响
    expect(isLoginRateLimited(loginAttemptKey('198.51.100.2', 'alice@example.com'), now)).toBe(false)
    expect(isLoginRateLimited(loginAttemptKey('203.0.113.1', 'bob'), now)).toBe(false)
  })

  it('超过 15 分钟的旧失败记录自动滑出窗口，成功登录清除计数', () => {
    const key = loginAttemptKey('203.0.113.1', 'alice')
    const t0 = 1_700_000_000_000
    for (let i = 0; i < 5; i++) recordLoginFailure(key, t0)
    expect(isLoginRateLimited(key, t0 + LOGIN_WINDOW_MS - 1)).toBe(true)
    expect(isLoginRateLimited(key, t0 + LOGIN_WINDOW_MS + 1)).toBe(false)
    for (let i = 0; i < 3; i++) recordLoginFailure(key, t0 + LOGIN_WINDOW_MS + 2)
    clearLoginFailures(key)
    expect(isLoginRateLimited(key, t0 + LOGIN_WINDOW_MS + 3)).toBe(false)
  })
})
