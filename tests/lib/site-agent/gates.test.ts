import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

function root(relative: string): string {
  return fileURLToPath(new URL(`../../../${relative}`, import.meta.url))
}

function source(relative: string): string {
  return readFileSync(root(relative), 'utf8')
}

describe('website-as-agent 硬边界门禁', () => {
  it('运行时依赖固定 6 项，无新增数据库迁移', () => {
    const pkg = JSON.parse(source('package.json')) as {
      dependencies: Record<string, string>
    }
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
      'better-sqlite3', 'drizzle-orm', 'next', 'react', 'react-dom', 'zod',
    ])
    expect(readdirSync(root('drizzle')).filter((f) => f.endsWith('.sql'))).toEqual([
      '0000_silky_ikaris.sql', '0001_aspiring_morg.sql', '0002_community_identity.sql',
      '0003_community_interactions.sql', '0004_ai_eval_agent.sql',
    ])
  })

  it('未修改 publishedOnly、管理员鉴权与社区审核实现', () => {
    expect(source('lib/queries.ts')).toContain("return eq(contentItems.status, 'published')")
    expect(source('lib/admin-session.ts')).toContain('export function verifyAdminAction')
    expect(source('lib/community-moderation.ts')).toContain('export function checkCommunityContent')
  })

  it('未写入官方 assistant_scores，仅读取已发布评分', () => {
    for (const relative of ['lib/site-agent/tools.ts', 'app/api/site-agent/service.ts']) {
      const code = source(relative)
      expect(code).not.toMatch(/(insert|update)\(assistantScores\)/)
    }
  })

  it('前端组件不接触密钥明文或密文', () => {
    for (const file of readdirSync(root('components/site-agent'))) {
      const code = source(`components/site-agent/${file}`)
      expect(code).not.toContain('apiKeyCipher')
      expect(code).not.toContain('decryptApiKey')
      expect(code).not.toContain('encryptApiKey')
    }
  })
})
