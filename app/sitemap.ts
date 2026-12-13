import type { MetadataRoute } from 'next'
import { getDb } from '@/lib/db/client'
import { getAllPublishedContent } from '@/lib/queries'
import { buildSitemapEntries } from '@/lib/sitemap'

const siteUrl = process.env.SITE_URL ?? 'https://totalk.ai'

// 动态生成：种子内容在部署后写入，若构建期静态生成会导致新内容不进入 sitemap。
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const items = await getAllPublishedContent(getDb())
    return buildSitemapEntries(items, siteUrl)
  } catch {
    // 数据库不可用时降级为仅静态路由
    return buildSitemapEntries([], siteUrl)
  }
}
