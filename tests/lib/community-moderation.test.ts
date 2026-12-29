import { describe, expect, it } from 'vitest'
import { checkCommunityContent } from '@/lib/community-moderation'

describe('社区敏感内容同步钩子', () => {
  it('默认放行评论与话题输入', () => {
    expect(checkCommunityContent({ kind: 'comment', body: '正常评论' })).toEqual({ ok: true })
    expect(checkCommunityContent({ kind: 'topic', title: '正常标题', body: '正常正文' })).toEqual({ ok: true })
  })
})
