import { scryptSync } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '@/lib/community-password'

describe('社区密码 scrypt 哈希', () => {
  it('格式为 scrypt$<32位十六进制盐>$<128位十六进制哈希>', async () => {
    const stored = await hashPassword('Passw0rd1')
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
  })

  it('相同密码两次哈希的盐不同且均可校验通过', async () => {
    const a = await hashPassword('Passw0rd1')
    const b = await hashPassword('Passw0rd1')
    expect(a).not.toBe(b)
    expect(await verifyPassword('Passw0rd1', a)).toBe(true)
    expect(await verifyPassword('Passw0rd1', b)).toBe(true)
  })

  it('错误密码返回 false，不抛异常', async () => {
    const stored = await hashPassword('Passw0rd1')
    expect(await verifyPassword('Passw0rd2', stored)).toBe(false)
    expect(await verifyPassword('', stored)).toBe(false)
  })

  it('按 N=16384, r=8, p=1, keylen=64 派生，与 scryptSync 一致', async () => {
    const stored = await hashPassword('Passw0rd1')
    const [, saltHex, hashHex] = stored.split('$')
    const expected = scryptSync('Passw0rd1', Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 })
    expect(hashHex).toBe(expected.toString('hex'))
  })

  it('畸形存储串、非法十六进制与长度不符均返回 false 而不抛异常', async () => {
    for (const bad of [
      '',
      'plain-text',
      'scrypt$aa',
      'scrypt$zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz$' + 'a'.repeat(128),
      'scrypt$' + 'a'.repeat(32) + '$' + 'a'.repeat(64),
      'bcrypt$' + 'a'.repeat(32) + '$' + 'a'.repeat(128),
    ]) {
      expect(await verifyPassword('Passw0rd1', bad)).toBe(false)
    }
  })
})
