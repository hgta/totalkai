import { EmptyState } from '@/components/empty-state'
import { getDb } from '@/lib/db/client'
import { listPendingContent } from '@/lib/queries'
import type { ContentType, PublishStatus } from '@/lib/db/schema'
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

export default async function AdminHomePage() {
  let items: Awaited<ReturnType<typeof listPendingContent>> = []
  try {
    items = await listPendingContent(getDb())
  } catch {
    // 数据库不可用降级为空
  }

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
    </div>
  )
}
