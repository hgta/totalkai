import type { ContentType } from './db/schema'

const TYPE_PREFIX: Record<ContentType, string> = {
  wiki: '/wiki',
  assistant_profile: '/assistants',
  review_article: '/reviews',
}

/** 前台详情页路由映射；未发布内容不进入列表，因此此处只接收已发布条目。 */
export function contentItemHref(item: { type: ContentType; slug: string }): string {
  return `${TYPE_PREFIX[item.type]}/${item.slug}`
}
