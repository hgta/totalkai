import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { getDb, type AppDb } from './client'

const migrationsFolder = process.env.MIGRATIONS_FOLDER ?? './drizzle'

/**
 * 启动期幂等补表守护：journal 与已有库不同步时兜底补齐社区身份表与索引。
 * 仅含 IF NOT EXISTS DDL，不含 DML，可安全重复执行。
 */
export function ensureCommunityTables(db: AppDb): void {
  db.$client.exec(`
    CREATE TABLE IF NOT EXISTS community_users (
      id text PRIMARY KEY NOT NULL,
      email text NOT NULL,
      username text NOT NULL,
      nickname text NOT NULL,
      password_hash text NOT NULL,
      avatar_seed text NOT NULL,
      bio text DEFAULT '' NOT NULL,
      status text DEFAULT 'active' NOT NULL,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_users_email_unique ON community_users (email);
    CREATE UNIQUE INDEX IF NOT EXISTS community_users_username_unique ON community_users (username);
    CREATE TABLE IF NOT EXISTS community_sessions (
      token_hash text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      expires_at integer NOT NULL,
      created_at integer NOT NULL
    );
    CREATE INDEX IF NOT EXISTS community_sessions_user_idx ON community_sessions (user_id);
    CREATE INDEX IF NOT EXISTS community_sessions_expires_idx ON community_sessions (expires_at);
  `)
}

export function runMigrations(db: AppDb = getDb()): void {
  migrate(db, { migrationsFolder })
  ensureCommunityTables(db)
}

// 仅 CLI（npm run db:migrate）执行；测试与 instrumentation 导入时不触发。
if (process.env.VITEST !== 'true' && process.argv[1]?.replace(/\\/g, '/').endsWith('/lib/db/migrate.ts')) {
  runMigrations()
  console.log(`数据库迁移完成: ${migrationsFolder}`)
}
