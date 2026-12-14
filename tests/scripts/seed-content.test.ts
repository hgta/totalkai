import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { like } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'

const CREATE_TABLE = `
  CREATE TABLE content_items (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    published_at INTEGER,
    summary TEXT,
    tags TEXT,
    source TEXT,
    data_date INTEGER,
    ai_generated INTEGER,
    demo INTEGER
  );
  CREATE UNIQUE INDEX content_items_slug_unique ON content_items (slug);
  CREATE TABLE wiki_entries (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    dimension TEXT, method TEXT, scenario TEXT, term TEXT, body TEXT
  );
  CREATE TABLE assistant_profiles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    vendor TEXT, entry_url TEXT, capability TEXT, summary TEXT
  );
  CREATE TABLE review_articles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    body TEXT, related_assistants TEXT, related_dimensions TEXT
  );
  CREATE TABLE assistant_scores (
    id TEXT PRIMARY KEY,
    assistant_id TEXT REFERENCES assistant_profiles(content_id),
    dim_id TEXT, score INTEGER, evidence TEXT
  );
  CREATE UNIQUE INDEX assistant_scores_assistant_dim_unique ON assistant_scores (assistant_id, dim_id);
`

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.exec(CREATE_TABLE)
  return drizzle(sqlite, { schema })
}

const tempDir = mkdtempSync(join(tmpdir(), 'totalkai-seed-'))
const tempDbPath = join(tempDir, 'seed.db')

describe('runSeed', () => {
  it('fills an empty database with 14 published concept entries and stays idempotent', async () => {
    const bootstrapSqlite = new Database(tempDbPath)
    bootstrapSqlite.exec(CREATE_TABLE)
    bootstrapSqlite.close()
    process.env.DATABASE_PATH = tempDbPath
    process.env.SITE_URL = 'https://totalk.ai'
    process.env.ADMIN_PASSWORD = 'seedtest-admin'
    process.env.SESSION_SECRET = 'seedtest-session-secret-123'

    const module = (await import('@/scripts/seed-content')) as {
      runSeed?: (db: ReturnType<typeof freshDb>) => { created: number; skipped: number }
    }
    expect(typeof module.runSeed).toBe('function')
    const runSeed = module.runSeed!

    const db = freshDb()
    const first = runSeed(db)
    const concepts = db
      .select()
      .from(schema.contentItems)
      .where(like(schema.contentItems.slug, 'concept-%'))
      .all()
    expect(concepts).toHaveLength(14)
    expect(concepts.every((c) => c.status === 'published')).toBe(true)
    expect(first.created).toBeGreaterThan(0)

    const totalBefore = db.select().from(schema.contentItems).all().length
    const second = runSeed(db)
    expect(second.created).toBe(0)
    expect(db.select().from(schema.contentItems).all()).toHaveLength(totalBefore)
  })
})
