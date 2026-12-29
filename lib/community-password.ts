import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const SALT_BYTES = 16
const KEY_LENGTH = 64
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const
const scrypt = promisify(scryptCallback) as (
  plain: string,
  salt: Buffer,
  keyLength: number,
  options: typeof SCRYPT_OPTIONS,
) => Promise<Buffer>

/** 生成 scrypt$<saltHex>$<hashHex>，每次使用 16 字节独立随机盐。 */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES)
  const derived = await scrypt(plain, salt, KEY_LENGTH, SCRYPT_OPTIONS)
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`
}

/** 校验定长哈希；格式非法或长度不符直接返回 false，不区分用户不存在与密码错误。 */
export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false
  }
  const [saltHex, hashHex] = [parts[1], parts[2]]
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) {
    return false
  }
  const salt = Buffer.from(saltHex, 'hex')
  const expected = Buffer.from(hashHex, 'hex')
  if (salt.length !== SALT_BYTES || expected.length !== KEY_LENGTH) {
    return false
  }
  const derived = await scrypt(plain, salt, KEY_LENGTH, SCRYPT_OPTIONS)
  return timingSafeEqual(derived, expected)
}
