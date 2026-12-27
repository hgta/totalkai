import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const REPORT = 'docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md'

describe('社区身份与认证全量验证记录', () => {
  it('记录四条全量命令结果与 1280×800 / 375×812 两档视口复核', () => {
    const content = readFileSync(REPORT, 'utf8')
    for (const token of [
      'npm test',
      'npm run typecheck',
      'npm run lint',
      'npm run build',
      '1280×800',
      '375×812',
      'PASS',
      'totalk_admin',
      'totalk_community',
    ]) {
      expect(content, `报告缺少 ${token}`).toContain(token)
    }
    expect(content).not.toContain('TODO')
    expect(content).not.toContain('TBD')
  })
})
