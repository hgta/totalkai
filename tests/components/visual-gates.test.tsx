import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS, SEED_REVIEWS } from '@/scripts/seed-data'

const BASE_REF = '263fda8f288440f4728d6639e4fee05cad1f2dae'

// 从项目根目录读取源码，供静态门禁检查使用
function read(path: string): string {
  return readFileSync(path, 'utf8')
}

describe('多模态展示交付门禁', () => {
  it('零新增运行时依赖（package.json 与 base-ref 完全一致）', () => {
    const normalize = (text: string) => text.replace(/\r\n/g, '\n')
    const base = execFileSync('git', ['show', `${BASE_REF}:package.json`], { encoding: 'utf8' })
    expect(normalize(read('package.json'))).toBe(normalize(base))
  })

  it('所有示例位显式传 preview 且由 PreviewBadge 驱动', () => {
    for (const path of [
      'app/page.tsx',
      'app/compare/page.tsx',
      'app/assistants/page.tsx',
      'components/home/editorial-home.tsx',
    ]) {
      const src = read(path)
      expect(src, path).toMatch(/preview[={]/)
    }
    expect(read('components/visuals/preview-badge.tsx')).toContain('示例预览 · 非真实评测结论')
    expect(read('components/visuals/preview-badge.tsx')).toContain('href="/about"')
  })

  it('示例数据不进入 sitemap 与数据库写入路径', () => {
    expect(read('app/sitemap.ts')).not.toContain('sample-preview')
    expect(read('lib/sitemap.ts')).not.toContain('sample-preview')
    expect(read('lib/sample-preview.ts')).not.toMatch(/insert|update|delete|db\/client|queries/)
    const serialized = JSON.stringify(SAMPLE_PREVIEW_SERIES)
    for (const a of SEED_ASSISTANTS) expect(serialized).not.toContain(a.title)
    for (const r of SEED_REVIEWS) expect(serialized).not.toContain(r.title)
  })

  it('375px 矩阵横向滚动与 1280px 栅格响应式类名齐备', () => {
    const matrix = read('components/visuals/score-matrix.tsx')
    expect(matrix).toContain('overflow-x-auto')
    expect(matrix).toContain('sticky left-0')
    expect(matrix).toContain('min-w-[640px]')
    expect(read('components/home/editorial-home.tsx')).toContain('lg:grid-cols-2')
    expect(read('components/home/editorial-home.tsx')).toContain('lg:grid-cols-3')
    expect(read('components/visuals/dimension-map.tsx')).toContain('width="44"')
  })

  it('全量组件为纯服务端组件，颜色仅来自 tailwind.config.ts', () => {
    const files = [
      'components/visuals/preview-badge.tsx',
      'components/visuals/dimension-radar.tsx',
      'components/visuals/score-matrix.tsx',
      'components/visuals/ranking-card.tsx',
      'components/visuals/dimension-map.tsx',
      'components/visuals/data-story-card.tsx',
    ]
    for (const file of files) {
      const src = read(file)
      expect(src, file).not.toContain("'use client'")
      expect(src, file).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    }
  })
})
