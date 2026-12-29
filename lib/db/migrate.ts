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

/**
 * 社区互动六表启动期幂等补表守护。
 * 只包含 CREATE TABLE/INDEX IF NOT EXISTS，不含 DML，可安全重复执行。
 */
export function ensureCommunityInteractionTables(db: AppDb): void {
  db.$client.exec(`
    CREATE TABLE IF NOT EXISTS community_comments (
      id text PRIMARY KEY NOT NULL,
      target_type text NOT NULL,
      target_id text NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      parent_id text,
      body text NOT NULL,
      status text DEFAULT 'in-review' NOT NULL,
      edited_at integer,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE INDEX IF NOT EXISTS community_comments_target_idx ON community_comments (target_type, target_id, status, created_at);
    CREATE INDEX IF NOT EXISTS community_comments_user_idx ON community_comments (user_id, status);
    CREATE INDEX IF NOT EXISTS community_comments_parent_idx ON community_comments (parent_id);
    CREATE INDEX IF NOT EXISTS community_comments_status_idx ON community_comments (status, created_at);
    CREATE TABLE IF NOT EXISTS community_reactions (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      target_type text NOT NULL,
      target_id text NOT NULL,
      kind text NOT NULL,
      created_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_reactions_user_unique ON community_reactions (user_id, target_type, target_id, kind);
    CREATE INDEX IF NOT EXISTS community_reactions_target_idx ON community_reactions (target_type, target_id, kind);
    CREATE TABLE IF NOT EXISTS community_bookmarks (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      content_id text NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
      created_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_bookmarks_user_unique ON community_bookmarks (user_id, content_id);
    CREATE INDEX IF NOT EXISTS community_bookmarks_user_idx ON community_bookmarks (user_id, created_at);
    CREATE TABLE IF NOT EXISTS community_follows (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      target_type text NOT NULL,
      target_id text NOT NULL,
      created_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_follows_user_unique ON community_follows (user_id, target_type, target_id);
    CREATE INDEX IF NOT EXISTS community_follows_target_idx ON community_follows (target_type, target_id);
    CREATE TABLE IF NOT EXISTS community_topics (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      kind text NOT NULL,
      title text NOT NULL,
      body text NOT NULL,
      dimension_id text,
      related_content_id text REFERENCES content_items(id) ON DELETE SET NULL,
      status text DEFAULT 'in-review' NOT NULL,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE INDEX IF NOT EXISTS community_topics_status_idx ON community_topics (status, created_at);
    CREATE INDEX IF NOT EXISTS community_topics_user_idx ON community_topics (user_id, status);
    CREATE INDEX IF NOT EXISTS community_topics_dimension_idx ON community_topics (dimension_id, status);
    CREATE TABLE IF NOT EXISTS community_votes (
      id text PRIMARY KEY NOT NULL,
      user_id text NOT NULL REFERENCES community_users(id) ON DELETE CASCADE,
      assistant_id text NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
      dim_id text NOT NULL,
      score integer NOT NULL,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS community_votes_user_unique ON community_votes (user_id, assistant_id, dim_id);
    CREATE INDEX IF NOT EXISTS community_votes_assistant_idx ON community_votes (assistant_id, dim_id);
  `)
}

export function runMigrations(db: AppDb = getDb()): void {
  migrate(db, { migrationsFolder })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
}

// 仅 CLI（npm run db:migrate）执行；测试与 instrumentation 导入时不触发。
if (process.env.VITEST !== 'true' && process.argv[1]?.replace(/\\/g, '/').endsWith('/lib/db/migrate.ts')) {
  runMigrations()
  console.log(`数据库迁移完成: ${migrationsFolder}`)
}
