---
change: community-identity-and-auth
design-doc: docs/superpowers/specs/2026-12-27-community-identity-and-auth-design.md
base-ref: ef0ecddcad1f35977f6df8efe03ec8bc42efec22
archived-with: 2026-12-27-community-identity-and-auth
---

# 社区身份与认证 实施计划

> **给 agentic worker：** REQUIRED SUB-SKILL: 使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐个实施。步骤用 `- [ ]` 勾选框跟踪。
> 本计划基于 `base-ref: ef0ecddcad1f35977f6df8efe03ec8bc42efec22`，把 `openspec/changes/community-identity-and-auth/tasks.md` 的 10 项任务（1.1–4.2）拆解为可执行、带 TDD 红绿证据的步骤，对齐技术设计 `docs/superpowers/specs/2026-12-27-community-identity-and-auth-design.md` 与两个 delta spec（`community-identity`、`site-navigation`）。

**Goal:** 为普通读者建立与管理员审核体系严格隔离的注册/登录/登出、安全会话、全局导航登录态与 `/members/[username]` 个人主页（含确定性头像与四档徽章纯函数），不暴露邮箱或密码哈希，不改动已发布内容链路。

**Architecture:** SQLite + Drizzle 声明 `community_users` / `community_sessions` 两张表，通过 `drizzle/0002_community_identity.sql` + `_journal.json` 正规迁移，并由 `lib/db/migrate.ts` 的 `ensureCommunityTables(db)` 在启动期做幂等补表兜底。认证核心拆成四个纯/薄模块：`community-password.ts`（`scrypt` 加盐哈希）、`community-validation.ts`（zod 校验 + 进程内限流）、`community-auth.ts`（SHA-256 token 会话 + `totalk_community` Cookie + 最小用户视图）、`community-badge.ts`（贡献数 → 徽章纯函数）。根布局服务端读取 `getCurrentUser()` 透传给 `SiteHeader`；登录/注册用 `useActionState` + Server Actions，每个写操作入口重新校验会话；`/admin` 仍只认 `totalk_admin`。

**Tech Stack:** Next.js 15.5.28 App Router / React 19 (`useActionState`) / TypeScript strict / Drizzle ORM 0.45.4 + better-sqlite3 / zod 4.6.7 / Tailwind CSS 3.4.17 / Vitest 2.1（`environment: 'node'`，组件用 `renderToStaticMarkup`）/ npm scripts。不新增任何运行时或测试依赖。

## Global Constraints

- **每个 Task 完成后本地 git commit（不推送远端）**；commit message 用简体中文说明设计意图，提交前 `git status --short` 核对本次文件清单。
- 不修改 `lib/admin-session.ts`（`totalk_admin` Cookie 与 HMAC 鉴权）、`lib/queries.ts` 的 `publishedOnly()`、`content_items.status` 审核流转、`app/admin/**` 与 `scripts/seed-*.ts`；不发布 6 份草稿助手档案 / 3 篇文章 / 54 条 demo 评分。
- 社区账号不获得任何 `/admin` 审核或发布权限；未登录访客继续只读浏览全站已发布内容；所有社区写操作 Server Action 入口调用 `getCurrentUser()` 重新校验。
- 不新增运行时依赖，不接入第三方 OAuth 或邮箱验证外发服务；单实例内存限流，在 `lib/community-validation.ts` 注明多实例部署需替换为共享存储。
- 颜色与视觉仅来自 `tailwind.config.ts` 的 `theme.extend`，深底使用 `*Light` token，交互控件热区 ≥ 44px（`min-h-11`）并保留 `focus-ring`；零外链图片，头像复用 `CoverArt` 的确定性 FNV-1a SVG（`seed = avatar_seed`）。
- Node ≥ 20；TypeScript strict，禁止 `any`；禁止 `CREATE TABLE` / `CREATE INDEX` 不带 `IF NOT EXISTS` 的兜底守护；迁移脚本不含 DML、不含 `USE`、不含动态 SQL。
- 公开页面 HTML 与 RSC payload 均不含 `email`、`password_hash`、`token_hash`；公开查询只通过最小视图 `CommunityUserView { id, username, nickname, avatarSeed, bio, createdAt }`。
- 测试基线为本轮开始前 `npm test` 全绿：45 个测试文件、227 项测试；所有新增测试沿用 `tests/**/*.test.ts(x)` 与 `renderToStaticMarkup`，不引入 jsdom 或 Testing Library。
- 根布局调用 `cookies()` 后全站页面由静态 ○ 转为动态 ƒ（含 `/about`），属必要代价；不得缓存用户数据到客户端模块状态，不为消除动态渲染回退到客户端鉴权。
- 上线前备份 `data/totalkai.db`（`bash scripts/backup-db.sh` 或等价 `.backup`），回退保留表或在备份基础上受控删表；工作区 `openspec/changes/community-identity-and-auth/.comet.yaml` 的既有改动不属于本计划范围，保持原样。

## File Structure（本次变更）

| 路径 | 职责 |
|---|---|
| `lib/db/schema.ts` | 追加 `communityUsers` / `communitySessions` 表、唯一/普通索引与类型导出 |
| `drizzle/0002_community_identity.sql` | 新增两张表与 4 个索引的 Drizzle 增量迁移，风格与 `0000`/`0001` 一致 |
| `drizzle/meta/_journal.json` | 追加 `idx: 2`、`tag: 0002_community_identity` 条目 |
| `lib/db/migrate.ts` | 导出 `ensureCommunityTables(db)` 启动期幂等补表守护，`runMigrations()` 组合调用 |
| `instrumentation.ts` | 启动迁移路径调用 `ensureCommunityTables(db)` |
| `lib/community-password.ts` | `scrypt$<saltHex>$<hashHex>` 哈希与 `timingSafeEqual` 校验 |
| `lib/community-validation.ts` | zod 输入校验、字段错误映射与 15 分钟 5 次登录限流 |
| `lib/community-auth.ts` | `totalk_community` Cookie 属性、token 创建/哈希/读取/撤销、最小用户视图、按用户名查活跃用户 |
| `lib/community-badge.ts` | `computeCommunityBadge(contributionCount)` 四档纯函数 |
| `app/(community)/actions.ts` | `'use server'`：`registerAction` / `loginAction` / `logoutAction` 与 `CommunityFormState` |
| `app/register/page.tsx` | 注册表单（`useActionState`、字段错误、`min-h-11`、错误 `role="alert"`） |
| `app/login/page.tsx` | 登录表单（统一文案、失败保留账号输入） |
| `components/site-header.tsx` | 新增 `user: CommunityUserView \| null` 属性；桌面/移动端一致的登录态入口与登出表单 |
| `app/layout.tsx` | 改 `async`，服务端 `getCurrentUser()` 并透传 `<SiteHeader user={user} />` |
| `app/members/[username]/page.tsx` | Server Component；活跃用户主页、`generateMetadata`、徽章与 `CoverArt` 头像 |
| `tests/lib/db/community-schema.test.ts` | schema 约束、0002 迁移与幂等补表守护测试 |
| `tests/lib/community-password.test.ts` | scrypt 格式、加盐唯一性、正确/错误/畸形存储串测试 |
| `tests/lib/community-validation.test.ts` | 各字段边界与 15 分钟 5 次限流/成功重置测试 |
| `tests/lib/community-auth.test.ts` | 会话创建/读取/过期/撤销/篡改/禁用与 Cookie 属性测试 |
| `tests/lib/community-badge.test.ts` | 四档边界与非法/负输入测试 |
| `tests/app/community-actions.test.ts` | 注册/登录/登出 Server Action 行为与限流集成测试 |
| `tests/app/community-forms.test.tsx` | 注册/登录表单可访问性与 `useActionState` 状态渲染测试 |
| `tests/components/site-header.test.tsx` | 扩展既有测试：匿名与登录态、桌面与移动端一致 |
| `tests/app/root-layout.test.tsx` | 根布局服务端读取当前用户并透传 `SiteHeader` |
| `tests/app/members-page.test.tsx` | 个人主页展示、隐私字段缺席、未知用户 404、`generateMetadata` |
| `tests/lib/community-isolation.test.ts` | 社区/管理员 Cookie 隔离、访客只读与 Spec Patch 核对 |
| `tests/lib/community-verification.test.ts` | 全量验证报告存在性与四条命令/两档视口记录完整性 |
| `docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md` | 全量命令结果与 1280×800 / 375×812 复核记录 |

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 1: 社区身份数据模型、0002 迁移与幂等补表守护（tasks 1.1 + 1.2）

**Files:**
- Modify: `lib/db/schema.ts`
- Create: `drizzle/0002_community_identity.sql`
- Modify: `drizzle/meta/_journal.json`
- Modify: `lib/db/migrate.ts`
- Modify: `instrumentation.ts`
- Test: `tests/lib/db/community-schema.test.ts`

**Interfaces:**
- Consumes: 既有 `AppDb`（`lib/db/client.ts`）、`drizzle-orm/better-sqlite3/migrator` 的 `migrate()`、既有 `0000_silky_ikaris.sql` / `0001_aspiring_morg.sql`。
- Produces: `communityUsers`、`communitySessions`、`CommunityUserStatus`、`CommunityUserRow`、`CommunitySessionRow`（`lib/db/schema.ts`）；`ensureCommunityTables(db: AppDb): void` 与 `runMigrations(db?: AppDb): void`（`lib/db/migrate.ts`）。后续 Task 4/6/8 通过这两个表对象读写用户与会话。

- [x] **Step 1: 写失败的 schema / 迁移 / 幂等测试**

```ts
// tests/lib/db/community-schema.test.ts
import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  return drizzle(sqlite, { schema })
}

function indexNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as { name: string }[])
    .map((r) => r.name)
    .sort()
}

const userRow = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
}

describe('社区身份 schema 与迁移', () => {
  it('0000/0001/0002 顺序迁移后两张表与 4 个索引存在', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    const tables = (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
      .map((r) => r.name)
    expect(tables).toEqual(expect.arrayContaining(['community_users', 'community_sessions']))
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_users_email_unique',
      'community_users_username_unique',
      'community_sessions_user_idx',
      'community_sessions_expires_idx',
    ]))
  })

  it('邮箱与用户名唯一、状态与简介有默认值、会话删除时级联', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    db.insert(schema.communityUsers).values(userRow).run()
    const saved = db.select().from(schema.communityUsers).all()[0]
    expect(saved.status).toBe('active')
    expect(saved.bio).toBe('')
    expect(() =>
      db.insert(schema.communityUsers).values({ ...userRow, id: 'u2' }).run(),
    ).toThrow()
    expect(() =>
      db.insert(schema.communityUsers).values({ ...userRow, id: 'u3', email: 'other@example.com' }).run(),
    ).toThrow()

    db.insert(schema.communitySessions)
      .values({ tokenHash: 'h1', userId: 'u1', expiresAt: 200, createdAt: 100 })
      .run()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(1)
    db.delete(schema.communityUsers).run()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
  })

  it('ensureCommunityTables 在空库上重复执行幂等', () => {
    const db = freshDb()
    ensureCommunityTables(db)
    ensureCommunityTables(db)
    db.insert(schema.communityUsers).values(userRow).run()
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_users_email_unique',
      'community_users_username_unique',
      'community_sessions_user_idx',
      'community_sessions_expires_idx',
    ]))
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(1)
  })

  it('已有 0000/0001 的库执行守护补表且不丢既有内容数据', () => {
    const db = freshDb()
    for (const file of ['drizzle/0000_silky_ikaris.sql', 'drizzle/0001_aspiring_morg.sql']) {
      db.$client.exec(readFileSync(file, 'utf8').split('--> statement-breakpoint').join('\n'))
    }
    db.insert(schema.contentItems).values({
      id: 'c1', type: 'wiki', slug: 'hello', title: '你好',
      status: 'published', createdAt: 1, updatedAt: 1,
    }).run()

    ensureCommunityTables(db)
    ensureCommunityTables(db)

    expect(db.select().from(schema.contentItems).all()[0].title).toBe('你好')
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_users_email_unique',
      'community_sessions_user_idx',
    ]))
  })

  it('journal 含 idx 2 条目且 0002 SQL 与既有风格一致', () => {
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
      entries: { idx: number; tag: string; breakpoints: boolean }[]
    }
    expect(journal.entries.map((e) => e.idx)).toEqual([0, 1, 2])
    expect(journal.entries[2]).toMatchObject({ tag: '0002_community_identity', breakpoints: true })
    const sql = readFileSync('drizzle/0002_community_identity.sql', 'utf8')
    expect(sql).toContain('--> statement-breakpoint')
    expect(sql).toContain('ON DELETE cascade')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/db/community-schema.test.ts`
Expected: FAIL（`Cannot find module '@/lib/db/migrate'` 或 `schema.communityUsers` 为 `undefined`）。

- [x] **Step 3: 最小实现**

```ts
// lib/db/schema.ts（追加到文件末尾）
export const COMMUNITY_USER_STATUSES = ['active', 'disabled'] as const
export type CommunityUserStatus = (typeof COMMUNITY_USER_STATUSES)[number]

/** 社区用户：邮箱与用户名唯一，密码仅存 scrypt 哈希，不参与公开内容查询。 */
export const communityUsers = sqliteTable(
  'community_users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    username: text('username').notNull(),
    nickname: text('nickname').notNull(),
    passwordHash: text('password_hash').notNull(),
    avatarSeed: text('avatar_seed').notNull(),
    bio: text('bio').notNull().default(''),
    status: text('status').$type<CommunityUserStatus>().notNull().default('active'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('community_users_email_unique').on(t.email),
    uniqueIndex('community_users_username_unique').on(t.username),
  ],
)

/** 社区会话：只存 token 的 SHA-256 哈希，外键级联删除。 */
export const communitySessions = sqliteTable(
  'community_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => communityUsers.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('community_sessions_user_idx').on(t.userId),
    index('community_sessions_expires_idx').on(t.expiresAt),
  ],
)

export type CommunityUserRow = InferSelectModel<typeof communityUsers>
export type CommunitySessionRow = InferSelectModel<typeof communitySessions>
```

```sql
-- drizzle/0002_community_identity.sql
CREATE TABLE `community_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`username` text NOT NULL,
	`nickname` text NOT NULL,
	`password_hash` text NOT NULL,
	`avatar_seed` text NOT NULL,
	`bio` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_users_email_unique` ON `community_users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `community_users_username_unique` ON `community_users` (`username`);--> statement-breakpoint
CREATE TABLE `community_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `community_sessions_user_idx` ON `community_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `community_sessions_expires_idx` ON `community_sessions` (`expires_at`);
```

```json
// drizzle/meta/_journal.json（完整内容）
{
  "version": "7",
  "dialect": "sqlite",
  "entries": [
    {
      "idx": 0,
      "version": "6",
      "when": 1793444018721,
      "tag": "0000_silky_ikaris",
      "breakpoints": true
    },
    {
      "idx": 1,
      "version": "6",
      "when": 1797117868143,
      "tag": "0001_aspiring_morg",
      "breakpoints": true
    },
    {
      "idx": 2,
      "version": "6",
      "when": 1798377600000,
      "tag": "0002_community_identity",
      "breakpoints": true
    }
  ]
}
```

```ts
// lib/db/migrate.ts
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
```

```ts
// instrumentation.ts（在 migrate(...) 后追加两行）
    const { ensureCommunityTables } = await import('./lib/db/migrate')
    ensureCommunityTables(db)
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/db/community-schema.test.ts`
Expected: PASS（5 项测试）。

- [x] **Step 5: 运行相关回归与迁移命令确认**

Run: `npm test -- tests/lib/db/schema.test.ts tests/lib/draft-isolation.test.ts && npm run typecheck && npm run db:migrate`
Expected: PASS（既有内容表测试与草稿隔离全绿；`tsc --noEmit` 退出码 0；`npm run db:migrate` 输出 `数据库迁移完成: ./drizzle` 且重复执行不报错）。

- [x] **Step 6: 本地提交**

```bash
git add lib/db/schema.ts drizzle/0002_community_identity.sql drizzle/meta/_journal.json lib/db/migrate.ts instrumentation.ts tests/lib/db/community-schema.test.ts
git commit -m "feat(community): 新增社区用户与会话表、0002 迁移及幂等补表守护"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 2: 密码哈希与常量时间校验（task 2.1）

**Files:**
- Create: `lib/community-password.ts`
- Test: `tests/lib/community-password.test.ts`

**Interfaces:**
- Consumes: Node 内置 `node:crypto`（`randomBytes`、`scrypt`、`timingSafeEqual`）与 `node:util`（`promisify`）。
- Produces: `hashPassword(plain: string): Promise<string>` 与 `verifyPassword(plain: string, stored: string): Promise<boolean>`；存储格式 `scrypt$<saltHex>$<hashHex>`（16 字节盐、`N=16384, r=8, p=1, keylen=64`）。Task 6 的注册/登录 Actions 消费这两个函数。

- [x] **Step 1: 写失败的密码哈希测试**

```ts
// tests/lib/community-password.test.ts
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
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-password.test.ts`
Expected: FAIL（`Cannot find module '@/lib/community-password'`）。

- [x] **Step 3: 最小实现**

```ts
// lib/community-password.ts
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const SALT_BYTES = 16
const KEY_LENGTH = 64
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const

/** 生成 scrypt$<saltHex>$<hashHex>，每次使用 16 字节独立随机盐。 */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES)
  const derived = (await scrypt(plain, salt, KEY_LENGTH, SCRYPT_OPTIONS)) as Buffer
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
  const derived = (await scrypt(plain, salt, KEY_LENGTH, SCRYPT_OPTIONS)) as Buffer
  return timingSafeEqual(derived, expected)
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-password.test.ts`
Expected: PASS（5 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/admin-session.test.ts && npm run typecheck`
Expected: PASS（管理员密码校验未受影响；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-password.ts tests/lib/community-password.test.ts
git commit -m "feat(community): 实现 scrypt 加盐密码哈希与常量时间校验"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 3: 输入校验与登录失败限流（task 2.3）

**Files:**
- Create: `lib/community-validation.ts`
- Test: `tests/lib/community-validation.test.ts`

**Interfaces:**
- Consumes: `zod` 4（`package.json` 既有依赖）。
- Produces: `EMAIL_MAX_LENGTH`、`BIO_MAX_LENGTH`、`LOGIN_WINDOW_MS`、`LOGIN_MAX_FAILURES`、`LOGIN_GENERIC_ERROR?`（不放这里，统一文案常量放 `app/(community)/actions.ts`）；`RegisterInput`、`LoginInput`、`parseRegisterInput(raw)`、`parseLoginInput(raw)`、`loginAttemptKey(clientId, account)`、`isLoginRateLimited(key, now?)`、`recordLoginFailure(key, now?)`、`clearLoginFailures(key)`、`resetLoginFailuresForTests()`。Task 6 消费全部解析与限流函数。

- [x] **Step 1: 写失败的校验与限流测试**

```ts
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
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-validation.test.ts`
Expected: FAIL（`Cannot find module '@/lib/community-validation'`）。

- [x] **Step 3: 最小实现**

```ts
// lib/community-validation.ts
import { z } from 'zod'

export const EMAIL_MAX_LENGTH = 254
export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 24
export const NICKNAME_MAX_LENGTH = 24
export const BIO_MAX_LENGTH = 200
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128
export const LOGIN_WINDOW_MS = 15 * 60 * 1000
export const LOGIN_MAX_FAILURES = 5

const emailSchema = z.string().trim().toLowerCase().email('邮箱格式不正确').max(EMAIL_MAX_LENGTH)
const usernameSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, '用户名需为 3–24 位小写字母、数字或下划线')
const nicknameSchema = z.string().trim().min(1, '昵称不能为空').max(NICKNAME_MAX_LENGTH, '昵称不超过 24 个字符')
const bioSchema = z.string().trim().max(BIO_MAX_LENGTH, '简介不超过 200 个字符')
const passwordSchema = z.string()
  .min(PASSWORD_MIN_LENGTH, '密码至少 8 位')
  .max(PASSWORD_MAX_LENGTH, '密码不超过 128 位')
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), '密码需同时包含字母与数字')

const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  nickname: nicknameSchema,
  password: passwordSchema,
})
const loginSchema = z.object({
  account: z.string().trim().toLowerCase().min(1, '请输入账号'),
  password: z.string().min(1, '请输入密码'),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type CommunityField = 'email' | 'username' | 'nickname' | 'password' | 'account'
export type CommunityFieldErrors = Partial<Record<CommunityField, string>>

type ParseResult<T> = { success: true; data: T } | { success: false; fieldErrors: CommunityFieldErrors }

function toFieldErrors(issues: z.core.$ZodIssue[]): CommunityFieldErrors {
  const errors: CommunityFieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0] as CommunityField | undefined
    if (field && !errors[field]) {
      errors[field] = issue.message
    }
  }
  return errors
}

export function parseRegisterInput(raw: {
  email?: unknown
  username?: unknown
  nickname?: unknown
  password?: unknown
}): ParseResult<RegisterInput> {
  const parsed = registerSchema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export function parseLoginInput(raw: { account?: unknown; password?: unknown }): ParseResult<LoginInput> {
  const parsed = loginSchema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export { bioSchema }

/**
 * 登录失败限流：进程内 Map，按「客户端标识 + 规范化账号」记录最近失败时间戳。
 * 限制：仅适用于单实例部署；多实例部署时须替换为共享存储（如 SQLite/Redis）。
 */
const LOGIN_FAILURES = new Map<string, number[]>()

export function loginAttemptKey(clientId: string, account: string): string {
  return `${clientId}::${account.trim().toLowerCase()}`
}

function recentFailures(key: string, now: number): number[] {
  const hits = (LOGIN_FAILURES.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS)
  if (hits.length === 0) {
    LOGIN_FAILURES.delete(key)
  } else {
    LOGIN_FAILURES.set(key, hits)
  }
  return hits
}

export function isLoginRateLimited(key: string, now: number = Date.now()): boolean {
  return recentFailures(key, now).length >= LOGIN_MAX_FAILURES
}

export function recordLoginFailure(key: string, now: number = Date.now()): void {
  const hits = recentFailures(key, now)
  hits.push(now)
  LOGIN_FAILURES.set(key, hits)
}

export function clearLoginFailures(key: string): void {
  LOGIN_FAILURES.delete(key)
}

export function resetLoginFailuresForTests(): void {
  LOGIN_FAILURES.clear()
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-validation.test.ts`
Expected: PASS（10 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/admin-session.test.ts && npm run typecheck`
Expected: PASS（zod 4 既有用法未受影响；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-validation.ts tests/lib/community-validation.test.ts
git commit -m "feat(community): 实现社区字段校验与 15 分钟 5 次登录失败限流"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 4: 社区会话与当前用户读取（task 2.2）

**Files:**
- Create: `lib/community-auth.ts`
- Test: `tests/lib/community-auth.test.ts`

**Interfaces:**
- Consumes: Task 1 的 `communityUsers` / `communitySessions` / `AppDb`、`getDb()`、`next/headers` 的 `cookies()`。
- Produces: `COMMUNITY_SESSION_COOKIE = 'totalk_community'`、`COMMUNITY_SESSION_MAX_AGE_SECONDS = 604800`、`CommunityUserView`、`CommunityAuthContext`、`hashSessionToken(token)`、`getCommunityCookieOptions()`、`createSession(userId, ctx?)`、`setCommunitySessionCookie(token)`、`clearCommunitySessionCookie()`、`getCurrentUser(ctx?)`、`revokeSession(token, ctx?)`、`findActiveUserByUsername(username, db?)`。Task 6/7/8/9 全部消费这些接口。

- [x] **Step 1: 写失败的会话核心测试**

```ts
// tests/lib/community-auth.test.ts
import { createHash } from 'node:crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'
import {
  COMMUNITY_SESSION_COOKIE,
  COMMUNITY_SESSION_MAX_AGE_SECONDS,
  clearCommunitySessionCookie,
  createSession,
  findActiveUserByUsername,
  getCommunityCookieOptions,
  getCurrentUser,
  hashSessionToken,
  revokeSession,
  setCommunitySessionCookie,
  type CommunityUserView,
} from '@/lib/community-auth'

type CookieOptions = ReturnType<typeof getCommunityCookieOptions>
const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  setCalls: [] as { name: string; value: string; options: CookieOptions }[],
  deleted: [] as string[],
}))
const cookieStore = state.cookies
const setCalls = state.setCalls
const deletedCookies = state.deleted

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string, options: CookieOptions) => {
      state.cookies.set(name, value)
      state.setCalls.push({ name, value, options })
    },
    delete: (name: string) => {
      state.cookies.delete(name)
      state.deleted.push(name)
    },
  }),
}))

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  return db
}

const NOW = 1_700_000_000_000
const USER = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
  bio: '关注评测方法',
  status: 'active' as const,
  createdAt: NOW - 1000,
  updatedAt: NOW - 1000,
}

describe('社区会话核心', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    cookieStore.clear()
    setCalls.length = 0
    deletedCookies = []
    db.insert(schema.communityUsers).values(USER).run()
    vi.stubEnv('NODE_ENV', 'development')
  })

  it('createSession 只存 SHA-256 哈希、7 天过期并返回 32 字节 base64url token', () => {
    const token = createSession('u1', { db, now: NOW })
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const rows = db.select().from(schema.communitySessions).all()
    expect(rows).toHaveLength(1)
    expect(rows[0].tokenHash).toBe(createHash('sha256').update(token).digest('hex'))
    expect(rows[0].tokenHash).not.toBe(token)
    expect(rows[0].expiresAt).toBe(NOW + 7 * 24 * 60 * 60 * 1000)
    expect(hashSessionToken(token)).toBe(rows[0].tokenHash)
  })

  it('Cookie 名独立且属性满足 HttpOnly / SameSite=Lax / Path=/ / 7 天，生产开启 Secure', async () => {
    expect(COMMUNITY_SESSION_COOKIE).toBe('totalk_community')
    expect(COMMUNITY_SESSION_MAX_AGE_SECONDS).toBe(60 * 60 * 24 * 7)
    const token = createSession('u1', { db, now: NOW })
    await setCommunitySessionCookie(token)
    expect(setCalls[0].name).toBe(COMMUNITY_SESSION_COOKIE)
    expect(setCalls[0].value).toBe(token)
    expect(setCalls[0].options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800, secure: false })
    vi.stubEnv('NODE_ENV', 'production')
    expect(getCommunityCookieOptions().secure).toBe(true)
  })

  it('getCurrentUser 返回仅含 6 个字段的最小视图，不泄露邮箱与密码哈希', async () => {
    const token = createSession('u1', { db, now: NOW })
    const user = await getCurrentUser({ db, token, now: NOW + 1000 })
    expect(user).toEqual<CommunityUserView>({
      id: 'u1',
      username: 'alice_01',
      nickname: '爱丽丝',
      avatarSeed: 'u1',
      bio: '关注评测方法',
      createdAt: NOW - 1000,
    })
    expect(JSON.stringify(user)).not.toContain(USER.email)
    expect(JSON.stringify(user)).not.toContain(USER.passwordHash)
  })

  it('无 Cookie、篡改 token、过期与禁用用户均返回 null，过期会话被清理', async () => {
    const token = createSession('u1', { db, now: NOW })
    expect(await getCurrentUser({ db, token: undefined, now: NOW })).toBeNull()
    expect(await getCurrentUser({ db, token: `${token}x`, now: NOW })).toBeNull()
    expect(await getCurrentUser({ db, token, now: NOW + COMMUNITY_SESSION_MAX_AGE_SECONDS * 1000 })).toBeNull()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)

    createSession('u1', { db, now: NOW })
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(await getCurrentUser({ db, token, now: NOW + 1000 })).toBeNull()
  })

  it('revokeSession 删除会话行并清除 Cookie', async () => {
    const token = createSession('u1', { db, now: NOW })
    cookieStore.set(COMMUNITY_SESSION_COOKIE, token)
    expect(await getCurrentUser({ db, now: NOW + 1 })).not.toBeNull()
    await revokeSession(token, { db })
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
    expect(deletedCookies).toContain(COMMUNITY_SESSION_COOKIE)
    expect(await getCurrentUser({ db, now: NOW + 2 })).toBeNull()
    await clearCommunitySessionCookie()
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
  })

  it('findActiveUserByUsername 按用户名查活跃用户，禁用或未知返回 null', () => {
    expect(findActiveUserByUsername('  ALICE_01 ', db)?.nickname).toBe('爱丽丝')
    expect(findActiveUserByUsername('nobody', db)).toBeNull()
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(findActiveUserByUsername('alice_01', db)).toBeNull()
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-auth.test.ts`
Expected: FAIL（`Cannot find module '@/lib/community-auth'`）。

- [x] **Step 3: 最小实现**

```ts
// lib/community-auth.ts
import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { and, eq } from 'drizzle-orm'
import { getDb, type AppDb } from '@/lib/db/client'
import { communitySessions, communityUsers } from '@/lib/db/schema'

export const COMMUNITY_SESSION_COOKIE = 'totalk_community'
export const COMMUNITY_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

/** 公开页面与导航允许使用的唯一用户视图。 */
export interface CommunityUserView {
  id: string
  username: string
  nickname: string
  avatarSeed: string
  bio: string
  createdAt: number
}

export interface CommunityAuthContext {
  db?: AppDb
  token?: string
  now?: number
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function getCommunityCookieOptions(): {
  httpOnly: boolean
  sameSite: 'lax'
  path: string
  maxAge: number
  secure: boolean
} {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: COMMUNITY_SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === 'production',
  }
}

/** 生成 32 字节随机 token，仅将 SHA-256 哈希写入数据库并返回原始 token。 */
export function createSession(userId: string, ctx: { db?: AppDb; now?: number } = {}): string {
  const db = ctx.db ?? getDb()
  const now = ctx.now ?? Date.now()
  const token = randomBytes(32).toString('base64url')
  db.insert(communitySessions).values({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt: now + COMMUNITY_SESSION_MAX_AGE_SECONDS * 1000,
    createdAt: now,
  }).run()
  return token
}

export async function setCommunitySessionCookie(token: string): Promise<void> {
  const store = await cookies()
  store.set(COMMUNITY_SESSION_COOKIE, token, getCommunityCookieOptions())
}

export async function clearCommunitySessionCookie(): Promise<void> {
  const store = await cookies()
  store.delete(COMMUNITY_SESSION_COOKIE)
}

function toUserView(row: {
  id: string
  username: string
  nickname: string
  avatarSeed: string
  bio: string
  createdAt: number
}): CommunityUserView {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    avatarSeed: row.avatarSeed,
    bio: row.bio,
    createdAt: row.createdAt,
  }
}

/** 会话校验单一入口：Cookie → 哈希 → 联表查询，要求未过期且账号 active。 */
export async function getCurrentUser(ctx: CommunityAuthContext = {}): Promise<CommunityUserView | null> {
  const token = ctx.token ?? (await cookies()).get(COMMUNITY_SESSION_COOKIE)?.value
  if (!token) {
    return null
  }
  const db = ctx.db ?? getDb()
  const now = ctx.now ?? Date.now()
  const tokenHash = hashSessionToken(token)
  const rows = db
    .select({
      id: communityUsers.id,
      username: communityUsers.username,
      nickname: communityUsers.nickname,
      avatarSeed: communityUsers.avatarSeed,
      bio: communityUsers.bio,
      createdAt: communityUsers.createdAt,
      status: communityUsers.status,
      expiresAt: communitySessions.expiresAt,
    })
    .from(communitySessions)
    .innerJoin(communityUsers, eq(communitySessions.userId, communityUsers.id))
    .where(eq(communitySessions.tokenHash, tokenHash))
    .all()
  const row = rows[0]
  if (!row) {
    return null
  }
  if (row.expiresAt <= now) {
    db.delete(communitySessions).where(eq(communitySessions.tokenHash, tokenHash)).run()
    return null
  }
  if (row.status !== 'active') {
    return null
  }
  return toUserView(row)
}

/** 删除会话行并清除 Cookie；clearCookie=false 供已统一清 Cookie 的调用方使用。 */
export async function revokeSession(
  token: string,
  ctx: { db?: AppDb; clearCookie?: boolean } = {},
): Promise<void> {
  const db = ctx.db ?? getDb()
  db.delete(communitySessions).where(eq(communitySessions.tokenHash, hashSessionToken(token))).run()
  if (ctx.clearCookie !== false) {
    await clearCommunitySessionCookie()
  }
}

export function findActiveUserByUsername(username: string, db: AppDb = getDb()): CommunityUserView | null {
  const rows = db
    .select({
      id: communityUsers.id,
      username: communityUsers.username,
      nickname: communityUsers.nickname,
      avatarSeed: communityUsers.avatarSeed,
      bio: communityUsers.bio,
      createdAt: communityUsers.createdAt,
    })
    .from(communityUsers)
    .where(and(eq(communityUsers.username, username.trim().toLowerCase()), eq(communityUsers.status, 'active')))
    .all()
  return rows[0] ? toUserView(rows[0]) : null
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-auth.test.ts`
Expected: PASS（6 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/db/community-schema.test.ts tests/lib/admin-session.test.ts && npm run typecheck`
Expected: PASS（`totalk_admin` 校验不受影响；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-auth.ts tests/lib/community-auth.test.ts
git commit -m "feat(community): 实现社区会话创建、读取、撤销与最小用户视图"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 5: 徽章四档纯函数（Design Doc §5 / `community-identity` spec）

**Files:**
- Create: `lib/community-badge.ts`
- Test: `tests/lib/community-badge.test.ts`

**Interfaces:**
- Consumes: 无（纯函数，`tone` 取 `tailwind.config.ts` `theme.extend.colors.brand` 既有色名子集）。
- Produces: `CommunityBadgeTone = 'ink' | 'teal' | 'amber' | 'coral'`、`CommunityBadge { label: string; level: number; tone: CommunityBadgeTone }`、`computeCommunityBadge(contributionCount: number): CommunityBadge`。Task 8 的个人主页固定以 `0` 调用，展示「新成员」。

- [x] **Step 1: 写失败的徽章边界测试**

```ts
// tests/lib/community-badge.test.ts
import { describe, expect, it } from 'vitest'
import { computeCommunityBadge } from '@/lib/community-badge'

describe('徽章档位纯函数', () => {
  it('0 贡献为新成员，1–4 为贡献者，5–19 为活跃贡献者，>=20 为资深评测员', () => {
    expect(computeCommunityBadge(0)).toEqual({ label: '新成员', level: 1, tone: 'ink' })
    for (const n of [1, 4]) {
      expect(computeCommunityBadge(n)).toEqual({ label: '贡献者', level: 2, tone: 'teal' })
    }
    for (const n of [5, 19]) {
      expect(computeCommunityBadge(n)).toEqual({ label: '活跃贡献者', level: 3, tone: 'amber' })
    }
    for (const n of [20, 100]) {
      expect(computeCommunityBadge(n)).toEqual({ label: '资深评测员', level: 4, tone: 'coral' })
    }
  })

  it('负数、NaN、Infinity 与小数按 0 或向下取整处理，不抛异常', () => {
    expect(computeCommunityBadge(-1)).toEqual(computeCommunityBadge(0))
    expect(computeCommunityBadge(Number.NaN)).toEqual(computeCommunityBadge(0))
    expect(computeCommunityBadge(Number.POSITIVE_INFINITY)).toEqual(computeCommunityBadge(0))
    expect(computeCommunityBadge(4.9)).toEqual(computeCommunityBadge(4))
    expect(computeCommunityBadge(19.9)).toEqual(computeCommunityBadge(19))
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-badge.test.ts`
Expected: FAIL（`Cannot find module '@/lib/community-badge'`）。

- [x] **Step 3: 最小实现**

```ts
// lib/community-badge.ts
export type CommunityBadgeTone = 'ink' | 'teal' | 'amber' | 'coral'

export interface CommunityBadge {
  label: string
  level: number
  tone: CommunityBadgeTone
}

/**
 * 贡献数 → 徽章纯函数。非法或负输入按 0 处理。
 * 本变更尚无贡献统计表，个人主页固定传 0；后续互动变更以已审核通过的有效贡献数驱动。
 */
export function computeCommunityBadge(contributionCount: number): CommunityBadge {
  const count = Number.isFinite(contributionCount) && contributionCount > 0
    ? Math.floor(contributionCount)
    : 0
  if (count >= 20) {
    return { label: '资深评测员', level: 4, tone: 'coral' }
  }
  if (count >= 5) {
    return { label: '活跃贡献者', level: 3, tone: 'amber' }
  }
  if (count >= 1) {
    return { label: '贡献者', level: 2, tone: 'teal' }
  }
  return { label: '新成员', level: 1, tone: 'ink' }
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-badge.test.ts`
Expected: PASS（2 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/design-tokens.test.ts && npm run typecheck`
Expected: PASS（徽章 tone 色名均属于既有设计 token；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-badge.ts tests/lib/community-badge.test.ts
git commit -m "feat(community): 新增四档社区徽章纯函数并预留贡献数接口"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 6: 注册/登录 Server Actions 与表单页面（task 3.1）

**Files:**
- Create: `app/(community)/actions.ts`
- Create: `app/register/page.tsx`
- Create: `app/login/page.tsx`
- Test: `tests/app/community-actions.test.ts`
- Test: `tests/app/community-forms.test.tsx`

**Interfaces:**
- Consumes: Task 2 `hashPassword` / `verifyPassword`，Task 3 `parseRegisterInput` / `parseLoginInput` / `loginAttemptKey` / `isLoginRateLimited` / `recordLoginFailure` / `clearLoginFailures`，Task 4 `createSession` / `getCurrentUser` / `setCommunitySessionCookie` / `COMMUNITY_SESSION_COOKIE`，Task 1 `communityUsers`。
- Produces: `CommunityFormState`、`INITIAL_COMMUNITY_FORM_STATE`、`LOGIN_GENERIC_ERROR = '账号或密码错误'`、`registerAction`、`loginAction`、`logoutAction`（`app/(community)/actions.ts`）。Task 7 消费 `logoutAction`；Task 6 页面消费 `registerAction` / `loginAction`。

- [x] **Step 1: 写失败的 Actions 与表单测试**

```ts
// tests/app/community-actions.test.ts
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
import { resetLoginFailuresForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
}))
const cookieStore = state.cookies
const db = drizzle(new Database(':memory:'), { schema })
ensureCommunityTables(db)
state.db = db

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.1' }),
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

describe('社区注册/登录/登出 Server Actions', () => {
  beforeEach(() => {
    db.$client.exec('DELETE FROM community_sessions; DELETE FROM community_users;')
    cookieStore.clear()
    resetLoginFailuresForTests()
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
    await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))
    cookieStore.clear()
    const dupEmail = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, username: 'other_1' }))
    expect(dupEmail.fieldErrors?.email).toBe('该邮箱已注册')
    const dupUser = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, email: 'other@example.com' }))
    expect(dupUser.fieldErrors?.username).toBe('该用户名已被使用')
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(1)
  })

  it('注册非法输入返回字段错误和密码强度提示', async () => {
    const state = await registerAction(INITIAL_COMMUNITY_FORM_STATE, form({ ...VALID, password: 'abcdefgh' }))
    expect(state.status).toBe('error')
    expect(state.fieldErrors?.password).toContain('字母与数字')
    expect(state.values?.email).toBe(VALID.email)
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(0)
  })

  it('登录错误密码返回统一文案，5 次失败后第 6 次限流且文案相同，成功登录清除计数', async () => {
    await runRedirect(() => registerAction(INITIAL_COMMUNITY_FORM_STATE, form(VALID)))
    cookieStore.clear()
    for (let i = 0; i < 5; i++) {
      const state = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice@example.com', password: 'WrongPass1' }))
      expect(state.message).toBe(LOGIN_GENERIC_ERROR)
      expect(state.values?.account).toBe('alice@example.com')
    }
    const blocked = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice@example.com', password: VALID.password }))
    expect(blocked.message).toBe(LOGIN_GENERIC_ERROR)
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)

    // 不同客户端不受影响；成功登录清除计数
    const otherState = await loginAction(INITIAL_COMMUNITY_FORM_STATE, form({ account: 'alice_01', password: VALID.password }))
    expect(otherState.message).toBeUndefined()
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
```

```tsx
// tests/app/community-forms.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  state: { status: 'idle' as 'idle' | 'error', message: undefined as string | undefined, fieldErrors: undefined as Record<string, string> | undefined, values: undefined as Record<string, string> | undefined },
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useActionState: () => [mock.state, () => {}, false] }
})
vi.mock('@/app/(community)/actions', () => ({
  INITIAL_COMMUNITY_FORM_STATE: { status: 'idle' },
  registerAction: vi.fn(),
  loginAction: vi.fn(),
}))

import RegisterPage from '@/app/register/page'
import LoginPage from '@/app/login/page'

describe('注册与登录表单可访问性', () => {
  beforeEach(() => {
    mock.state = { status: 'idle', message: undefined, fieldErrors: undefined, values: undefined }
  })

  it('注册表单为每个输入绑定 label、44px 热区与错误 role=alert', () => {
    const html = renderToStaticMarkup(<RegisterPage />)
    for (const id of ['register-email', 'register-username', 'register-nickname', 'register-password']) {
      expect(html).toContain(`for="${id}"`)
      expect(html).toContain(`id="${id}"`)
    }
    expect(html).toContain('min-h-11')
    expect(html).toContain('href="/login"')

    mock.state = { status: 'error', message: '请检查填写内容', fieldErrors: { email: '该邮箱已注册' }, values: { email: 'a@b.com' } }
    const errorHtml = renderToStaticMarkup(<RegisterPage />)
    expect(errorHtml).toContain('role="alert"')
    expect(errorHtml).toContain('该邮箱已注册')
    expect(errorHtml).toContain('value="a@b.com"')
  })

  it('登录表单失败时保留账号输入并展示统一文案', () => {
    const html = renderToStaticMarkup(<LoginPage />)
    expect(html).toContain('for="login-account"')
    expect(html).toContain('for="login-password"')
    expect(html).toContain('href="/register"')

    mock.state = { status: 'error', message: '账号或密码错误', fieldErrors: undefined, values: { account: 'alice@example.com' } }
    const errorHtml = renderToStaticMarkup(<LoginPage />)
    expect(errorHtml).toContain('role="alert"')
    expect(errorHtml).toContain('账号或密码错误')
    expect(errorHtml).toContain('value="alice@example.com"')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/community-actions.test.ts tests/app/community-forms.test.tsx`
Expected: FAIL（`Cannot find module '@/app/(community)/actions'` 与 `@/app/register/page`）。

- [x] **Step 3: 最小实现**

```ts
// app/(community)/actions.ts
'use server'

import { randomUUID } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq, or } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { communityUsers } from '@/lib/db/schema'
import {
  COMMUNITY_SESSION_COOKIE,
  createSession,
  getCurrentUser,
  revokeSession,
  setCommunitySessionCookie,
  clearCommunitySessionCookie,
} from '@/lib/community-auth'
import { hashPassword, verifyPassword } from '@/lib/community-password'
import {
  clearLoginFailures,
  isLoginRateLimited,
  loginAttemptKey,
  parseLoginInput,
  parseRegisterInput,
  recordLoginFailure,
  type CommunityFieldErrors,
} from '@/lib/community-validation'

/** 登录错误与限流共用同一文案，防止账号枚举。 */
export const LOGIN_GENERIC_ERROR = '账号或密码错误'

export interface CommunityFormState {
  status: 'idle' | 'error'
  message?: string
  fieldErrors?: CommunityFieldErrors
  values?: { email?: string; username?: string; nickname?: string; account?: string }
}

export const INITIAL_COMMUNITY_FORM_STATE: CommunityFormState = { status: 'idle' }

async function clientId(): Promise<string> {
  const store = await headers()
  const forwarded = store.get('x-forwarded-for')?.split(',')[0]?.trim()
  return (forwarded || store.get('user-agent')?.trim() || 'local').slice(0, 128)
}

export async function registerAction(
  _prev: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  if (await getCurrentUser()) {
    redirect('/')
  }
  const values = {
    email: String(formData.get('email') ?? ''),
    username: String(formData.get('username') ?? ''),
    nickname: String(formData.get('nickname') ?? ''),
  }
  const parsed = parseRegisterInput({ ...values, password: formData.get('password') })
  if (!parsed.success) {
    return { status: 'error', message: '请检查填写内容', fieldErrors: parsed.fieldErrors, values }
  }

  const db = getDb()
  const { email, username, nickname, password } = parsed.data
  const existing = db
    .select({ email: communityUsers.email, username: communityUsers.username })
    .from(communityUsers)
    .where(or(eq(communityUsers.email, email), eq(communityUsers.username, username)))
    .all()
  const fieldErrors: CommunityFieldErrors = {}
  if (existing.some((row) => row.email === email)) {
    fieldErrors.email = '该邮箱已注册'
  }
  if (existing.some((row) => row.username === username)) {
    fieldErrors.username = '该用户名已被使用'
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', message: '请检查填写内容', fieldErrors, values }
  }

  const id = randomUUID()
  const now = Date.now()
  db.insert(communityUsers).values({
    id,
    email,
    username,
    nickname,
    passwordHash: await hashPassword(password),
    avatarSeed: id,
    bio: '',
    status: 'active',
    createdAt: now,
    updatedAt: now,
  }).run()

  await setCommunitySessionCookie(createSession(id, { db, now }))
  redirect('/')
}

export async function loginAction(
  _prev: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  if (await getCurrentUser()) {
    redirect('/')
  }
  const account = String(formData.get('account') ?? '')
  const parsed = parseLoginInput({ account, password: formData.get('password') })
  const values = { account }
  if (!parsed.success) {
    return { status: 'error', message: LOGIN_GENERIC_ERROR, fieldErrors: parsed.fieldErrors, values }
  }

  const key = loginAttemptKey(await clientId(), parsed.data.account)
  if (isLoginRateLimited(key)) {
    return { status: 'error', message: LOGIN_GENERIC_ERROR, values }
  }

  const db = getDb()
  const rows = db
    .select()
    .from(communityUsers)
    .where(or(eq(communityUsers.email, parsed.data.account), eq(communityUsers.username, parsed.data.account)))
    .all()
  const user = rows[0]
  if (!user || user.status !== 'active' || !(await verifyPassword(String(formData.get('password') ?? ''), user.passwordHash))) {
    recordLoginFailure(key)
    return { status: 'error', message: LOGIN_GENERIC_ERROR, values }
  }

  clearLoginFailures(key)
  await setCommunitySessionCookie(createSession(user.id, { db }))
  redirect('/')
}

/** 每个写操作重新校验会话，删除服务端会话并清除 Cookie。 */
export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser()
  if (user) {
    const token = (await cookies()).get(COMMUNITY_SESSION_COOKIE)?.value
    if (token) {
      await revokeSession(token, { clearCookie: false })
    }
  }
  await clearCommunitySessionCookie()
  redirect('/')
}
```

```tsx
// app/register/page.tsx
'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { INITIAL_COMMUNITY_FORM_STATE, registerAction } from '@/app/(community)/actions'

const INPUT_CLASS = 'min-h-11 rounded-card border border-surface-border bg-surface-canvas px-3 text-body-sm text-ink-primary focus-ring'
const ERROR_CLASS = 'text-body-sm text-brand-coral'
const LABEL_CLASS = 'text-body-sm font-medium text-ink-primary'

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(registerAction, INITIAL_COMMUNITY_FORM_STATE)
  const errors = state.fieldErrors

  return (
    <div className="mx-auto max-w-xl">
      <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card sm:p-8">
        <p className="text-body-sm font-semibold text-brand-indigo">加入 totalk.ai 社区</p>
        <h1 className="mt-2 text-display font-semibold tracking-tight text-ink-primary">注册社区账号</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">社区账号用于个人主页与后续互动，不具备管理后台权限。</p>
        {state.message ? (
          <p role="alert" className="mt-4 rounded-card bg-brand-coral/10 px-4 py-3 text-body-sm text-brand-coral">{state.message}</p>
        ) : null}
        <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-email" className={LABEL_CLASS}>邮箱</label>
            <input id="register-email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email ?? ''} aria-invalid={Boolean(errors?.email)} aria-describedby={errors?.email ? 'register-email-error' : undefined} className={INPUT_CLASS} />
            {errors?.email ? <p id="register-email-error" role="alert" className={ERROR_CLASS}>{errors.email}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-username" className={LABEL_CLASS}>用户名</label>
            <input id="register-username" name="username" type="text" autoComplete="username" defaultValue={state.values?.username ?? ''} aria-invalid={Boolean(errors?.username)} aria-describedby={errors?.username ? 'register-username-error' : undefined} className={INPUT_CLASS} />
            <p className="text-body-sm text-ink-muted">3–24 位小写字母、数字或下划线</p>
            {errors?.username ? <p id="register-username-error" role="alert" className={ERROR_CLASS}>{errors.username}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-nickname" className={LABEL_CLASS}>昵称</label>
            <input id="register-nickname" name="nickname" type="text" autoComplete="nickname" defaultValue={state.values?.nickname ?? ''} aria-invalid={Boolean(errors?.nickname)} aria-describedby={errors?.nickname ? 'register-nickname-error' : undefined} className={INPUT_CLASS} />
            {errors?.nickname ? <p id="register-nickname-error" role="alert" className={ERROR_CLASS}>{errors.nickname}</p> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-password" className={LABEL_CLASS}>密码</label>
            <input id="register-password" name="password" type="password" autoComplete="new-password" aria-invalid={Boolean(errors?.password)} aria-describedby={errors?.password ? 'register-password-error' : undefined} className={INPUT_CLASS} />
            <p className="text-body-sm text-ink-muted">8–128 位，需同时包含字母与数字</p>
            {errors?.password ? <p id="register-password-error" role="alert" className={ERROR_CLASS}>{errors.password}</p> : null}
          </div>
          <button type="submit" disabled={pending} className="min-h-11 rounded-card bg-brand-indigo px-5 text-sm font-medium text-ink-inverse hover:bg-brand-ink focus-ring disabled:opacity-60">
            {pending ? '提交中…' : '创建账号'}
          </button>
        </form>
        <p className="mt-6 text-body-sm text-ink-secondary">已有账号？<Link href="/login" className="font-medium text-brand-indigo focus-ring">去登录</Link></p>
      </section>
    </div>
  )
}
```

```tsx
// app/login/page.tsx
'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { INITIAL_COMMUNITY_FORM_STATE, loginAction } from '@/app/(community)/actions'

const INPUT_CLASS = 'min-h-11 rounded-card border border-surface-border bg-surface-canvas px-3 text-body-sm text-ink-primary focus-ring'
const LABEL_CLASS = 'text-body-sm font-medium text-ink-primary'

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, INITIAL_COMMUNITY_FORM_STATE)

  return (
    <div className="mx-auto max-w-xl">
      <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card sm:p-8">
        <p className="text-body-sm font-semibold text-brand-indigo">欢迎回来</p>
        <h1 className="mt-2 text-display font-semibold tracking-tight text-ink-primary">登录社区账号</h1>
        {state.message ? (
          <p role="alert" className="mt-4 rounded-card bg-brand-coral/10 px-4 py-3 text-body-sm text-brand-coral">{state.message}</p>
        ) : null}
        <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-account" className={LABEL_CLASS}>邮箱或用户名</label>
            <input id="login-account" name="account" type="text" autoComplete="username" defaultValue={state.values?.account ?? ''} aria-invalid={Boolean(state.fieldErrors?.account)} className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className={LABEL_CLASS}>密码</label>
            <input id="login-password" name="password" type="password" autoComplete="current-password" className={INPUT_CLASS} />
          </div>
          <button type="submit" disabled={pending} className="min-h-11 rounded-card bg-brand-indigo px-5 text-sm font-medium text-ink-inverse hover:bg-brand-ink focus-ring disabled:opacity-60">
            {pending ? '提交中…' : '登录'}
          </button>
        </form>
        <p className="mt-6 text-body-sm text-ink-secondary">还没有账号？<Link href="/register" className="font-medium text-brand-indigo focus-ring">立即注册</Link></p>
      </section>
    </div>
  )
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/app/community-actions.test.ts tests/app/community-forms.test.tsx`
Expected: PASS（5 + 2 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/community-auth.test.ts tests/lib/community-validation.test.ts tests/lib/admin-session.test.ts && npm run typecheck`
Expected: PASS（核心与管理员鉴权回归全绿；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add "app/(community)/actions.ts" app/register/page.tsx app/login/page.tsx tests/app/community-actions.test.ts tests/app/community-forms.test.tsx
git commit -m "feat(community): 实现注册登录登出 Server Actions 与 useActionState 表单"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 7: 根布局透传、登出入口与 SiteHeader 登录态（task 3.2）

**Files:**
- Modify: `components/site-header.tsx`
- Modify: `app/layout.tsx`
- Modify: `tests/components/site-header.test.tsx`
- Create: `tests/app/root-layout.test.tsx`

**Interfaces:**
- Consumes: Task 4 `getCurrentUser()` / `CommunityUserView`，Task 6 `logoutAction()`。
- Produces: `<SiteHeader user={user} />`（`user: CommunityUserView | null` 为必填属性），根布局服务端读取并透传；桌面与移动端复用同一 `CommunityAuthControls` 渲染登录/注册或昵称链接 + 登出表单。Task 9/10 验证导航与隔离。

- [x] **Step 1: 写失败的导航与根布局测试**

```tsx
// tests/app/root-layout.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'

const mock = vi.hoisted(() => ({ user: null as CommunityUserView | null, calls: 0 }))

vi.mock('@/lib/community-auth', () => ({
  getCurrentUser: async () => { mock.calls += 1; return mock.user },
}))
vi.mock('@/app/(community)/actions', () => ({ logoutAction: async () => {} }))
vi.mock('next/navigation', () => ({ usePathname: () => '/' }))

import RootLayout from '@/app/layout'

const USER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

describe('根布局服务端登录态透传', () => {
  beforeEach(() => {
    mock.user = null
    mock.calls = 0
  })

  it('匿名访问透传 null 并显示登录/注册入口', async () => {
    const html = renderToStaticMarkup(await RootLayout({ children: <div>内容</div> }))
    expect(mock.calls).toBe(1)
    expect(html).toContain('href="/login"')
    expect(html).toContain('href="/register"')
    expect(html).toContain('内容')
  })

  it('登录后透传当前用户并显示个人主页入口与登出操作', async () => {
    mock.user = USER
    const html = renderToStaticMarkup(await RootLayout({ children: <div>内容</div> }))
    expect(mock.calls).toBe(1)
    expect(html).toContain('href="/members/alice_01"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('退出登录')
  })
})
```

在现有 `tests/components/site-header.test.tsx` 中补充以下 import 与 describe（并把既有的 4 处 `<SiteHeader />` 改为 `<SiteHeader user={null} />`）：

```tsx
// tests/components/site-header.test.tsx（追加到文件末尾）
import type { CommunityUserView } from '@/lib/community-auth'

vi.mock('@/app/(community)/actions', () => ({ logoutAction: async () => {} }))

const MEMBER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

describe('SiteHeader 社区登录态', () => {
  it('未登录时桌面端呈现登录与注册入口，保留既有 7 个导航目标', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    expect(html).toContain('href="/login"')
    expect(html).toContain('href="/register"')
    expect(html).not.toContain('退出登录')
  })

  it('已登录时桌面端显示昵称主页入口与登出表单', () => {
    const html = renderToStaticMarkup(<SiteHeader user={MEMBER} />)
    expect(html).toContain('href="/members/alice_01"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('退出登录')
    expect(html).toContain('<form')
    expect(html).not.toContain('href="/login"')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/root-layout.test.tsx tests/components/site-header.test.tsx`
Expected: FAIL（`SiteHeader` 尚不接受 `user` 属性，测试中断言的 `href="/login"` / `href="/members/alice_01"` / `退出登录` 均不出现；`RootLayout` 返回同步 JSX 而非 Promise，`await RootLayout(...)` 后 `renderToStaticMarkup` 收到非 React 元素）。

- [x] **Step 3: 最小实现**

```tsx
// components/site-header.tsx（完整替换）
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { logoutAction } from '@/app/(community)/actions'
import type { CommunityUserView } from '@/lib/community-auth'

const NAV_ITEMS = [
  { href: '/', label: '首页' },
  { href: '/wiki', label: '评测知识库' },
  { href: '/assistants', label: '助手档案' },
  { href: '/reviews', label: '评测文章' },
  { href: '/compare', label: '横向对比' },
  { href: '/methodology', label: '评测方法论' },
  { href: '/about', label: '数据说明' },
]

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

function CommunityAuthControls({
  user,
  onNavigate,
}: {
  user: CommunityUserView | null
  onNavigate?: () => void
}) {
  if (!user) {
    return (
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-2">
        <Link href="/login" onClick={onNavigate} className="flex min-h-11 items-center justify-center rounded-card px-3 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring">
          登录
        </Link>
        <Link href="/register" onClick={onNavigate} className="flex min-h-11 items-center justify-center rounded-card bg-brand-coralLight px-3 text-sm font-semibold text-brand-ink hover:opacity-90 focus-ring">
          注册
        </Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-2">
      <Link href={`/members/${user.username}`} onClick={onNavigate} className="flex min-h-11 items-center justify-center rounded-card px-3 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring">
        {user.nickname}
      </Link>
      <form action={logoutAction}>
        <button type="submit" onClick={onNavigate} className="flex min-h-11 w-full items-center justify-center rounded-card border border-ink-inverse/30 px-3 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring md:w-auto">
          退出登录
        </button>
      </form>
    </div>
  )
}

export function SiteHeader({ user }: { user: CommunityUserView | null }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname() ?? '/'

  return (
    <header className="sticky top-0 z-40 border-b border-brand-ink/70 bg-brand-ink text-ink-inverse shadow-hero">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center gap-2.5 rounded-card px-1 text-lg font-semibold tracking-tight text-ink-inverse focus-ring"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-indigo text-sm font-bold text-ink-inverse"
          >
            T
          </span>
          <span>
            totalk<span className="text-brand-coralLight">.ai</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="切换导航菜单"
          className="min-h-11 rounded-card border border-ink-inverse/30 px-4 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring md:hidden"
        >
          菜单
        </button>

        <div className="hidden flex-1 flex-col items-end gap-2 md:flex">
          <nav aria-label="主导航" className="flex flex-wrap items-center justify-end gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-ring ${
                    active
                      ? 'bg-ink-inverse/15 text-ink-inverse'
                      : 'text-ink-inverse/85 hover:bg-ink-inverse/10 hover:text-ink-inverse'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
          <CommunityAuthControls user={user} />
        </div>
      </div>

      {open ? (
        <nav aria-label="移动端导航" className="border-t border-ink-inverse/15 bg-brand-inkDeep px-4 py-3 md:hidden">
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium focus-ring ${
                      active
                        ? 'bg-ink-inverse/15 text-ink-inverse'
                        : 'text-ink-inverse/90 hover:bg-ink-inverse/10'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
            <li className="pt-2">
              <CommunityAuthControls user={user} onNavigate={() => setOpen(false)} />
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
```

```tsx
// app/layout.tsx（完整内容，metadata 与 siteUrl 原样保留）
import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getCurrentUser } from '@/lib/community-auth'
import './globals.css'

const siteUrl = process.env.SITE_URL ?? 'https://totalk.ai'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'totalk.ai · 中文 AI 购物助手评测平台',
    template: '%s · totalk.ai',
  },
  description:
    'totalk.ai 聚焦中文 AI 购物助手的专业评测：评测方法论、指标解读、助手档案评分卡与横向对比。',
  openGraph: {
    type: 'website',
    siteName: 'totalk.ai',
    title: 'totalk.ai · 中文 AI 购物助手评测平台',
    description: '评测方法论、指标解读、助手档案评分卡与横向对比。',
    url: siteUrl,
  },
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  return (
    <html lang="zh-CN">
      <body className="flex min-h-screen flex-col">
        <SiteHeader user={user} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  )
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/app/root-layout.test.tsx tests/components/site-header.test.tsx`
Expected: PASS（2 + 6 项测试，其中 SiteHeader 原有 4 项与新增 2 项）。

- [x] **Step 5: 运行相关回归与类型检查**

Run: `npm test -- tests/components/site-footer.test.tsx tests/lib/community-auth.test.ts && npm run typecheck && npm run lint`
Expected: PASS（全站既有组件无破坏；`tsc --noEmit` 与 `next lint` 均无 error）。

- [x] **Step 6: 本地提交**

```bash
git add components/site-header.tsx app/layout.tsx tests/components/site-header.test.tsx tests/app/root-layout.test.tsx
git commit -m "feat(community): 根布局服务端透传登录态并接入全局导航用户菜单"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 8: `/members/[username]` 个人主页（task 3.3）

**Files:**
- Create: `app/members/[username]/page.tsx`
- Test: `tests/app/members-page.test.tsx`

**Interfaces:**
- Consumes: Task 4 `findActiveUserByUsername(username, db?)` → `CommunityUserView | null`，Task 5 `computeCommunityBadge(0)`，既有 `CoverArt`（`components/visuals/cover-art.tsx`）。
- Produces: `MemberProfilePage` 与 `generateMetadata`（默认导出与命名导出）；公开页面仅展示昵称、`@username`、确定性 `CoverArt`、`bio`、徽章/等级与注册日期。

- [x] **Step 1: 写失败的个人主页测试**

```tsx
// tests/app/members-page.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Metadata } from 'next'
import type { CommunityUserView } from '@/lib/community-auth'

const mock = vi.hoisted(() => ({ user: null as CommunityUserView | null }))
const notFound = vi.fn(() => { throw new Error('NEXT_NOT_FOUND') })

vi.mock('@/lib/community-auth', () => ({
  findActiveUserByUsername: async () => mock.user,
}))
vi.mock('next/navigation', () => ({ notFound }))

import MemberProfilePage, { generateMetadata } from '@/app/members/[username]/page'

const USER: CommunityUserView = {
  id: 'u1',
  username: 'alice_01',
  nickname: '爱丽丝',
  avatarSeed: 'u1',
  bio: '关注评测方法与幻觉控制',
  createdAt: Date.UTC(2026, 11, 27),
}

describe('/members/[username] 个人主页', () => {
  beforeEach(() => {
    mock.user = USER
    notFound.mockClear()
  })

  it('展示昵称、@username、简介、确定性头像与新成员徽章，不含隐私字段', async () => {
    const html = renderToStaticMarkup(await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }))
    expect(html).toContain('爱丽丝')
    expect(html).toContain('@alice_01')
    expect(html).toContain('关注评测方法与幻觉控制')
    expect(html).toContain('新成员')
    expect(html).toContain('Lv.1')
    expect(html).toContain('role="img"')
    expect(html).toContain('2026-12-27')
    expect(html).not.toContain('alice@example.com')
    expect(html).not.toContain('password_hash')
    expect(html).not.toContain('token_hash')
    expect(html).not.toContain('scrypt$')
  })

  it('generateMetadata 使用昵称，未知用户返回不存在标题', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ username: 'alice_01' }) }) as Metadata
    expect(meta.title).toContain('爱丽丝')
    mock.user = null
    const missing = await generateMetadata({ params: Promise.resolve({ username: 'nobody' }) }) as Metadata
    expect(missing.title).toBe('成员不存在')
  })

  it('未知或禁用用户返回 notFound()', async () => {
    mock.user = null
    await expect(MemberProfilePage({ params: Promise.resolve({ username: 'nobody' }) })).rejects.toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalledTimes(1)
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/app/members-page.test.tsx`
Expected: FAIL（`Cannot find module '@/app/members/[username]/page'`）。

- [x] **Step 3: 最小实现**

```tsx
// app/members/[username]/page.tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CoverArt } from '@/components/visuals/cover-art'
import { findActiveUserByUsername } from '@/lib/community-auth'
import { computeCommunityBadge, type CommunityBadgeTone } from '@/lib/community-badge'

const BADGE_TONE_CLASS: Record<CommunityBadgeTone, string> = {
  ink: 'bg-brand-ink text-ink-inverse',
  teal: 'bg-brand-teal text-ink-inverse',
  amber: 'bg-brand-amber text-ink-inverse',
  coral: 'bg-brand-coral text-ink-inverse',
}

interface MemberPageProps {
  params: Promise<{ username: string }>
}

function formatRegisterDate(createdAt: number): string {
  return new Date(createdAt).toISOString().slice(0, 10)
}

export async function generateMetadata({ params }: MemberPageProps): Promise<Metadata> {
  const { username } = await params
  const user = findActiveUserByUsername(username)
  return { title: user ? `${user.nickname} (@${user.username})` : '成员不存在' }
}

export default async function MemberProfilePage({ params }: MemberPageProps) {
  const { username } = await params
  const user = findActiveUserByUsername(username)
  if (!user) {
    notFound()
  }
  // 尚无贡献统计表，固定以 0 展示初始徽章；后续互动变更传入已审核通过的有效贡献数。
  const badge = computeCommunityBadge(0)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/" className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring">
        ← 返回首页
      </Link>
      <section className="overflow-hidden rounded-panel border border-surface-border bg-surface-card shadow-card">
        <div className="h-40 sm:h-48">
          <CoverArt seed={user.avatarSeed} label={`${user.nickname} 的确定性头像标识`} />
        </div>
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-display font-semibold text-ink-primary">{user.nickname}</h1>
            <span className="text-body-sm text-ink-muted">@{user.username}</span>
            <span className={`inline-flex min-h-11 items-center rounded-pill px-4 text-xs font-semibold ${BADGE_TONE_CLASS[badge.tone]}`}>
              Lv.{badge.level} · {badge.label}
            </span>
          </div>
          <p className="mt-4 text-body-sm text-ink-secondary">{user.bio || '这位成员还没有填写简介。'}</p>
          <p className="mt-4 text-body-sm text-ink-muted">加入日期：{formatRegisterDate(user.createdAt)}</p>
        </div>
      </section>
    </div>
  )
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/app/members-page.test.tsx`
Expected: PASS（3 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/community-badge.test.ts tests/components/cover-art.test.tsx tests/lib/draft-isolation.test.ts && npm run typecheck`
Expected: PASS（徽章与 `CoverArt` 既有测试全绿；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add "app/members/[username]/page.tsx" tests/app/members-page.test.tsx
git commit -m "feat(community): 新增个人主页与确定性头像、初始徽章展示"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 9: 权限隔离回归与禁用会话清理加固（task 4.1）

**Files:**
- Create: `tests/lib/community-isolation.test.ts`
- Modify: `lib/community-auth.ts`（`getCurrentUser` 对禁用用户同步删除会话行）
- Modify: 无需修改 `openspec/changes/community-identity-and-auth/design.md` 与 `specs/community-identity/spec.md`（基线已含 Design Doc §8 的全部 Spec Patch 内容，本任务以测试固化清单）。

**Interfaces:**
- Consumes: Task 1–8 的全部产出；既有 `lib/admin-session.ts`、`app/admin/(protected)/layout.tsx`、`lib/queries.ts`。
- Produces: 权限隔离回归测试、Spec Patch 文本断言，以及 `getCurrentUser()` 对禁用用户会话的即时失效能力（`lib/community-auth.ts` 接口签名不变）。`lib/admin-session.ts` 与 `lib/queries.ts` 一字不改。

- [x] **Step 1: 写失败的隔离、禁用会话清理与 Spec Patch 测试**

```ts
// tests/lib/community-isolation.test.ts
import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { SESSION_COOKIE, signSession, verifyAdminAction } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, createSession, getCurrentUser, hashSessionToken } from '@/lib/community-auth'
import { listPublishedContent } from '@/lib/queries'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  redirect: vi.fn((to: string) => { throw new Error(`NEXT_REDIRECT:${to}`) }),
}))
const cookieStore = state.cookies
const redirect = state.redirect
const SECRET = 'test-admin-secret-at-least-16'
const NOW = 1_700_000_000_000

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
  }),
}))
vi.mock('next/navigation', () => ({ redirect: (to: string) => state.redirect(to) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-admin-secret-at-least-16' }) }))

import AdminGuardLayout from '@/app/admin/(protected)/layout'

function freshDb() {
  const sqlite = new Database(':memory:')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  return db
}

function insertUser(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values({
    id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝',
    passwordHash: 'scrypt$aa$bb', avatarSeed: 'u1', bio: '', status: 'active',
    createdAt: NOW, updatedAt: NOW,
  }).run()
}

describe('社区身份与管理员权限隔离', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    cookieStore.clear()
    redirect.mockClear()
  })

  it('两个 Cookie 名称独立，管理员 token 不能通过社区校验，社区 token 不能通过管理员校验', async () => {
    expect(SESSION_COOKIE).toBe('totalk_admin')
    expect(COMMUNITY_SESSION_COOKIE).toBe('totalk_community')
    expect(SESSION_COOKIE).not.toBe(COMMUNITY_SESSION_COOKIE)

    insertUser(db)
    const communityToken = createSession('u1', { db, now: NOW })
    expect(verifyAdminAction(communityToken, SECRET)).toBe(false)

    cookieStore.set(SESSION_COOKIE, signSession(SECRET, NOW))
    expect(await getCurrentUser({ db, now: NOW })).toBeNull()
    expect(db.select().from(schema.communitySessions)
      .where(eq(schema.communitySessions.tokenHash, hashSessionToken(signSession(SECRET, NOW))))
      .all()).toHaveLength(0)
  })

  it('仅持 totalk_community Cookie 访问 /admin 被重定向到 /admin/login', async () => {
    insertUser(db)
    const token = createSession('u1', { db, now: NOW })
    cookieStore.set(COMMUNITY_SESSION_COOKIE, token)
    expect(await getCurrentUser({ db, now: NOW })).not.toBeNull()

    await expect(AdminGuardLayout({ children: null })).rejects.toThrow('NEXT_REDIRECT:/admin/login')
    expect(redirect).toHaveBeenCalledWith('/admin/login')
  })

  it('禁用用户读取时立即删除残留会话，重新启用也不会复活旧 token', async () => {
    insertUser(db)
    const token = createSession('u1', { db, now: NOW })
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(await getCurrentUser({ db, token, now: NOW + 1 })).toBeNull()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
    db.update(schema.communityUsers).set({ status: 'active' }).run()
    expect(await getCurrentUser({ db, token, now: NOW + 2 })).toBeNull()
  })

  it('社区用户存在不影响 publishedOnly() 与访客公开内容读取', async () => {
    insertUser(db)
    db.insert(schema.contentItems).values([
      { id: 'c1', type: 'wiki', slug: 'pub', title: '已发布词条', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
    ]).run()
    const published = await listPublishedContent(db)
    expect(published.map((c) => c.slug)).toEqual(['pub'])
    expect(JSON.stringify(published)).not.toContain('alice@example.com')
  })

  it('Spec Patch 已在 design.md 与 community-identity/spec.md 落定', () => {
    const design = readFileSync('openspec/changes/community-identity-and-auth/design.md', 'utf8')
    expect(design).toContain('drizzle/0002_*.sql')
    expect(design).toContain('ensureCommunityTables')
    expect(design).toContain('computeCommunityBadge(contributionCount)')
    expect(design).toContain('8–128 字符且同时包含字母与数字')
    expect(design).toContain('15 分钟窗口内')

    const spec = readFileSync('openspec/changes/community-identity-and-auth/specs/community-identity/spec.md', 'utf8')
    expect(spec).toContain('徽章档位由贡献数纯函数计算')
    expect(spec).toContain('已审核通过的有效贡献数')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-isolation.test.ts`
Expected: FAIL（仅「禁用用户读取时立即删除残留会话」失败：断言 `community_sessions` 为 0 行但实际仍有 1 行，其余 4 项通过）。

- [x] **Step 3: 最小实现（禁用用户同步删除会话）**

在 `lib/community-auth.ts` 的 `getCurrentUser` 中，把过期判断与禁用判断合并为同一清理分支：

```ts
  if (row.expiresAt <= now || row.status !== 'active') {
    db.delete(communitySessions).where(eq(communitySessions.tokenHash, tokenHash)).run()
    return null
  }
  return toUserView(row)
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-isolation.test.ts`
Expected: PASS（5 项测试）。

- [x] **Step 5: 运行相关回归**

Run: `npm test -- tests/lib/community-auth.test.ts tests/lib/admin-session.test.ts tests/lib/draft-isolation.test.ts tests/app/community-actions.test.ts && npm run typecheck`
Expected: PASS（会话、管理员 HMAC 与草稿隔离基线全绿；`tsc --noEmit` 退出码 0）。

- [x] **Step 6: 本地提交**

```bash
git add lib/community-auth.ts tests/lib/community-isolation.test.ts
git commit -m "fix(community): 禁用用户读取时即时清理会话并补齐权限隔离回归"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Task 10: 全量验证与响应式/安全复核（task 4.2）

**Files:**
- Create: `tests/lib/community-verification.test.ts`
- Create: `docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md`

**Interfaces:**
- Consumes: Task 1–9 的全部产出与本任务实际执行的验证结果。
- Produces: `npm test` / `npm run typecheck` / `npm run lint` / `npm run build` 全绿证据、1280×800 与 375×812 视口复核记录、上线前数据库备份提示与最终本地提交。

- [x] **Step 1: 写失败的验证报告完整性测试**

```ts
// tests/lib/community-verification.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const REPORT = 'docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md'

describe('社区身份与认证全量验证记录', () => {
  it('记录四条全量命令结果与 1280×800 / 375×812 两档视口复核', () => {
    const content = readFileSync(REPORT, 'utf8')
    for (const token of [
      'npm test', 'npm run typecheck', 'npm run lint', 'npm run build',
      '1280×800', '375×812', 'PASS', 'totalk_admin', 'totalk_community',
    ]) {
      expect(content, `报告缺少 ${token}`).toContain(token)
    }
    expect(content).not.toContain('TODO')
    expect(content).not.toContain('TBD')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/community-verification.test.ts`
Expected: FAIL（`ENOENT: no such file or directory, open 'docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md'`）。

- [x] **Step 3: 执行全量验证、视口复核并写出记录报告**

Run（逐条执行并记录真实输出，禁止略过任何红项）：

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Expected: 四条命令均退出码 0（`npm test` 覆盖 Task 1–9 全部新增测试与 45 个基线测试文件；`npm run build` 成功，因根布局 `cookies()` 使全站页面呈现动态 ƒ，属设计预期）。

Run: `npm run dev` 后在浏览器 DevTools 逐项核对 1280×800 与 375×812：

- `/login` 与 `/register`：`<label>` 与输入正确绑定，字段错误显示 `role="alert"`，登录失败保留账号输入；按钮与输入框热区 ≥ 44px，键盘 Tab 可见 `focus-ring`。
- `SiteHeader`：匿名显示 `/login`、`/register`；登录后显示昵称链接 `/members/[username]` 与「退出登录」；展开移动端菜单后同样可用，且保留 7 个既有导航项。
- `/members/[username]`：展示昵称、`@username`、确定性 `CoverArt` 头像、「新成员」徽章与注册日期；页面 HTML 与 RSC payload 不含邮箱、`password_hash`、`token_hash`；未知用户返回 404。
- 权限隔离：持 `totalk_community` Cookie 访问 `/admin` 被重定向到 `/admin/login`；仅持 `totalk_admin` Cookie 不产生社区登录态；未登录访客可只读浏览已发布词条、对比页与方法论页。
- 两档视口均无横向溢出（`document.documentElement.scrollWidth <= window.innerWidth`），无外链图片请求。

将真实命令输出摘要与上述复核结果写入 `docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md`，并注明「上线前执行 `bash scripts/backup-db.sh` 备份 `data/totalkai.db`」。

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/lib/community-verification.test.ts`
Expected: PASS（1 项测试，报告完整）。

- [x] **Step 5: 运行相关最终回归与工作区核对**

Run: `npm test && npm run typecheck && git status --short`
Expected: PASS（全量测试全绿、`tsc --noEmit` 退出码 0；`git status --short` 不含 `lib/admin-session.ts`、`lib/queries.ts`、`app/admin/**`、`scripts/seed-*.ts`、`package.json` 与本计划未涉及的改动）。

- [x] **Step 6: 本地提交**

```bash
git add tests/lib/community-verification.test.ts docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md
git commit -m "test(community): 完成全量验证、响应式复核与上线备份记录"
```

archived-with: 2026-12-27-community-identity-and-auth
---

## Self-Review（对照 Design Doc 与 delta spec）

- [x] **数据与迁移覆盖**：Design Doc §3 的 `community_users` / `community_sessions` 两张表、唯一/用户/过期索引、`drizzle/0002_community_identity.sql`、`_journal.json` `idx: 2`、`lib/db/migrate.ts` 的 `ensureCommunityTables(db)`、`instrumentation.ts` 启动路径、上线备份提示 → Task 1 + Task 10。
- [x] **认证核心覆盖**：§4.1 `scrypt` 加盐与 `timingSafeEqual` → Task 2；§4.2 `totalk_community` Cookie 属性、SHA-256 token、创建/读取/撤销/过期清理/禁用用户 → Task 4；§4.3 邮箱/用户名/昵称/简介/密码强度与 15 分钟 5 次限流、单实例说明 → Task 3。
- [x] **页面与交互覆盖**：§5 根布局 `async` + `getCurrentUser()` + `SiteHeader` 透传 → Task 7；`/register`、`/login` 的 `useActionState` 与统一文案 → Task 6；登出 Server Action 与用户菜单 → Task 6 + Task 7；`/members/[username]`、`generateMetadata`、`CoverArt` 与徽章纯函数 → Task 5 + Task 8。
- [x] **权限与风险覆盖**：§6 社区账号 ≠ 管理员、`publishedOnly()` 未改、访客只读、全站动态渲染、SQLite WAL 与迁移幂等、无邮箱验证/无 token 漂移 → Task 1、Task 9、Task 10。
- [x] **测试策略覆盖**：§7 纯函数、会话、迁移幂等、页面与隔离、全量四条命令与两档视口 → Task 1–10 逐项对应。
- [x] **Spec Patch 覆盖**：§8 `design.md` Decision 1/4 与已收敛 Open Questions、`community-identity/spec.md` 四档徽章 Scenario → 基线已落定，Task 9 Step 1 以测试固化。
- [x] **tasks.md 覆盖**：1.1/1.2 → Task 1；2.1 → Task 2；2.2 → Task 4；2.3 → Task 3；3.1 → Task 6；3.2 → Task 7；3.3 → Task 8；4.1 → Task 9；4.2 → Task 10（另 Task 5 覆盖徽章纯函数）。
- [x] **无占位符**：每个代码步骤给出完整代码与精确命令，无 TBD / TODO /「类似 Task N」；所有 Step 与 Self-Review 勾选框初始为 `- [x]`。
- [x] **类型与命名一致性**：`CommunityUserView`（6 字段）、`CommunityAuthContext`、`createSession` / `getCurrentUser` / `revokeSession` / `findActiveUserByUsername`、`hashPassword` / `verifyPassword`、`parseRegisterInput` / `parseLoginInput` / `loginAttemptKey` / `isLoginRateLimited` / `recordLoginFailure` / `clearLoginFailures`、`computeCommunityBadge`、`CommunityFormState` / `INITIAL_COMMUNITY_FORM_STATE` / `registerAction` / `loginAction` / `logoutAction`、`ensureCommunityTables` 在所有生产者与消费者任务中拼写与签名一致。
- [x] **提交约束**：每个 Task 的最后一步均为「本地 git commit（不推送远端）」，无「实施时不执行 git commit」之类与 Comet SDD 冲突的表述。
