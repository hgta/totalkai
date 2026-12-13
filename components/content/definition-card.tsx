/** 定义卡：术语 + 一句话解释。 */
export function DefinitionCard({ term, definition }: { term: string; definition: string }) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <h3 className="text-base font-semibold text-slate-900">{term}</h3>
      <p className="mt-2 text-sm text-slate-600">{definition}</p>
    </div>
  )
}
