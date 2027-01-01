// tests/lib/agent/crypto.test.ts
import { describe, expect, it, vi } from 'vitest'
import { decryptApiKey, encryptApiKey, maskApiKey } from '@/lib/agent/crypto'

vi.mock('@/lib/env', () => ({
  getEnv: () => ({ SESSION_SECRET: 'test-session-secret-at-least-16' }),
}))

const SECRET = 'explicit-secret-for-aes-256-gcm'
const API_KEY = 'ark-sk-1234567890abcdef'

describe('API Key 加密与掩码', () => {
  it('AES-256-GCM 密文格式正确且每次随机 IV', () => {
    const first = encryptApiKey(API_KEY, SECRET)
    const second = encryptApiKey(API_KEY, SECRET)
    expect(first).not.toBe(second)
    expect(first).not.toContain(API_KEY)
    const parts = first.split(':')
    expect(parts).toHaveLength(4)
    expect(parts[0]).toBe('v1')
    expect(parts[1]).toMatch(/^[0-9a-f]{24}$/)
    expect(parts[2]).toMatch(/^[0-9a-f]{32}$/)
    expect(parts[3]).toMatch(/^[0-9a-f]+$/)
  })

  it('加密解密往返一致，默认密钥来自 SESSION_SECRET', () => {
    expect(decryptApiKey(encryptApiKey(API_KEY, SECRET), SECRET)).toBe(API_KEY)
    expect(decryptApiKey(encryptApiKey(API_KEY))).toBe(API_KEY)
    expect(decryptApiKey(encryptApiKey('中文密钥-测试'))).toBe('中文密钥-测试')
  })

  it('篡改密文、认证标签或密钥均导致解密失败', () => {
    const cipher = encryptApiKey(API_KEY, SECRET)
    const parts = cipher.split(':')
    const iv = parts[1] ?? ''
    const tag = parts[2] ?? ''
    const body = parts[3] ?? ''

    const flippedCipher = body.slice(0, -1) + (body.endsWith('a') ? 'b' : 'a')
    expect(() => decryptApiKey(`v1:${iv}:${tag}:${flippedCipher}`, SECRET)).toThrow()
    const flippedTag = tag.slice(0, -1) + (tag.endsWith('a') ? 'b' : 'a')
    expect(() => decryptApiKey(`v1:${iv}:${flippedTag}:${body}`, SECRET)).toThrow()
    expect(() => decryptApiKey(cipher, 'wrong-secret-for-decryption')).toThrow()
    expect(() => decryptApiKey('not-a-cipher', SECRET)).toThrow()
    expect(() => decryptApiKey('v2:aa:bb:cc', SECRET)).toThrow()
  })

  it('掩码仅保留末 4 位且短于 4 位全掩码', () => {
    expect(maskApiKey(API_KEY)).toBe('****cdef')
    expect(maskApiKey('abcd')).toBe('****abcd')
    expect(maskApiKey('abc')).toBe('****')
    expect(maskApiKey('')).toBe('****')
    expect(maskApiKey(API_KEY)).not.toContain('ark-sk-1234567890')
  })
})
