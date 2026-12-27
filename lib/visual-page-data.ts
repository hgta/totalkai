import type { AppDb } from './db/client'
import type { AssistantProfileView, AssistantScoreView } from './queries'
import { getScoresForAssistant, listAssistantProfiles } from './queries'
import { selectVisualChannel, type ChannelAssistant, type VisualChannel } from './visual-channel'

export interface PublishedVisualData extends VisualChannel {
  publishedAssistants: AssistantProfileView[]
  scoresById: Record<string, AssistantScoreView[]>
}

/** 前台可视化统一数据入口：只走 publishedOnly() 查询，并显式给出 preview 标记。 */
export async function loadPublishedVisualData(db: AppDb): Promise<PublishedVisualData> {
  const publishedAssistants = await listAssistantProfiles(db)
  const scoresById: Record<string, AssistantScoreView[]> = {}
  await Promise.all(
    publishedAssistants.map(async (p) => {
      scoresById[p.id] = await getScoresForAssistant(db, p.id)
    }),
  )
  const channelAssistants: ChannelAssistant[] = publishedAssistants.map((p) => ({
    id: p.id,
    label: p.title,
    demo: p.demo,
  }))
  const channel = selectVisualChannel(channelAssistants, scoresById)
  return { ...channel, publishedAssistants, scoresById }
}
