import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'
import type { CommunityCommentView, CommunityReactionSummary } from '@/lib/community-queries'

const mocks = vi.hoisted(() => ({
  user: null as CommunityUserView | null,
  comments: [] as CommunityCommentView[],
  reactionSummary: new Map<string, CommunityReactionSummary>(),
  viewerReactions: new Map<string, ('useful' | 'agree' | 'question')[]>(),
  bookmarked: false,
  following: false,
  followers: 0,
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: () => [{ status: 'idle' as const }, () => {}, false] as const,
  }
})
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SITE_URL: 'https://totalk.ai' }) }))
vi.mock('@/lib/community-queries', () => ({
  getReactionSummaries: async () => mocks.reactionSummary,
  listUserReactions: async () => mocks.viewerReactions,
  listCommentThread: async () => mocks.comments,
  isBookmarked: async () => mocks.bookmarked,
  isFollowing: async () => mocks.following,
  countAssistantFollowers: async () => mocks.followers,
}))
vi.mock('@/app/(community)/interaction-actions', () => ({
  createCommentAction: vi.fn(),
  editCommentAction: vi.fn(),
  deleteCommentAction: vi.fn(),
  toggleReactionAction: vi.fn(),
  toggleBookmarkAction: vi.fn(),
  toggleFollowAction: vi.fn(),
}))

import { CommentItem } from '@/components/community/comment-item'
import { InteractionSection } from '@/components/community/interaction-section'
import { ShareCard } from '@/components/community/share-card'

const ALICE: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

function comment(overrides: Partial<CommunityCommentView> = {}): CommunityCommentView {
  return {
    id: 'cm1',
    targetType: 'wiki',
    targetId: 'c1',
    parentId: null,
    body: '公开评论内容',
    status: 'published',
    pending: false,
    editedAt: null,
    createdAt: Date.UTC(2026, 11, 27, 1, 30),
    updatedAt: Date.UTC(2026, 11, 27, 1, 30),
    author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
    reactions: { useful: 2, agree: 1, question: 0 },
    viewerReactions: ['useful'],
    replies: [],
    ...overrides,
  }
}

describe('社区互动组件', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.comments = []
    mocks.reactionSummary = new Map([['c1', { useful: 2, agree: 1, question: 0 }]])
    mocks.viewerReactions = new Map()
    mocks.bookmarked = false
    mocks.following = false
    mocks.followers = 0
  })

  it('分享卡片展示标题、摘要与规范 URL，复制链接按钮可达且不含二维码', () => {
    const html = renderToStaticMarkup(
      <ShareCard title="决策质量怎么评" summary="从追问到结论的可执行性" url="https://totalk.ai/wiki/decision-quality" />,
    )
    expect(html).toContain('分享这篇内容')
    expect(html).toContain('决策质量怎么评')
    expect(html).toContain('从追问到结论的可执行性')
    expect(html).toContain('https://totalk.ai/wiki/decision-quality')
    expect(html).toContain('复制链接')
    expect(html).toContain('min-h-11')
    expect(html).not.toContain('二维码')
  })

  it('未登录访客在互动区看到只读评论、反应计数与登录引导，不渲染发表表单', async () => {
    mocks.comments = [
      comment({
        replies: [comment({ id: 'reply-1', parentId: 'cm1', body: '楼中回复内容', reactions: { useful: 0, agree: 0, question: 0 }, viewerReactions: [] })],
      }),
    ]
    const html = renderToStaticMarkup(await InteractionSection({
      targetType: 'wiki',
      targetId: 'c1',
      slug: 'entry',
      title: '公开词条',
      summary: '词条摘要',
      user: null,
    }))
    expect(html).toContain('公开评论内容')
    expect(html).toContain('楼中回复内容')
    expect(html).toContain('有用')
    expect(html).toContain('登录后参与互动')
    expect(html).toContain('登录后发表评论')
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('<textarea')
  })

  it('登录用户在助手页看到已关注状态、收藏按钮、评论表单与本人待审评论操作', async () => {
    mocks.user = ALICE
    mocks.following = true
    mocks.followers = 2
    mocks.bookmarked = true
    mocks.comments = [
      comment({ status: 'in-review', pending: true, body: '我的待审评论' }),
    ]
    const html = renderToStaticMarkup(await InteractionSection({
      targetType: 'assistant_profile',
      targetId: 'a1',
      slug: 'helper',
      title: '公开助手',
      summary: '助手摘要',
      user: ALICE,
    }))
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('已关注 2')
    expect(html).toContain('已收藏')
    expect(html).toContain('<textarea')
    expect(html).toContain('id="comment-body-a1"')
    expect(html).toContain('我的待审评论')
    expect(html).toContain('待审核')
    expect(html).toContain('编辑')
    expect(html).toContain('删除')
    expect(html).toContain('min-h-11')
  })

  it('CommentItem 对他人评论不渲染编辑删除按钮', () => {
    const html = renderToStaticMarkup(
      <CommentItem
        comment={comment({ author: { id: 'u2', username: 'bob_01', nickname: '鲍勃', avatarSeed: 'u2' } })}
        targetType="wiki"
        targetId="c1"
        currentUser={ALICE}
      />,
    )
    expect(html).toContain('鲍勃')
    expect(html).not.toContain('>编辑<')
    expect(html).not.toContain('>删除<')
  })
})
