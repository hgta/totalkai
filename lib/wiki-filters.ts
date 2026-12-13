import type { WikiEntryView } from './queries'

/** 默认聚焦的三个电商相关应用场景。 */
export const WIKI_SCENARIOS = ['电商导购', '购物决策', '售后客服'] as const

/**
 * 按场景与维度筛选词条。
 * scenario 支持逗号分隔的多选；dimId 为九维度 kebab-case id。
 */
export function filterWikiEntries(
  entries: WikiEntryView[],
  scenario?: string,
  dimensionId?: string,
): WikiEntryView[] {
  const scenarios = scenario
    ? scenario
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : []

  return entries.filter((e) => {
    if (scenarios.length > 0) {
      const entryScenarios = (e.scenario ?? '')
        .split(',')
        .map((s) => s.trim())
      if (!scenarios.some((s) => entryScenarios.includes(s))) return false
    }
    if (dimensionId && e.dimId !== dimensionId) return false
    return true
  })
}
