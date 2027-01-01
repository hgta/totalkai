import { isNull } from 'drizzle-orm'
import { EditorialHome } from '@/components/home/editorial-home'
import { listLatestPublishedTopics } from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import { listPublishedContent } from '@/lib/queries'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { loadPublishedVisualData, type PublishedVisualData } from '@/lib/visual-page-data'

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

async function loadVisual(): Promise<PublishedVisualData> {
  try {
    return await loadPublishedVisualData(getDb())
  } catch {
    return { preview: true, series: [...SAMPLE_PREVIEW_SERIES], publishedAssistants: [], scoresById: {} }
  }
}

async function loadCommunityTopics() {
  try {
    return await listLatestPublishedTopics(getDb(), 6)
  } catch {
    // 数据库不可用时降级为空列表，动态流显示空态
    return []
  }
}

async function loadModelState(): Promise<{
  modelConfigured: boolean
  modelApiKeyMask: string | null
}> {
  try {
    const row = getDb().select({
      apiKeyMask: agentModelConnections.apiKeyMask,
      status: agentModelConnections.status,
    }).from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .get()
    return {
      modelConfigured: Boolean(row && row.status === 'active'),
      modelApiKeyMask: row?.apiKeyMask ?? null,
    }
  } catch {
    return { modelConfigured: false, modelApiKeyMask: null }
  }
}

export default async function HomePage() {
  const [items, visual, communityTopics, modelState] = await Promise.all([
    loadContent(),
    loadVisual(),
    loadCommunityTopics(),
    loadModelState(),
  ])
  return (
    <EditorialHome
      publishedCount={items.length}
      items={items}
      visualSeries={visual.series}
      preview={visual.preview}
      communityTopics={communityTopics}
      modelConfigured={modelState.modelConfigured}
      modelApiKeyMask={modelState.modelApiKeyMask}
    />
  )
}
