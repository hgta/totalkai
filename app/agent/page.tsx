import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE, verifySession } from '@/lib/admin-session'
import { getEnv } from '@/lib/env'

export const dynamic = 'force-dynamic'

export default async function AgentPage(): Promise<never> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (verifySession(token, getEnv().SESSION_SECRET)) {
    redirect('/admin/agent')
  }
  redirect('/')
}
