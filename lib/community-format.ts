const COMMUNITY_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** 按站点时区输出 YYYY-MM-DD HH:mm，避免服务端/客户端时区不一致。 */
export function formatCommunityDateTime(ms: number): string {
  const parts = COMMUNITY_DATE_TIME_FORMATTER.formatToParts(new Date(ms))
  const valueOf = (type: 'year' | 'month' | 'day' | 'hour' | 'minute') =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${valueOf('year')}-${valueOf('month')}-${valueOf('day')} ${valueOf('hour')}:${valueOf('minute')}`
}
