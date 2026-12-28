import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { getDb } from '@/lib/db/client'
import { formatCommunityDateTime } from '@/lib/community-format'
import {
  listCommunityCommentsByStatus,
  listCommunityTopicsByStatus,
  type CommunityModerationCommentView,
  type CommunityModerationTopicView,
} from '@/lib/community-queries'
import { listPendingContent } from '@/lib/queries'
import type { ContentType, PublishStatus } from '@/lib/db/schema'
import type { CommunityModerationAction } from '@/lib/community-status'
import { moderateCommentAction, moderateTopicAction } from './community-actions'
import { publishContent, rejectToDraft, submitForReview } from './actions'

export const dynamic = 'force-dynamic'

const TYPE_LABEL: Record<ContentType, string> = {
  wiki: '知识库词条',
  assistant_profile: '助手档案',
  review_article: '评测文章',
}

const STATUS_LABEL: Record<PublishStatus, string> = {
  draft: '草稿',
  'in-review': '待审',
  published: '已发布',
}

const MODERATION_STATUSES = ['in-review', 'published', 'hidden'] as const
type ModerationStatus = (typeof MODERATION_STATUSES)[number]

const COMMUNITY_STATUS_LABEL: Record<ModerationStatus, string> = {
  'in-review': '待审',
  published: '已公开',
  hidden: '已隐藏',
}

const COMMENT_TARGET_PREFIX: Record<ContentType, string> = {
  wiki: '/wiki',
  assistant_profile: '/assistants',
  review_article: '/reviews',
}

const ACTION_BUTTON_CLASS =
  'inline-flex min-h-11 items-center rounded-card px-3 text-body-sm font-medium focus-ring'
const PRIMARY_ACTION_CLASS = `${ACTION_BUTTON_CLASS} bg-brand-indigo text-ink-inverse hover:bg-brand-ink`
const SECONDARY_ACTION_CLASS =
  `${ACTION_BUTTON_CLASS} border border-surface-border bg-surface-card text-ink-primary hover:bg-surface-subtle`

function moderationForms(
  status: ModerationStatus,
  id: string,
  action: (formData: FormData) => Promise<void>,
) {
  let options: Array<{ label: string; value: CommunityModerationAction; primary: boolean }> = []
  if (status === 'in-review') {
    options = [
      { label: '通过', value: 'approve', primary: true },
      { label: '隐藏', value: 'hide', primary: false },
    ]
  } else if (status === 'published') {
    options = [{ label: '隐藏', value: 'hide', primary: false }]
  } else {
    options = [{ label: '恢复', value: 'restore', primary: true }]
  }
  return options.map((option) => (
    <form key={option.value} action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={option.value} />
      <button type="submit" className={option.primary ? PRIMARY_ACTION_CLASS : SECONDARY_ACTION_CLASS}>
        {option.label}
      </button>
    </form>
  ))
}

async function loadByStatus<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load()
  } catch {
    // 数据库不可用降级为空
    return []
  }
}

function commentSection(
  status: ModerationStatus,
  items: CommunityModerationCommentView[],
) {
  return (
    <section key={status} className="mt-8">
      <h2 className="text-base font-semibold text-ink-primary">
        {`社区评论 · ${COMMUNITY_STATUS_LABEL[status]}`}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-body-sm text-ink-muted">
          {`暂无${COMMUNITY_STATUS_LABEL[status]}评论`}
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-card border border-surface-border bg-surface-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-medium text-ink-secondary">{item.author.nickname}</span>
                    <span>{formatCommunityDateTime(item.createdAt)}</span>
                    <Link
                      href={`${COMMENT_TARGET_PREFIX[item.targetType]}/${item.targetId}`}
                      className="text-brand-indigo hover:underline focus-ring"
                    >
                      {item.targetTitle ?? item.targetId}
                    </Link>
                  </div>
                  <p className="mt-2 text-body-sm text-ink-primary">{item.body}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {moderationForms(status, item.id, moderateCommentAction)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function topicSection(
  status: ModerationStatus,
  items: CommunityModerationTopicView[],
) {
  return (
    <section key={status} className="mt-8">
      <h2 className="text-base font-semibold text-ink-primary">
        {`社区话题 · ${COMMUNITY_STATUS_LABEL[status]}`}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-body-sm text-ink-muted">
          {`暂无${COMMUNITY_STATUS_LABEL[status]}话题`}
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-card border border-surface-border bg-surface-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-medium text-ink-secondary">{item.author.nickname}</span>
                    <span>{formatCommunityDateTime(item.createdAt)}</span>
                    <Link
                      href={`/community/${item.id}`}
                      className="text-brand-indigo hover:underline focus-ring"
                    >
                      {item.title}
                    </Link>
                  </div>
                  <p className="mt-2 text-body-sm text-ink-primary">{item.body}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {moderationForms(status, item.id, moderateTopicAction)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default async function AdminHomePage() {
  let items: Awaited<ReturnType<typeof listPendingContent>> = []
  try {
    items = await listPendingContent(getDb())
  } catch {
    // 数据库不可用降级为空
  }

  const [pendingComments, publishedComments, hiddenComments] = await Promise.all([
    loadByStatus(() => listCommunityCommentsByStatus(getDb(), 'in-review', 50)),
    loadByStatus(() => listCommunityCommentsByStatus(getDb(), 'published', 50)),
    loadByStatus(() => listCommunityCommentsByStatus(getDb(), 'hidden', 50)),
  ])
  const [pendingTopics, publishedTopics, hiddenTopics] = await Promise.all([
    loadByStatus(() => listCommunityTopicsByStatus(getDb(), 'in-review', 50)),
    loadByStatus(() => listCommunityTopicsByStatus(getDb(), 'published', 50)),
    loadByStatus(() => listCommunityTopicsByStatus(getDb(), 'hidden', 50)),
  ])

  return (
    <div className="py-8">
      <h1 className="text-xl font-semibold">内容审核</h1>
      <p className="mt-2 text-sm text-slate-600">
        内容需经审核通过后才对前台可见。草稿与待审内容会出现在这里。
      </p>

      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState
            title="暂无待审内容"
            description="所有草稿均已处理，或尚未生成种子内容。"
          />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        {TYPE_LABEL[item.type]}
                      </span>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                        {STATUS_LABEL[item.status]}
                      </span>
                      {item.demo ? (
                        <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-800">
                          演示数据
                        </span>
                      ) : null}
                      {item.aiGenerated ? (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          AI 生成 · 待复核
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      slug: <code>{item.slug}</code>
                      {item.dataDate ? ` · 数据日期: ${item.dataDate}` : ''}
                    </p>
                    {item.summary ? (
                      <p className="mt-2 text-sm text-slate-600">{item.summary}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.status === 'draft' ? (
                      <form action={submitForReview}>
                        <input type="hidden" name="id" value={item.id} />
                        <button
                          type="submit"
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          提交审核
                        </button>
                      </form>
                    ) : null}
                    {item.status === 'in-review' ? (
                      <>
                        <form action={publishContent}>
                          <input type="hidden" name="id" value={item.id} />
                          <button
                            type="submit"
                            className="rounded-md bg-slate-800 px-3 py-1.5 text-xs text-white hover:bg-slate-700"
                          >
                            发布
                          </button>
                        </form>
                        <form action={rejectToDraft}>
                          <input type="hidden" name="id" value={item.id} />
                          <button
                            type="submit"
                            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            退回草稿
                          </button>
                        </form>
                      </>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-10 border-t border-surface-border pt-6">
        {commentSection('in-review', pendingComments)}
        {commentSection('published', publishedComments)}
        {commentSection('hidden', hiddenComments)}
        {topicSection('in-review', pendingTopics)}
        {topicSection('published', publishedTopics)}
        {topicSection('hidden', hiddenTopics)}
      </div>
    </div>
  )
}
