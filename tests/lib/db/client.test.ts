import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'

const env = vi.hoisted(() => ({ databasePath: '' }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ DATABASE_PATH: env.databasePath }) }))

describe('生产数据库连接（lib/db/client）', () => {
  let tempDir: string | null = null

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true })
      tempDir = null
    }
  })

  it('开启外键约束，删除用户会级联删除会话', async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'totalk-community-db-'))
    env.databasePath = join(tempDir, 'app.sqlite')
    const { getDb } = await import('@/lib/db/client')
    const { ensureCommunityTables } = await import('@/lib/db/migrate')
    const db = getDb()
    try {
      expect(db.$client.pragma('journal_mode', { simple: true })).toBe('wal')
      expect(db.$client.pragma('foreign_keys', { simple: true })).toBe(1)
      ensureCommunityTables(db)
      db.insert(schema.communityUsers).values({
        id: 'u1',
        email: 'alice@example.com',
        username: 'alice_01',
        nickname: '爱丽丝',
        passwordHash: 'scrypt$aa$bb',
        avatarSeed: 'u1',
        bio: '',
        status: 'active',
        createdAt: 1,
        updatedAt: 1,
      }).run()
      db.insert(schema.communitySessions)
        .values({ tokenHash: 'h1', userId: 'u1', expiresAt: 2, createdAt: 1 })
        .run()
      db.delete(schema.communityUsers).run()
      expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
    } finally {
      db.$client.close()
    }
  })
})
