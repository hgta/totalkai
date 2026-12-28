import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { TopicForm } from '@/components/community/topic-form'
import { getCurrentUser } from '@/lib/community-auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '发起话题',
  description: '在社区发起话题或提问，提交后经审核通过公开。',
}

export default async function NewCommunityTopicPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/community"
        className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
      >
        ← 返回社区
      </Link>
      <header>
        <h1 className="text-display font-semibold text-ink-primary">发起话题</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          可发布讨论话题或提问帖，并关联评测维度或已发布内容；提交后需经审核才会公开。
        </p>
      </header>
      <TopicForm />
    </div>
  )
}
