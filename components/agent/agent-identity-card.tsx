// components/agent/agent-identity-card.tsx
export function AgentIdentityCard({
  connectionCount,
  runCount,
  latestAverageScore,
}: {
  connectionCount: number
  runCount: number
  latestAverageScore: number
}) {
  const metrics = [
    { label: '连接数', value: String(connectionCount) },
    { label: '运行次数', value: String(runCount) },
    { label: '最近平均分', value: String(latestAverageScore) },
  ]

  return (
    <section className="rounded-panel border border-surface-border bg-editorial-hero p-6 text-ink-inverse shadow-hero sm:p-8">
      <p className="inline-flex rounded-pill bg-ink-inverse/10 px-3 py-1 text-xs font-semibold text-brand-coralLight">
        可运行的评测工作台
      </p>
      <h1 className="mt-4 text-display font-semibold text-ink-inverse">AI 评测 Agent</h1>
      <p className="mt-3 max-w-3xl text-body-sm text-ink-inverse/90">
        接入火山引擎订阅或自定义大模型，在自建 Harness 中运行可复现的评测用例；
        支持火山引擎订阅、自定义大模型、自建 Harness 与独立运行记录，全部数据按账号隔离保存。
      </p>
      <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-card border border-ink-inverse/20 bg-brand-ink px-4 py-3">
            <dt className="text-xs text-ink-inverse/80">{metric.label}</dt>
            <dd className="mt-1 text-display font-semibold text-brand-tealLight">{metric.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
