import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import {
  countAssistantFollowers,
  countTopicFollowers,
  getCommunityContributionStats,
  getCommunityTopicById,
  getCommunityVoteAggregates,
  getPublishedTopic,
  getReactionSummaries,
  getTopicForAuthor,
  getUserVotes,
  isBookmarked,
  isFollowing,
  listBookmarksByUser,
  listCommentThread,
  listCommunityCommentsByStatus,
  listCommunityTopicsByStatus,
  listFollowsByUser,
  listLatestPublishedTopics,
  listPublishedTopics,
  listUserReactions,
} from '@/lib/community-queries'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
    { id: 'u3', email: 'cara@example.com', username: 'cara_01', nickname: '卡拉', passwordHash: 'h', avatarSeed: 'u3', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'a2', type: 'assistant_profile', slug: 'draft-helper', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
    { id: 'r1', type: 'review_article', slug: 'article', title: '公开文章', status: 'published', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.assistantProfiles).values([{ contentId: 'a1' }]).run()
}

describe('社区查询层与公开过滤', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    seed(db)
  })

  it('评论线程仅返回公开评论和本人待审评论，回复时间升序，隐藏/删除/他人待审不返回', async () => {
    db.insert(schema.communityComments).values([
      { id: 'top-pub-old', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '较早公开评论', status: 'published', createdAt: 100, updatedAt: 100 },
      { id: 'top-pub-new', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: null, body: '最新公开评论', status: 'published', createdAt: 300, updatedAt: 300 },
      { id: 'reply-1', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: 'top-pub-old', body: '回复一', status: 'published', createdAt: 110, updatedAt: 110 },
      { id: 'reply-2', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: 'top-pub-old', body: '回复二', status: 'published', createdAt: 120, updatedAt: 120 },
      { id: 'top-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '被隐藏评论', status: 'hidden', createdAt: 400, updatedAt: 400 },
      { id: 'top-deleted', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '被删除评论', status: 'deleted', createdAt: 500, updatedAt: 500 },
      { id: 'own-pending', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: null, body: '本人待审评论', status: 'in-review', createdAt: 600, updatedAt: 600 },
      { id: 'other-pending', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: null, body: '他人待审评论', status: 'in-review', createdAt: 700, updatedAt: 700 },
    ]).run()

    const viewerThread = await listCommentThread(db, 'wiki', 'c1', 'u1')
    expect(viewerThread.map((comment) => comment.id)).toEqual(['own-pending', 'top-pub-new', 'top-pub-old'])
    expect(viewerThread[0].pending).toBe(true)
    expect(viewerThread[0].status).toBe('in-review')
    const old = viewerThread.find((comment) => comment.id === 'top-pub-old')!
    expect(old.replies.map((reply) => reply.id)).toEqual(['reply-1', 'reply-2'])
    expect(old.author).toEqual({ id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' })
    const html = JSON.stringify(viewerThread)
    expect(html).not.toContain('被隐藏评论')
    expect(html).not.toContain('他人待审评论')
    expect(html).not.toContain('被删除评论')

    const guestThread = await listCommentThread(db, 'wiki', 'c1', null)
    expect(guestThread.map((comment) => comment.id)).toEqual(['top-pub-new', 'top-pub-old'])
    expect(await listCommentThread(db, 'wiki', 'c2', 'u1')).toEqual([])
  })

  it('反应聚合只统计公开目标，隐藏评论/草稿内容不计入；用户已选反应可查询', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏评论', status: 'hidden', createdAt: 1, updatedAt: 1 },
      { id: 'cm-draft', targetType: 'wiki', targetId: 'c2', userId: 'u1', body: '草稿下评论', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityReactions).values([
      { id: 'r1', userId: 'u1', targetType: 'content', targetId: 'c1', kind: 'useful', createdAt: 1 },
      { id: 'r2', userId: 'u2', targetType: 'content', targetId: 'c1', kind: 'useful', createdAt: 1 },
      { id: 'r3', userId: 'u3', targetType: 'content', targetId: 'c1', kind: 'agree', createdAt: 1 },
      { id: 'r4', userId: 'u1', targetType: 'content', targetId: 'c2', kind: 'useful', createdAt: 1 },
      { id: 'r5', userId: 'u1', targetType: 'comment', targetId: 'cm-pub', kind: 'question', createdAt: 1 },
      { id: 'r6', userId: 'u2', targetType: 'comment', targetId: 'cm-hidden', kind: 'useful', createdAt: 1 },
      { id: 'r7', userId: 'u2', targetType: 'comment', targetId: 'cm-draft', kind: 'useful', createdAt: 1 },
    ]).run()

    const contentSummaries = await getReactionSummaries(db, 'content', ['c1', 'c2'])
    expect(contentSummaries.get('c1')).toEqual({ useful: 2, agree: 1, question: 0 })
    expect(contentSummaries.has('c2')).toBe(false)

    const commentSummaries = await getReactionSummaries(db, 'comment', ['cm-pub', 'cm-hidden', 'cm-draft'])
    expect(commentSummaries.get('cm-pub')).toEqual({ useful: 0, agree: 0, question: 1 })
    expect(commentSummaries.has('cm-hidden')).toBe(false)
    expect(commentSummaries.has('cm-draft')).toBe(false)

    const selected = await listUserReactions(db, 'u1', 'content', ['c1', 'c2'])
    expect(selected.get('c1')).toEqual(['useful'])
  })

  it('收藏与关注查询过滤已下架/未发布目标；关注计数只含公开目标', async () => {
    db.insert(schema.communityTopics).values([
      { id: 'tp-pub', userId: 'u1', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 100, updatedAt: 100 },
      { id: 'tp-hidden', userId: 'u1', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 100, updatedAt: 100 },
    ]).run()
    db.insert(schema.communityBookmarks).values([
      { id: 'b1', userId: 'u1', contentId: 'c1', createdAt: 100 },
      { id: 'b2', userId: 'u1', contentId: 'c2', createdAt: 200 },
    ]).run()
    db.insert(schema.communityFollows).values([
      { id: 'f1', userId: 'u1', targetType: 'assistant', targetId: 'a1', createdAt: 100 },
      { id: 'f2', userId: 'u1', targetType: 'assistant', targetId: 'a2', createdAt: 200 },
      { id: 'f3', userId: 'u1', targetType: 'topic', targetId: 'tp-pub', createdAt: 300 },
      { id: 'f4', userId: 'u2', targetType: 'assistant', targetId: 'a1', createdAt: 400 },
      { id: 'f5', userId: 'u1', targetType: 'topic', targetId: 'tp-hidden', createdAt: 500 },
    ]).run()

    expect(await isBookmarked(db, 'u1', 'c1')).toBe(true)
    expect(await isBookmarked(db, 'u1', 'c2')).toBe(false)
    expect((await listBookmarksByUser(db, 'u1')).map((item) => item.contentId)).toEqual(['c1'])

    expect(await isFollowing(db, 'u1', 'assistant', 'a1')).toBe(true)
    expect(await isFollowing(db, 'u1', 'assistant', 'a2')).toBe(false)
    expect(await isFollowing(db, 'u1', 'topic', 'tp-hidden')).toBe(false)
    const follows = await listFollowsByUser(db, 'u1')
    expect(follows.map((item) => `${item.targetType}:${item.targetId}`)).toEqual(['topic:tp-pub', 'assistant:a1'])
    expect(follows[0].href).toBe('/community/tp-pub')
    expect(follows[1].href).toBe('/assistants/helper')
    expect(await countAssistantFollowers(db, 'a1')).toBe(2)
    expect(await countAssistantFollowers(db, 'a2')).toBe(0)
    expect(await countTopicFollowers(db, 'tp-pub')).toBe(1)
    expect(await countTopicFollowers(db, 'tp-hidden')).toBe(0)
  })

  it('话题列表/详情/最新/作者待审查询只暴露允许状态并支持维度与类型筛选', async () => {
    db.insert(schema.communityTopics).values([
      { id: 'tp1', userId: 'u1', kind: 'topic', title: '决策讨论', body: '正文一', dimensionId: 'decision-quality', relatedContentId: 'c1', status: 'published', createdAt: 100, updatedAt: 100 },
      { id: 'tp2', userId: 'u2', kind: 'question', title: '价格提问', body: '正文二', dimensionId: 'price-and-discount-calculation', relatedContentId: 'c2', status: 'published', createdAt: 300, updatedAt: 300 },
      { id: 'tp3', userId: 'u1', kind: 'topic', title: '我的待审', body: '正文三', status: 'in-review', createdAt: 400, updatedAt: 400 },
      { id: 'tp4', userId: 'u1', kind: 'topic', title: '被隐藏', body: '正文四', status: 'hidden', createdAt: 500, updatedAt: 500 },
      { id: 'tp5', userId: 'u1', kind: 'topic', title: '已删除', body: '正文五', status: 'deleted', createdAt: 600, updatedAt: 600 },
    ]).run()

    expect((await listPublishedTopics(db)).map((topic) => topic.id)).toEqual(['tp2', 'tp1'])
    expect((await listPublishedTopics(db, { dimensionId: 'decision-quality' })).map((topic) => topic.id)).toEqual(['tp1'])
    expect((await listPublishedTopics(db, { kind: 'question' })).map((topic) => topic.id)).toEqual(['tp2'])
    expect((await listLatestPublishedTopics(db, 1)).map((topic) => topic.id)).toEqual(['tp2'])

    const detail = await getPublishedTopic(db, 'tp1')
    expect(detail?.author.nickname).toBe('爱丽丝')
    expect(detail?.relatedContent).toMatchObject({ id: 'c1', href: '/wiki/entry', title: '公开词条' })
    // 关联草稿内容不返回标题或链接
    expect((await getPublishedTopic(db, 'tp2'))?.relatedContent).toBeNull()
    expect(await getPublishedTopic(db, 'tp3')).toBeNull()
    expect(await getPublishedTopic(db, 'tp4')).toBeNull()

    expect((await getTopicForAuthor(db, 'tp3', 'u1'))?.status).toBe('in-review')
    expect(await getTopicForAuthor(db, 'tp3', 'u2')).toBeNull()
    expect(await getTopicForAuthor(db, 'tp4', 'u1')).toBeNull()
    expect(await getTopicForAuthor(db, 'tp5', 'u1')).toBeNull()
  })

  it('众测聚合按维度计算票数、一位小数均值与分布，修改/撤销后重算且不触碰官方表', async () => {
    db.insert(schema.assistantScores).values([
      { id: 's1', assistantId: 'a1', dimId: 'decision-quality', score: 91, evidence: '官方证据' },
    ]).run()
    db.insert(schema.communityVotes).values([
      { id: 'v1', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 4, createdAt: 1, updatedAt: 1 },
      { id: 'v2', userId: 'u2', assistantId: 'a1', dimId: 'decision-quality', score: 5, createdAt: 1, updatedAt: 1 },
      { id: 'v3', userId: 'u3', assistantId: 'a1', dimId: 'decision-quality', score: 3, createdAt: 1, updatedAt: 1 },
      { id: 'v4', userId: 'u1', assistantId: 'a1', dimId: 'task-completion', score: 4, createdAt: 1, updatedAt: 1 },
    ]).run()

    let aggregates = await getCommunityVoteAggregates(db, 'a1')
    // distribution 按 1~5 分落到下标 score-1，当前票为 4/5/3
    expect(aggregates['decision-quality']).toEqual({
      dimId: 'decision-quality',
      count: 3,
      mean: 4,
      distribution: [0, 0, 1, 1, 1],
    })
    expect(aggregates['task-completion']).toMatchObject({ count: 1, mean: 4, distribution: [0, 0, 0, 1, 0] })
    expect(aggregates['safety-and-compliance']).toMatchObject({ count: 0, mean: null, distribution: [0, 0, 0, 0, 0] })
    expect(await getUserVotes(db, 'u1', 'a1')).toEqual({ 'decision-quality': 4, 'task-completion': 4 })

    db.update(schema.communityVotes).set({ score: 5, updatedAt: 2 }).where((await import('drizzle-orm')).eq(schema.communityVotes.id, 'v1')).run()
    aggregates = await getCommunityVoteAggregates(db, 'a1')
    expect(aggregates['decision-quality']).toMatchObject({ count: 3, mean: 4.3, distribution: [0, 0, 1, 0, 2] })

    db.delete(schema.communityVotes).where((await import('drizzle-orm')).eq(schema.communityVotes.id, 'v4')).run()
    aggregates = await getCommunityVoteAggregates(db, 'a1')
    expect(aggregates['task-completion']).toMatchObject({ count: 0, mean: null })

    // 草稿助手不暴露投票聚合
    expect((await getCommunityVoteAggregates(db, 'a2'))['decision-quality']).toMatchObject({ count: 0, mean: null })
    expect(db.select().from(schema.assistantScores).all()[0].score).toBe(91)
  })

  it('贡献数只统计 published 评论（含回复）与话题，排除待审/隐藏/删除', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm2', targetType: 'wiki', targetId: 'c1', userId: 'u1', parentId: 'cm1', body: '公开回复', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm3', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: 1, updatedAt: 1 },
      { id: 'cm4', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏评论', status: 'hidden', createdAt: 1, updatedAt: 1 },
      { id: 'cm5', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '删除评论', status: 'deleted', createdAt: 1, updatedAt: 1 },
      { id: 'cm6', targetType: 'wiki', targetId: 'c2', userId: 'u1', body: '草稿下公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityTopics).values([
      { id: 'tp1', userId: 'u1', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'tp2', userId: 'u1', kind: 'topic', title: '待审话题', body: '正文', status: 'in-review', createdAt: 1, updatedAt: 1 },
    ]).run()

    expect(await getCommunityContributionStats(db, 'u1')).toEqual({ commentCount: 2, topicCount: 1, total: 3 })
    expect(await getCommunityContributionStats(db, 'u2')).toEqual({ commentCount: 0, topicCount: 0, total: 0 })
  })

  it('管理员队列按状态返回评论与话题，并支持单条读取', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: 100, updatedAt: 100 },
      { id: 'cm2', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '公开评论', status: 'published', createdAt: 200, updatedAt: 200 },
      { id: 'cm3', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏评论', status: 'hidden', createdAt: 300, updatedAt: 300 },
    ]).run()
    db.insert(schema.communityTopics).values([
      { id: 'tp1', userId: 'u1', kind: 'topic', title: '待审话题', body: '正文', status: 'in-review', createdAt: 100, updatedAt: 100 },
      { id: 'tp2', userId: 'u2', kind: 'question', title: '公开提问', body: '正文', status: 'published', createdAt: 200, updatedAt: 200 },
      { id: 'tp3', userId: 'u1', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 300, updatedAt: 300 },
    ]).run()

    expect((await listCommunityCommentsByStatus(db, 'in-review', 50)).map((item) => item.id)).toEqual(['cm1'])
    const publishedComments = await listCommunityCommentsByStatus(db, 'published', 50)
    expect(publishedComments[0]).toMatchObject({ id: 'cm2', targetTitle: '公开词条', status: 'published' })
    expect(publishedComments[0].author.nickname).toBe('鲍勃')
    expect((await listCommunityCommentsByStatus(db, 'hidden', 50)).map((item) => item.id)).toEqual(['cm3'])
    expect((await listCommunityTopicsByStatus(db, 'published', 50)).map((item) => item.id)).toEqual(['tp2'])
    expect((await listCommunityTopicsByStatus(db, 'hidden', 50)).map((item) => item.id)).toEqual(['tp3'])
    expect((await getCommunityTopicById(db, 'tp1'))?.status).toBe('in-review')
    expect(await getCommunityTopicById(db, 'missing')).toBeNull()
  })
})
