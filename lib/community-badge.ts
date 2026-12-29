import type { CoverTone } from '@/components/visuals/cover-art'

export type CommunityBadgeTone = Extract<CoverTone, 'ink' | 'teal' | 'amber' | 'coral'>

export interface CommunityBadge {
  label: string
  level: number
  tone: CommunityBadgeTone
}

/**
 * 贡献数 → 徽章纯函数。非法或负输入按 0 处理。
 * 本变更尚无贡献统计表，个人主页固定传 0；后续互动变更以已审核通过的有效贡献数驱动。
 */
export function computeCommunityBadge(contributionCount: number): CommunityBadge {
  const count = Number.isFinite(contributionCount) && contributionCount > 0
    ? Math.floor(contributionCount)
    : 0
  if (count >= 20) {
    return { label: '资深评测员', level: 4, tone: 'coral' }
  }
  if (count >= 5) {
    return { label: '活跃贡献者', level: 3, tone: 'amber' }
  }
  if (count >= 1) {
    return { label: '贡献者', level: 2, tone: 'teal' }
  }
  return { label: '新成员', level: 1, tone: 'ink' }
}
