import { describe, expect, it } from 'vitest'
import { formatCommunityDateTime } from '@/lib/community-format'

describe('社区时间格式化', () => {
  it('按 Asia/Shanghai 输出 YYYY-MM-DD HH:mm，避免跨时区偏移', () => {
    expect(formatCommunityDateTime(Date.UTC(2026, 11, 26, 17, 30))).toBe('2026-12-27 01:30')
    expect(formatCommunityDateTime(Date.UTC(2026, 11, 27, 16, 5))).toBe('2026-12-28 00:05')
  })
})
