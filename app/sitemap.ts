import type { MetadataRoute } from 'next'
import { getDb } from '@/lib/db/client'
import { getAllPublishedContent } from '@/lib/queries'
import { buildSitemapEntries } from '@/lib/sitemap'

const siteUrl = process.env.SITE_URL ?? 'https://totalk.ai'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const items = await getAllPublishedContent(getDb())
    return buildSitemapEntries(items, siteUrl)
  } catch {
    // 数据库不可用时降级为仅静态路由
    return buildSitemapEntries([], siteUrl)
  }
}
