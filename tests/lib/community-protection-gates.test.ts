// tests/lib/community-protection-gates.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

function source(path: string): string {
  return readFileSync(path, 'utf8')
}

describe('社区公共保护文件与隔离门禁', () => {
  it('公共保护文件与隔离门禁未被放宽', () => {
    // 管理员会话守卫：Cookie 名、签名校验与恒定时间比较仍在。
    const adminSession = source('lib/admin-session.ts')
    expect(adminSession).toContain("SESSION_COOKIE = 'totalk_admin'")
    expect(adminSession).toContain('export function verifySession(')
    expect(adminSession).toContain('export function verifyAdminAction(')
    expect(adminSession).toContain('timingSafeEqual')

    // 前台唯一已发布条件与官方评分查询未被放宽。
    const queries = source('lib/queries.ts')
    expect(queries).toContain('export function publishedOnly()')
    expect(queries).toContain("eq(contentItems.status, 'published')")
    expect((queries.match(/publishedOnly\(\)/g) ?? []).length).toBeGreaterThanOrEqual(8)
    expect(queries).toContain('export async function getScoresForAssistant(')
    expect(queries).not.toContain('communityVotes')
    expect(queries).not.toContain('communityComments')

    // 官方评分卡、对比矩阵与可视化数据入口均不引入社区众测。
    for (const path of [
      'components/content/score-card.tsx',
      'components/content/compare-table.tsx',
      'components/visuals/score-matrix.tsx',
      'lib/visual-page-data.ts',
    ]) {
      const content = source(path)
      expect(content, `${path} 不应引用社区众测`).not.toContain('社区众测')
      expect(content, `${path} 不应引用社区投票表`).not.toContain('communityVotes')
    }
    expect(source('components/content/score-card.tsx')).toContain('export function ScoreCard(')
    expect(source('components/content/score-card.tsx')).toContain('!demo && byDim.size > 0')
    expect(source('components/content/compare-table.tsx')).toContain('<ScoreMatrix')

    // 互动写操作入口全部先调用 getCurrentUser() 校验社区登录态。
    const interactions = source('app/(community)/interaction-actions.ts')
    const actionBodies = interactions.split(/(?=export async function \w+Action\()/).slice(1)
    expect(actionBodies.length).toBeGreaterThanOrEqual(10)
    for (const body of actionBodies) {
      expect(body).toContain('await getCurrentUser()')
      expect(body.indexOf('await getCurrentUser()')).toBeLessThan(body.indexOf('getDb()'))
    }
    expect(interactions).toContain("status: 'in-review'")

    // 管理员审核入口通过 assertAdmin() 校验并输出结构化审计日志。
    const moderation = source('app/admin/(protected)/community-actions.ts')
    expect(moderation).toContain('async function assertAdmin()')
    expect(moderation).toContain('verifyAdminAction(')
    expect(moderation).toContain('nextModerationStatus(')
    expect(moderation).toContain('canModerate(')
    expect(moderation).toContain('[community-audit]')
    expect(moderation).toContain('export async function moderateCommentAction(')
    expect(moderation).toContain('export async function moderateTopicAction(')

    // 未新增运行时依赖（基线六项完整列出，逐项核对）。
    const deps = JSON.parse(source('package.json')).dependencies as Record<string, string>
    expect(Object.keys(deps).sort()).toEqual([
      'better-sqlite3', 'drizzle-orm', 'next', 'react', 'react-dom', 'zod',
    ])
  })

  it('社区互动迁移与启动补表仅含幂等 DDL，无 DML', () => {
    const ddl = source('drizzle/0003_community_interactions.sql')
    for (const table of [
      'community_bookmarks', 'community_comments', 'community_follows',
      'community_reactions', 'community_topics', 'community_votes',
    ]) {
      expect(ddl).toContain(`CREATE TABLE \`${table}\``)
    }
    expect(ddl).not.toMatch(/^\s*(INSERT|UPDATE|DELETE)\b/im)
    expect(ddl).not.toContain('USE ')

    const migrate = source('lib/db/migrate.ts')
    expect(migrate).toContain('export function ensureCommunityTables(')
    expect(migrate).toContain('export function ensureCommunityInteractionTables(')
    expect(migrate).toContain('CREATE TABLE IF NOT EXISTS community_votes')
    expect(migrate).toContain('runMigrations(')
  })
})
