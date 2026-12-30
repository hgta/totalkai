import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

function read(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8')
}

describe('站点基线资源与构建配置', () => {
  it('提供品牌配色的 SVG 图标与多尺寸 ICO 收藏图标', () => {
    expect(existsSync(new URL('../../app/icon.svg', import.meta.url))).toBe(true)
    const svg = read('app/icon.svg')
    expect(svg).toContain('<svg')
    for (const color of ['#0B1B33', '#3B5BDB', '#FFA94D']) {
      expect(svg, color).toContain(color)
    }

    const icoPath = new URL('../../public/favicon.ico', import.meta.url)
    expect(existsSync(icoPath)).toBe(true)
    const ico = readFileSync(icoPath)
    // ICO 头：保留字段 0x0000、类型 0x0001、图像数量
    expect(ico.readUInt16LE(0)).toBe(0)
    expect(ico.readUInt16LE(2)).toBe(1)
    expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(2)
    const sizes = []
    for (let i = 0; i < ico.readUInt16LE(4); i++) {
      const entry = 6 + i * 16
      const w = ico[entry]
      const h = ico[entry + 1]
      sizes.push(w === 0 ? 256 : w)
      expect(w).toBe(h)
    }
    expect(sizes).toEqual(expect.arrayContaining([16, 32]))
  })

  it('Next 配置与启动期条件守卫避免 dev 模式打包原生模块导致 fs 解析失败', () => {
    expect(read('next.config.ts')).toContain("serverExternalPackages: ['better-sqlite3']")
    const instrumentation = read('instrumentation.ts')
    expect(instrumentation).toContain("if (process.env.NEXT_RUNTIME === 'nodejs')")
    expect(instrumentation).toMatch(/if \(process\.env\.NEXT_RUNTIME === 'nodejs'\) \{[\s\S]*await import\('\.\/lib\/db\/client'\)/)
  })

  it('CI 与部署工作流使用非 Node 20 弃用版本的 Actions', () => {
    for (const workflow of ['.github/workflows/ci.yml', '.github/workflows/deploy.yml']) {
      const src = read(workflow)
      expect(src, workflow).toContain('actions/checkout@v5')
      expect(src, workflow).not.toContain('actions/checkout@v4')
      expect(src, workflow).toMatch(/actions\/setup-node@v[6-9]/)
      expect(src, workflow).not.toContain('actions/setup-node@v4')
    }
  })
})
