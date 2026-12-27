import { EditorialHome } from '@/components/home/editorial-home'
import { getDb } from '@/lib/db/client'
import { listPublishedContent } from '@/lib/queries'

// 内容在请求时读取，构建期不依赖数据库
export const dynamic = 'force-dynamic'

async function loadContent() {
  try {
    return await listPublishedContent(getDb())
  } catch {
    // 数据库不可用时降级为空列表，页面仍需正常返回 200
    return []
  }
}

export default async function HomePage() {
  const items = await loadContent()
  return <EditorialHome publishedCount={items.length} items={items} />
}
