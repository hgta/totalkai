// lib/agent/crypto.ts
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { getEnv } from '../env'

const CIPHER_VERSION = 'v1'
const IV_BYTES = 12
const TAG_BYTES = 16

/** 由显式密钥或 SESSION_SECRET 派生 AES-256-GCM 所需的 32 字节密钥。 */
function deriveKey(secret?: string): Buffer {
  const material = secret ?? getEnv().SESSION_SECRET
  return createHash('sha256').update(material, 'utf8').digest()
}

/** 使用 AES-256-GCM 加密 API Key，密文格式为 v1:<ivHex>:<tagHex>:<cipherHex>。 */
export function encryptApiKey(plain: string, secret?: string): string {
  if (!plain.trim()) {
    throw new Error('API Key 不能为空')
  }
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', deriveKey(secret), iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${CIPHER_VERSION}:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

/** 解密 API Key；密文格式非法、密钥不一致或内容被篡改时抛错。 */
export function decryptApiKey(cipher: string, secret?: string): string {
  const parts = cipher.split(':')
  if (parts.length !== 4 || parts[0] !== CIPHER_VERSION) {
    throw new Error('API Key 密文格式非法')
  }
  const ivHex = parts[1] ?? ''
  const tagHex = parts[2] ?? ''
  const bodyHex = parts[3] ?? ''
  const ivPattern = new RegExp(`^[0-9a-f]{${IV_BYTES * 2}}$`)
  const tagPattern = new RegExp(`^[0-9a-f]{${TAG_BYTES * 2}}$`)
  if (!ivPattern.test(ivHex) || !tagPattern.test(tagHex) || !/^[0-9a-f]+$/.test(bodyHex)) {
    throw new Error('API Key 密文格式非法')
  }
  try {
    const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret), Buffer.from(ivHex, 'hex'))
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
    const decrypted = Buffer.concat([decipher.update(Buffer.from(bodyHex, 'hex')), decipher.final()])
    return decrypted.toString('utf8')
  } catch (error) {
    throw new Error('API Key 解密失败，密钥配置不一致或密文已被篡改', { cause: error })
  }
}

/** 仅保留末 4 位用于展示，短于 4 位时全掩码。 */
export function maskApiKey(plain: string): string {
  const trimmed = plain.trim()
  if (trimmed.length < 4) {
    return '****'
  }
  return `****${trimmed.slice(-4)}`
}
