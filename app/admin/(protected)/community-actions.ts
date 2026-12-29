'use server'

import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getEnv } from '@/lib/env'
import { getDb } from '@/lib/db/client'
import {
  canModerate,
  nextModerationStatus,
  type CommunityModerationAction,
} from '@/lib/community-status'
import { getCommunityCommentById, getCommunityTopicById } from '@/lib/community-queries'
import { communityComments, communityTopics } from '@/lib/db/schema'

async function assertAdmin(): Promise<boolean> {
  const store = await cookies()
  const { SESSION_SECRET } = getEnv()
  return verifyAdminAction(store.get(SESSION_COOKIE)?.value, SESSION_SECRET)
}

function isModerationAction(value: unknown): value is CommunityModerationAction {
  return value === 'approve' || value === 'hide' || value === 'restore'
}

async function doModerate(targetType: 'comment' | 'topic', formData: FormData): Promise<void> {
  if (!(await assertAdmin())) {
    return
  }
  const id = String(formData.get('id') ?? '')
  const action = formData.get('action')
  if (!id || !isModerationAction(action)) {
    return
  }
  const db = getDb()
  const row = targetType === 'comment'
    ? await getCommunityCommentById(db, id)
    : await getCommunityTopicById(db, id)
  if (!row) {
    return
  }
  const next = nextModerationStatus(row.status, action)
  if (!next || !canModerate(row.status, next)) {
    return
  }
  const now = Date.now()
  if (targetType === 'comment') {
    await db.update(communityComments).set({ status: next, updatedAt: now })
      .where(eq(communityComments.id, id)).run()
  } else {
    await db.update(communityTopics).set({ status: next, updatedAt: now })
      .where(eq(communityTopics.id, id)).run()
  }
  console.info('[community-audit]', JSON.stringify({
    actor: 'admin', targetType, targetId: id, action, at: new Date().toISOString(),
  }))
  revalidatePath('/admin')
  revalidatePath('/community')
}

export async function moderateCommentAction(formData: FormData): Promise<void> {
  await doModerate('comment', formData)
}

export async function moderateTopicAction(formData: FormData): Promise<void> {
  await doModerate('topic', formData)
}
