'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { getDb } from '@/lib/db/client'
import { applyTransition } from '@/lib/content-status'
import { contentItems } from '@/lib/db/schema'
import { getContentById } from '@/lib/queries'

function revalidateContent() {
  revalidatePath('/admin')
  revalidatePath('/wiki')
  revalidatePath('/assistants')
  revalidatePath('/reviews')
  revalidatePath('/sitemap.xml')
}

/** 提交审核：draft → in-review。 */
export async function submitForReview(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '')
  if (!id) return

  const db = getDb()
  const item = await getContentById(db, id)
  if (!item) return

  const next = applyTransition(item, 'in-review', Date.now())
  db.update(contentItems)
    .set({ status: next.status, updatedAt: next.updatedAt })
    .where(eq(contentItems.id, id))
    .run()

  revalidateContent()
}

/** 发布：in-review → published，并写入 publishedAt。 */
export async function publishContent(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '')
  if (!id) return

  const db = getDb()
  const item = await getContentById(db, id)
  if (!item) return

  const now = Date.now()
  const next = applyTransition(item, 'published', now)
  db.update(contentItems)
    .set({ status: next.status, updatedAt: next.updatedAt, publishedAt: now })
    .where(eq(contentItems.id, id))
    .run()

  revalidateContent()
}

/** 退回草稿：in-review → draft。 */
export async function rejectToDraft(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '')
  if (!id) return

  const db = getDb()
  const item = await getContentById(db, id)
  if (!item) return

  const next = applyTransition(item, 'draft', Date.now())
  db.update(contentItems)
    .set({ status: next.status, updatedAt: next.updatedAt })
    .where(eq(contentItems.id, id))
    .run()

  revalidateContent()
}
