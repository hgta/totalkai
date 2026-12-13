import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantProfileView } from '@/lib/queries'

/** 横向对比表：2–4 个助手按九维度并排展示，demo 显式标注。 */
export function CompareTable({
  assistants,
  scoresByAssistant,
  demoFlags,
}: {
  assistants: AssistantProfileView[]
  scoresByAssistant: Record<string, Record<string, number>>
  demoFlags?: Record<string, boolean>
}) {
  const anyDemo = assistants.some((a) => demoFlags?.[a.id])

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      {anyDemo ? (
        <div className="border-b border-slate-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
          演示数据 · 评分不代表真实评测结论
        </div>
      ) : null}
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className="px-4 py-3 text-left font-semibold text-slate-700">
              评测维度
            </th>
            {assistants.map((a) => (
              <th key={a.id} scope="col" className="px-4 py-3 text-left font-semibold text-slate-700">
                {a.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {EVALUATION_DIMENSIONS.map((dim) => (
            <tr key={dim.id}>
              <th scope="row" className="px-4 py-3 text-left font-medium text-slate-700">
                {dim.name}
              </th>
              {assistants.map((a) => {
                const value = scoresByAssistant[a.id]?.[dim.id]
                return (
                  <td key={a.id} className="px-4 py-3 text-slate-800">
                    {value != null ? value : '—'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
