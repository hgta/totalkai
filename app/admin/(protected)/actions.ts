'use server'

import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { getDb } from '@/lib/db/client'
import { applyTransition, canTransition } from '@/lib/content-status'
import { contentItems, type PublishStatus } from '@/lib/db/schema'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getEnv } from '@/lib/env'
import { getContentById } from '@/lib/queries'

function revalidateContent() {
  revalidatePath('/admin')
  revalidatePath('/wiki')
  revalidatePath('/assistants')
  revalidatePath('/reviews')
  revalidatePath('/sitemap.xml')
}

/**
 * Server Action 鉴权：Server Action 是独立公开 POST 端点，不受页面 Layout 守卫保护。
 * 每个写操作必须重新校验会话，否则未登录者可绕过页面直接发布内容。
 */
async function assertAdmin(): Promise<boolean> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  const { SESSION_SECRET } = getEnv()
  return verifyAdminAction(token, SESSION_SECRET)
}

/** 统一状态流转：鉴权 → 合法性校验 → 写库 → 刷新，异常不抛出（避免未处理 rejection）。 */
async function doTransition(id: string, to: PublishStatus): Promise<void> {
  if (!(await assertAdmin())) return
  if (!id) return

  const db = getDb()
  const item = await getContentById(db, id)
  if (!item || !canTransition(item.status, to)) return

  const now = Date.now()
  const next = applyTransition(item, to, now)
  const setValues: Partial<typeof contentItems.$inferInsert> = {
    status: next.status,
    updatedAt: next.updatedAt,
  }
  if (to === 'published') setValues.publishedAt = now

  db.update(contentItems).set(setValues).where(eq(contentItems.id, id)).run()
  revalidateContent()
}

/** 提交审核：draft → in-review。 */
export async function submitForReview(formData: FormData): Promise<void> {
  await doTransition(String(formData.get('id') ?? ''), 'in-review')
}

/** 发布：in-review → published。 */
export async function publishContent(formData: FormData): Promise<void> {
  await doTransition(String(formData.get('id') ?? ''), 'published')
}

/** 退回草稿：in-review → draft。 */
export async function rejectToDraft(formData: FormData): Promise<void> {
  await doTransition(String(formData.get('id') ?? ''), 'draft')
}
