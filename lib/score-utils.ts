import type { AssistantScoreView } from './queries'

/** 计算助手综合分：对 0–100 范围内的有效分数取平均并四舍五入。 */
export function computeAverageScore(scores: AssistantScoreView[]): number | undefined {
  const valid = scores
    .map((s) => s.score)
    .filter((v): v is number => v != null && v >= 0 && v <= 100)
  if (valid.length === 0) return undefined
  const sum = valid.reduce((acc, v) => acc + v, 0)
  return Math.round(sum / valid.length)
}
