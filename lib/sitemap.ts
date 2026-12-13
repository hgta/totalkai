import type { MetadataRoute } from 'next'
import type { ContentItem, ContentType } from './db/schema'

export type { ContentItem } from './db/schema'

/** 静态路由：始终收录。 */
const STATIC_PATHS = [
  '/',
  '/wiki',
  '/assistants',
  '/reviews',
  '/compare',
  '/methodology',
  '/about',
]

/** 内容类型 → URL 路径前缀。 */
const TYPE_PREFIX: Record<ContentType, string> = {
  wiki: '/wiki/',
  assistant_profile: '/assistants/',
  review_article: '/reviews/',
}

/**
 * 构建 sitemap 条目。调用方传入的 items 应已过滤为 published。
 * 静态路由固定收录，动态内容按类型生成 URL。
 */
export function buildSitemapEntries(
  items: ContentItem[],
  siteUrl: string,
): MetadataRoute.Sitemap {
  const base = siteUrl.replace(/\/+$/, '')
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: 'weekly',
    priority: path === '/' ? 1 : 0.7,
  }))

  for (const item of items) {
    const prefix = TYPE_PREFIX[item.type]
    if (!prefix) continue
    entries.push({
      url: `${base}${prefix}${item.slug}`,
      lastModified: item.publishedAt
        ? new Date(item.publishedAt)
        : new Date(item.updatedAt),
      changeFrequency: 'monthly',
      priority: 0.6,
    })
  }

  return entries
}
