import { beforeEach, describe, expect, it } from 'vitest'
import {
  COMMENT_MAX_LENGTH,
  COMMUNITY_RATE_LIMIT_MAX_KEYS,
  TOPIC_BODY_MAX_LENGTH,
  TOPIC_TITLE_MAX_LENGTH,
  communityRateLimitKey,
  consumeCommunityRateLimit,
  getCommunityRateLimitCountForTests,
  getCommunityRateLimitSizeForTests,
  parseBookmarkInput,
  parseClearVoteInput,
  parseCommentInput,
  parseEditCommentInput,
  parseFollowInput,
  parseReactionInput,
  parseTopicInput,
  parseVoteInput,
  resetCommunityRateLimitsForTests,
} from '@/lib/community-validation'

describe('社区互动输入校验', () => {
  it('评论正文 trim 后 1–1000 字符，parentId 可选并规范化为 null', () => {
    const ok = parseCommentInput({ targetType: 'wiki', targetId: 'c1', parentId: '', body: '  好评论  ' })
    expect(ok.success).toBe(true)
    if (ok.success) {
      expect(ok.data).toEqual({ targetType: 'wiki', targetId: 'c1', parentId: null, body: '好评论' })
    }
    expect(parseCommentInput({ targetType: 'wiki', targetId: 'c1', body: '   ' }).success).toBe(false)
    expect(parseCommentInput({ targetType: 'wiki', targetId: 'c1', body: '字'.repeat(COMMENT_MAX_LENGTH + 1) }).success).toBe(false)
    expect(parseCommentInput({ targetType: 'bad', targetId: 'c1', body: '内容' }).success).toBe(false)
  })

  it('编辑评论与评论 id 校验', () => {
    expect(parseEditCommentInput({ commentId: 'cm1', body: '  更新  ' })).toEqual({ success: true, data: { commentId: 'cm1', body: '更新' } })
    expect(parseEditCommentInput({ commentId: '', body: '更新' }).success).toBe(false)
    expect(parseBookmarkInput({ contentId: 'c1' }).success).toBe(true)
    expect(parseBookmarkInput({ contentId: '  ' }).success).toBe(false)
  })

  it('话题 kind/长度/维度校验，空维度规范化为 null', () => {
    const ok = parseTopicInput({ kind: 'question', title: '  标题  ', body: '  正文  ', dimensionId: 'decision-quality', relatedContentId: '' })
    expect(ok.success).toBe(true)
    if (ok.success) {
      expect(ok.data).toEqual({ kind: 'question', title: '标题', body: '正文', dimensionId: 'decision-quality', relatedContentId: null })
    }
    expect(parseTopicInput({ kind: 'other', title: '标题', body: '正文' }).success).toBe(false)
    expect(parseTopicInput({ kind: 'topic', title: '字'.repeat(TOPIC_TITLE_MAX_LENGTH + 1), body: '正文' }).success).toBe(false)
    expect(parseTopicInput({ kind: 'topic', title: '标题', body: '字'.repeat(TOPIC_BODY_MAX_LENGTH + 1) }).success).toBe(false)
    expect(parseTopicInput({ kind: 'topic', title: '标题', body: '正文', dimensionId: 'not-a-dim' }).success).toBe(false)
  })

  it('反应/关注枚举与投票 1–5 整数校验', () => {
    expect(parseReactionInput({ targetType: 'content', targetId: 'c1', kind: 'useful' }).success).toBe(true)
    expect(parseReactionInput({ targetType: 'topic', targetId: 'c1', kind: 'useful' }).success).toBe(false)
    expect(parseReactionInput({ targetType: 'content', targetId: 'c1', kind: 'like' }).success).toBe(false)
    expect(parseFollowInput({ targetType: 'assistant', targetId: 'a1' }).success).toBe(true)
    expect(parseFollowInput({ targetType: 'content', targetId: 'c1' }).success).toBe(false)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: 5 }).success).toBe(true)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: '4' }).success).toBe(true)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: 0 }).success).toBe(false)
    expect(parseVoteInput({ assistantId: 'a1', dimId: 'decision-quality', score: 3.5 }).success).toBe(false)
    expect(parseClearVoteInput({ assistantId: 'a1', dimId: 'decision-quality' }).success).toBe(true)
  })
})

describe('社区互动频率限制（固定窗口）', () => {
  beforeEach(() => {
    resetCommunityRateLimitsForTests()
  })

  it('评论 3 次/60 秒、话题 2 次/10 分钟、切换 60 次/60 秒、投票 30 次/60 秒', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < 3; i++) expect(consumeCommunityRateLimit('comment', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('comment', 'u1', now)).toBe(false)
    expect(consumeCommunityRateLimit('comment', 'u1', now + 60_000)).toBe(true)

    for (let i = 0; i < 2; i++) expect(consumeCommunityRateLimit('topic', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('topic', 'u1', now)).toBe(false)
    expect(consumeCommunityRateLimit('topic', 'u2', now)).toBe(true)

    for (let i = 0; i < 60; i++) expect(consumeCommunityRateLimit('toggle', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('toggle', 'u1', now)).toBe(false)

    for (let i = 0; i < 30; i++) expect(consumeCommunityRateLimit('vote', 'u1', now)).toBe(true)
    expect(consumeCommunityRateLimit('vote', 'u1', now)).toBe(false)
  })

  it('超过窗口后重新计数，key 为 动作:用户id', () => {
    const now = 1_700_000_000_000
    expect(communityRateLimitKey('comment', 'u1')).toBe('comment:u1')
    for (let i = 0; i < 3; i++) consumeCommunityRateLimit('comment', 'u1', now)
    expect(getCommunityRateLimitCountForTests('comment', 'u1', now)).toBe(3)
    expect(consumeCommunityRateLimit('comment', 'u1', now + 59_999)).toBe(false)
    expect(consumeCommunityRateLimit('comment', 'u1', now + 60_000)).toBe(true)
    expect(getCommunityRateLimitCountForTests('comment', 'u1', now + 60_000)).toBe(1)
  })

  it('key 数量上限 5000，超出时淘汰最旧条目', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < COMMUNITY_RATE_LIMIT_MAX_KEYS + 5; i++) {
      expect(consumeCommunityRateLimit('toggle', `user-${i}`, now)).toBe(true)
    }
    expect(getCommunityRateLimitSizeForTests(now)).toBe(COMMUNITY_RATE_LIMIT_MAX_KEYS)
    expect(getCommunityRateLimitCountForTests('toggle', 'user-0', now)).toBe(0)
    expect(getCommunityRateLimitCountForTests('toggle', `user-${COMMUNITY_RATE_LIMIT_MAX_KEYS + 4}`, now)).toBe(1)
  })
})
