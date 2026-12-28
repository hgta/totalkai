import { describe, expect, it } from 'vitest'
import {
  canAuthorDeleteCommunityContent,
  canModerate,
  isPublicCommunityStatus,
  nextModerationStatus,
} from '@/lib/community-status'

describe('社区内容状态机', () => {
  it('仅 published 视为公开状态', () => {
    expect(isPublicCommunityStatus('published')).toBe(true)
    for (const status of ['in-review', 'hidden', 'deleted'] as const) {
      expect(isPublicCommunityStatus(status)).toBe(false)
    }
  })

  it('管理员仅允许 in-review→published/hidden、published→hidden、hidden→published', () => {
    expect(canModerate('in-review', 'published')).toBe(true)
    expect(canModerate('in-review', 'hidden')).toBe(true)
    expect(canModerate('published', 'hidden')).toBe(true)
    expect(canModerate('hidden', 'published')).toBe(true)
    expect(canModerate('published', 'in-review')).toBe(false)
    expect(canModerate('hidden', 'in-review')).toBe(false)
    expect(canModerate('deleted', 'published')).toBe(false)
    expect(canModerate('deleted', 'hidden')).toBe(false)
  })

  it('nextModerationStatus 映射 approve/hide/restore 并拒绝非法流转', () => {
    expect(nextModerationStatus('in-review', 'approve')).toBe('published')
    expect(nextModerationStatus('in-review', 'hide')).toBe('hidden')
    expect(nextModerationStatus('published', 'hide')).toBe('hidden')
    expect(nextModerationStatus('hidden', 'restore')).toBe('published')
    expect(nextModerationStatus('published', 'approve')).toBeNull()
    expect(nextModerationStatus('in-review', 'restore')).toBeNull()
    expect(nextModerationStatus('hidden', 'hide')).toBeNull()
    expect(nextModerationStatus('deleted', 'restore')).toBeNull()
  })

  it('本人仅可删除或编辑 in-review/published，hidden/deleted 不可绕过', () => {
    expect(canAuthorDeleteCommunityContent('in-review')).toBe(true)
    expect(canAuthorDeleteCommunityContent('published')).toBe(true)
    expect(canAuthorDeleteCommunityContent('hidden')).toBe(false)
    expect(canAuthorDeleteCommunityContent('deleted')).toBe(false)
  })
})
