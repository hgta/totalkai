export interface CommunityModerationInput {
  kind: 'comment' | 'topic'
  body: string
  title?: string
}

export type CommunityModerationResult = { ok: true } | { ok: false; reason: string }

/**
 * 敏感内容同步检查钩子。
 * 当前策略为先审后显，人工审核队列兜底；本函数默认放行，后续可在此接入词表或外部检测，
 * 调用方必须在写入数据库前同步检查返回结果。
 */
export function checkCommunityContent(_input: CommunityModerationInput): CommunityModerationResult {
  return { ok: true }
}
