import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Metadata } from 'next'
import type { CommunityUserView } from '@/lib/community-auth'

const mock = vi.hoisted(() => ({ user: null as CommunityUserView | null }))
const notFound = vi.hoisted(() => vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }))

vi.mock('@/lib/community-auth', () => ({
  findActiveUserByUsername: async () => mock.user,
}))
vi.mock('next/navigation', () => ({ notFound }))

import MemberProfilePage, { generateMetadata } from '@/app/members/[username]/page'

const USER: CommunityUserView = {
  id: 'u1',
  username: 'alice_01',
  nickname: '爱丽丝',
  avatarSeed: 'u1',
  bio: '关注评测方法与幻觉控制',
  createdAt: Date.UTC(2026, 11, 27),
}

describe('/members/[username] 个人主页', () => {
  beforeEach(() => {
    mock.user = USER
    notFound.mockClear()
  })

  it('展示昵称、@username、简介、确定性头像与新成员徽章，不含隐私字段', async () => {
    const html = renderToStaticMarkup(await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }))
    expect(html).toContain('爱丽丝')
    expect(html).toContain('@alice_01')
    expect(html).toContain('关注评测方法与幻觉控制')
    expect(html).toContain('新成员')
    expect(html).toContain('Lv.1')
    expect(html).toContain('role="img"')
    expect(html).toContain('2026-12-27')
    expect(html).not.toContain('alice@example.com')
    expect(html).not.toContain('password_hash')
    expect(html).not.toContain('token_hash')
    expect(html).not.toContain('scrypt$')
  })

  it('generateMetadata 使用昵称，未知用户返回不存在标题', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ username: 'alice_01' }) }) as Metadata
    expect(meta.title).toContain('爱丽丝')
    mock.user = null
    const missing = await generateMetadata({ params: Promise.resolve({ username: 'nobody' }) }) as Metadata
    expect(missing.title).toBe('成员不存在')
  })

  it('未知或禁用用户返回 notFound()', async () => {
    mock.user = null
    await expect(MemberProfilePage({ params: Promise.resolve({ username: 'nobody' }) })).rejects.toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalledTimes(1)
  })
})
