export type CompareResult =
  | { ok: true; ids: string[]; truncated: boolean; ignored: string[] }
  | { ok: false; reason: 'too-few' }

/**
 * 解析 /compare 的 ids 参数。
 * - 按逗号分隔、去空白、去重
 * - 仅保留已发布的 slug（白名单），无效项记入 ignored
 * - 超过 4 个取前 4 并标记 truncated
 * - 有效项不足 2 个返回 too-few
 */
export function parseCompareIds(
  raw: string | string[] | undefined,
  publishedSlugs: string[],
): CompareResult {
  // Next.js 对重复参数 ?ids=a&ids=b 会给出数组，统一归一化为逗号分隔字符串。
  const normalized = Array.isArray(raw) ? raw.join(',') : raw
  if (!normalized) return { ok: false, reason: 'too-few' }

  const allowed = new Set(publishedSlugs)
  const seen = new Set<string>()
  const ignored: string[] = []
  const valid: string[] = []

  for (const part of normalized.split(',')) {
    const slug = part.trim()
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    if (allowed.has(slug)) valid.push(slug)
    else ignored.push(slug)
  }

  const truncated = valid.length > 4
  const ids = valid.slice(0, 4)

  if (ids.length < 2) return { ok: false, reason: 'too-few' }
  return { ok: true, ids, truncated, ignored }
}
