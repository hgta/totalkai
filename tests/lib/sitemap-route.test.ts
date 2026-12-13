import { describe, expect, it } from 'vitest'

describe('sitemap 路由动态化（回归守护）', () => {
  it('sitemap 路由导出 force-dynamic，确保部署后新增内容自动收录', async () => {
    const mod = await import('@/app/sitemap')
    expect((mod as { dynamic?: string }).dynamic).toBe('force-dynamic')
  })
})
