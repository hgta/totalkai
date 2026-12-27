import type { CommunityFieldErrors } from '@/lib/community-validation'

/** 登录错误与限流共用同一文案，防止账号枚举。 */
export const LOGIN_GENERIC_ERROR = '账号或密码错误'

export interface CommunityFormState {
  status: 'idle' | 'error'
  message?: string
  fieldErrors?: CommunityFieldErrors
  values?: { email?: string; username?: string; nickname?: string; account?: string }
}

export const INITIAL_COMMUNITY_FORM_STATE: CommunityFormState = { status: 'idle' }
