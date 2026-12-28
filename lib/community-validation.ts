// lib/community-validation.ts
import { z } from 'zod'
import { EVALUATION_DIMENSIONS } from './evaluation-dimensions'
import {
  COMMUNITY_FOLLOW_TARGET_TYPES,
  COMMUNITY_REACTION_KINDS,
  COMMUNITY_REACTION_TARGET_TYPES,
  COMMUNITY_TOPIC_KINDS,
  CONTENT_TYPES,
} from './db/schema'

export const COMMENT_MAX_LENGTH = 1000
export const TOPIC_TITLE_MAX_LENGTH = 80
export const TOPIC_BODY_MAX_LENGTH = 2000

export const EMAIL_MAX_LENGTH = 254
export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 24
export const NICKNAME_MAX_LENGTH = 24
export const BIO_MAX_LENGTH = 200
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128
export const LOGIN_WINDOW_MS = 15 * 60 * 1000
export const LOGIN_MAX_FAILURES = 5

const emailSchema = z.string().trim().toLowerCase().email('邮箱格式不正确').max(EMAIL_MAX_LENGTH)
const usernameSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, '用户名需为 3–24 位小写字母、数字或下划线')
const nicknameSchema = z.string().trim().min(1, '昵称不能为空').max(NICKNAME_MAX_LENGTH, '昵称不超过 24 个字符')
const bioSchema = z.string().trim().max(BIO_MAX_LENGTH, '简介不超过 200 个字符')
const passwordSchema = z.string()
  .min(PASSWORD_MIN_LENGTH, '密码至少 8 位')
  .max(PASSWORD_MAX_LENGTH, '密码不超过 128 位')
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), '密码需同时包含字母与数字')

const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  nickname: nicknameSchema,
  password: passwordSchema,
})
const loginSchema = z.object({
  account: z.string().trim().toLowerCase().min(1, '请输入账号').max(EMAIL_MAX_LENGTH, '账号不超过 254 个字符'),
  password: z.string().min(1, '请输入密码').max(PASSWORD_MAX_LENGTH, '密码不超过 128 位'),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type CommunityField =
  | 'email'
  | 'username'
  | 'nickname'
  | 'password'
  | 'account'
  | 'targetType'
  | 'targetId'
  | 'parentId'
  | 'body'
  | 'commentId'
  | 'kind'
  | 'title'
  | 'dimensionId'
  | 'relatedContentId'
  | 'contentId'
  | 'assistantId'
  | 'dimId'
  | 'score'
export type CommunityFieldErrors = Partial<Record<CommunityField, string>>

type ParseResult<T> = { success: true; data: T } | { success: false; fieldErrors: CommunityFieldErrors }

function toFieldErrors(issues: z.core.$ZodIssue[]): CommunityFieldErrors {
  const errors: CommunityFieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0] as CommunityField | undefined
    if (field && !errors[field]) {
      errors[field] = issue.message
    }
  }
  return errors
}

export function parseRegisterInput(raw: {
  email?: unknown
  username?: unknown
  nickname?: unknown
  password?: unknown
}): ParseResult<RegisterInput> {
  const parsed = registerSchema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export function parseLoginInput(raw: { account?: unknown; password?: unknown }): ParseResult<LoginInput> {
  const parsed = loginSchema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export { bioSchema }

export const LOGIN_FAILURES_MAX_KEYS = 5000

/**
 * 登录失败限流：进程内 Map，按「客户端标识 + 规范化账号」记录最近失败时间戳。
 * 每次读写时惰性清理窗口外条目，并在 key 数超出上限时淘汰最旧条目，避免随机客户端标识造成内存无界增长。
 * 限制：仅适用于单实例部署；多实例部署时须替换为共享存储（如 SQLite/Redis）。
 */
const LOGIN_FAILURES = new Map<string, number[]>()

export function loginAttemptKey(clientId: string, account: string): string {
  return `${clientId}::${account.trim().toLowerCase()}`
}

/** 清扫所有已完全过期的 key；最新一次失败仍在窗口内时整组保留，单 key 的旧时间戳在读取该 key 时再裁剪。 */
function pruneExpiredFailures(now: number): void {
  for (const [key, hits] of LOGIN_FAILURES) {
    const latest = hits[hits.length - 1]
    if (latest !== undefined && now - latest < LOGIN_WINDOW_MS) {
      continue
    }
    const fresh = hits.filter((t) => now - t < LOGIN_WINDOW_MS)
    if (fresh.length === 0) {
      LOGIN_FAILURES.delete(key)
    } else {
      LOGIN_FAILURES.set(key, fresh)
    }
  }
}

function trimFailures(key: string, hits: number[], now: number): number[] {
  const fresh = hits.filter((t) => now - t < LOGIN_WINDOW_MS)
  if (fresh.length === 0) {
    LOGIN_FAILURES.delete(key)
  } else if (fresh.length !== hits.length) {
    LOGIN_FAILURES.set(key, fresh)
  }
  return fresh
}

function recentFailures(key: string, now: number): number[] {
  pruneExpiredFailures(now)
  return trimFailures(key, LOGIN_FAILURES.get(key) ?? [], now)
}

/** 超出 key 上限时按 Map 插入顺序淘汰最旧条目。 */
function evictOverflow(): void {
  while (LOGIN_FAILURES.size > LOGIN_FAILURES_MAX_KEYS) {
    const oldest = LOGIN_FAILURES.keys().next().value
    if (oldest === undefined) {
      break
    }
    LOGIN_FAILURES.delete(oldest)
  }
}

export function isLoginRateLimited(key: string, now: number = Date.now()): boolean {
  return recentFailures(key, now).length >= LOGIN_MAX_FAILURES
}

export function recordLoginFailure(key: string, now: number = Date.now()): void {
  const hits = recentFailures(key, now)
  hits.push(now)
  LOGIN_FAILURES.set(key, hits)
  evictOverflow()
}

export function clearLoginFailures(key: string): void {
  LOGIN_FAILURES.delete(key)
}

/** 仅供测试读取指定 key 在当前窗口内的失败次数。 */
export function getLoginFailureCountForTests(key: string, now: number = Date.now()): number {
  return recentFailures(key, now).length
}

/** 仅供测试读取当前限流表 key 数量。 */
export function getLoginFailuresSizeForTests(): number {
  return LOGIN_FAILURES.size
}

export function resetLoginFailuresForTests(): void {
  LOGIN_FAILURES.clear()
}

const DIMENSION_IDS = EVALUATION_DIMENSIONS.map((dimension) => dimension.id) as [string, ...string[]]
const BLANK_TO_NULL = (value: unknown): unknown =>
  value == null || (typeof value === 'string' && value.trim() === '') ? null : String(value).trim()

const targetIdSchema = z.string().trim().min(1, '目标不存在').max(128, '目标不存在')
const optionalParentIdSchema = z.preprocess(
  BLANK_TO_NULL,
  z.string().min(1, '评论不存在').max(128, '评论不存在').nullable(),
)
const optionalContentIdSchema = z.preprocess(
  BLANK_TO_NULL,
  z.string().min(1, '内容不存在').max(128, '内容不存在').nullable(),
)
const dimensionIdSchema = z.preprocess(
  BLANK_TO_NULL,
  z.enum(DIMENSION_IDS, { message: '评测维度不存在' }).nullable(),
)
const requiredDimensionIdSchema = z.enum(DIMENSION_IDS, { message: '评测维度不存在' })
const commentBodySchema = z.string().trim().min(1, '评论不能为空').max(COMMENT_MAX_LENGTH, '评论不超过 1000 个字符')

const commentSchema = z.object({
  targetType: z.enum(CONTENT_TYPES),
  targetId: targetIdSchema,
  parentId: optionalParentIdSchema,
  body: commentBodySchema,
})
const editCommentSchema = z.object({
  commentId: z.string().trim().min(1, '评论不存在').max(128, '评论不存在'),
  body: commentBodySchema,
})
const commentIdSchema = z.object({
  commentId: z.string().trim().min(1, '评论不存在').max(128, '评论不存在'),
})
const topicSchema = z.object({
  kind: z.enum(COMMUNITY_TOPIC_KINDS),
  title: z.string().trim().min(1, '标题不能为空').max(TOPIC_TITLE_MAX_LENGTH, '标题不超过 80 个字符'),
  body: z.string().trim().min(1, '正文不能为空').max(TOPIC_BODY_MAX_LENGTH, '正文不超过 2000 个字符'),
  dimensionId: dimensionIdSchema,
  relatedContentId: optionalContentIdSchema,
})
const reactionSchema = z.object({
  targetType: z.enum(COMMUNITY_REACTION_TARGET_TYPES),
  targetId: targetIdSchema,
  kind: z.enum(COMMUNITY_REACTION_KINDS),
})
const bookmarkSchema = z.object({ contentId: targetIdSchema })
const followSchema = z.object({
  targetType: z.enum(COMMUNITY_FOLLOW_TARGET_TYPES),
  targetId: targetIdSchema,
})
const voteSchema = z.object({
  assistantId: targetIdSchema,
  dimId: requiredDimensionIdSchema,
  score: z.coerce.number().int('评分必须为整数').min(1, '评分需为 1–5 分').max(5, '评分需为 1–5 分'),
})
const clearVoteSchema = z.object({
  assistantId: targetIdSchema,
  dimId: requiredDimensionIdSchema,
})

export type CommentInput = z.infer<typeof commentSchema>
export type EditCommentInput = z.infer<typeof editCommentSchema>
export type TopicInput = z.infer<typeof topicSchema>
export type ReactionInput = z.infer<typeof reactionSchema>
export type BookmarkInput = z.infer<typeof bookmarkSchema>
export type FollowInput = z.infer<typeof followSchema>
export type VoteInput = z.infer<typeof voteSchema>
export type ClearVoteInput = z.infer<typeof clearVoteSchema>

function parseWith<T>(schema: z.ZodType<T>, raw: unknown): ParseResult<T> {
  const parsed = schema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export function parseCommentInput(raw: { targetType?: unknown; targetId?: unknown; parentId?: unknown; body?: unknown }): ParseResult<CommentInput> {
  return parseWith(commentSchema, raw)
}

export function parseEditCommentInput(raw: { commentId?: unknown; body?: unknown }): ParseResult<EditCommentInput> {
  return parseWith(editCommentSchema, raw)
}

export function parseCommentIdInput(raw: { commentId?: unknown }): ParseResult<{ commentId: string }> {
  return parseWith(commentIdSchema, raw)
}

export function parseTopicInput(raw: { kind?: unknown; title?: unknown; body?: unknown; dimensionId?: unknown; relatedContentId?: unknown }): ParseResult<TopicInput> {
  return parseWith(topicSchema, raw)
}

export function parseReactionInput(raw: { targetType?: unknown; targetId?: unknown; kind?: unknown }): ParseResult<ReactionInput> {
  return parseWith(reactionSchema, raw)
}

export function parseBookmarkInput(raw: { contentId?: unknown }): ParseResult<BookmarkInput> {
  return parseWith(bookmarkSchema, raw)
}

export function parseFollowInput(raw: { targetType?: unknown; targetId?: unknown }): ParseResult<FollowInput> {
  return parseWith(followSchema, raw)
}

export function parseVoteInput(raw: { assistantId?: unknown; dimId?: unknown; score?: unknown }): ParseResult<VoteInput> {
  return parseWith(voteSchema, raw)
}

export function parseClearVoteInput(raw: { assistantId?: unknown; dimId?: unknown }): ParseResult<ClearVoteInput> {
  return parseWith(clearVoteSchema, raw)
}

export type CommunityRateLimitAction = 'comment' | 'topic' | 'toggle' | 'vote'

export const COMMUNITY_RATE_LIMITS: Record<CommunityRateLimitAction, { limit: number; windowMs: number }> = {
  comment: { limit: 3, windowMs: 60_000 },
  topic: { limit: 2, windowMs: 10 * 60_000 },
  toggle: { limit: 60, windowMs: 60_000 },
  vote: { limit: 30, windowMs: 60_000 },
}

export const COMMUNITY_RATE_LIMIT_MAX_KEYS = 5000

interface CommunityRateWindow {
  action: CommunityRateLimitAction
  startedAt: number
  count: number
}

/**
 * 社区互动限流：进程内固定窗口 Map，键为「动作:用户id」。
 * 每次调用惰性清理过期窗口，并在 key 数超过上限时按插入顺序淘汰最旧条目。
 * 限制：仅适用于单实例部署；多实例部署时须替换为共享存储（如 SQLite/Redis）。
 */
const COMMUNITY_RATE_LIMITS_STATE = new Map<string, CommunityRateWindow>()

export function communityRateLimitKey(action: CommunityRateLimitAction, userId: string): string {
  return `${action}:${userId}`
}

function pruneCommunityRateLimits(now: number): void {
  for (const [key, window] of COMMUNITY_RATE_LIMITS_STATE) {
    if (now - window.startedAt >= COMMUNITY_RATE_LIMITS[window.action].windowMs) {
      COMMUNITY_RATE_LIMITS_STATE.delete(key)
    }
  }
}

function evictCommunityRateLimits(): void {
  while (COMMUNITY_RATE_LIMITS_STATE.size > COMMUNITY_RATE_LIMIT_MAX_KEYS) {
    const oldest = COMMUNITY_RATE_LIMITS_STATE.keys().next().value
    if (oldest === undefined) {
      break
    }
    COMMUNITY_RATE_LIMITS_STATE.delete(oldest)
  }
}

/** 校验通过后调用：命中配额返回 true 并计数，超限返回 false 且不增加计数。 */
export function consumeCommunityRateLimit(
  action: CommunityRateLimitAction,
  userId: string,
  now: number = Date.now(),
): boolean {
  pruneCommunityRateLimits(now)
  const key = communityRateLimitKey(action, userId)
  const existing = COMMUNITY_RATE_LIMITS_STATE.get(key)
  if (!existing || now - existing.startedAt >= COMMUNITY_RATE_LIMITS[action].windowMs) {
    COMMUNITY_RATE_LIMITS_STATE.delete(key)
    COMMUNITY_RATE_LIMITS_STATE.set(key, { action, startedAt: now, count: 1 })
    evictCommunityRateLimits()
    return true
  }
  if (existing.count >= COMMUNITY_RATE_LIMITS[action].limit) {
    return false
  }
  existing.count += 1
  return true
}

export function isCommunityRateLimited(
  action: CommunityRateLimitAction,
  userId: string,
  now: number = Date.now(),
): boolean {
  pruneCommunityRateLimits(now)
  const window = COMMUNITY_RATE_LIMITS_STATE.get(communityRateLimitKey(action, userId))
  return window ? window.count >= COMMUNITY_RATE_LIMITS[action].limit : false
}

export function getCommunityRateLimitCountForTests(
  action: CommunityRateLimitAction,
  userId: string,
  now: number = Date.now(),
): number {
  pruneCommunityRateLimits(now)
  return COMMUNITY_RATE_LIMITS_STATE.get(communityRateLimitKey(action, userId))?.count ?? 0
}

export function getCommunityRateLimitSizeForTests(now: number = Date.now()): number {
  pruneCommunityRateLimits(now)
  return COMMUNITY_RATE_LIMITS_STATE.size
}

export function resetCommunityRateLimitsForTests(): void {
  COMMUNITY_RATE_LIMITS_STATE.clear()
}
