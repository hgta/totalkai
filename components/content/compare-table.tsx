import Link from 'next/link'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import type { VisualSeries } from '@/lib/visual-data'

export interface CompareTableProps {
  series: VisualSeries[]
  preview: boolean
  guide?: boolean
}

/** 横向对比表：委托 ScoreMatrix；示例态展示静态示例矩阵与选择引导，不渲染空矩阵。 */
export function CompareTable({ series, preview, guide = false }: CompareTableProps) {
  return (
    <div className="space-y-4">
      {preview && guide ? (
        <div className="rounded-card border border-dashed border-surface-border bg-surface-subtle p-6 text-center">
          <p className="text-body-sm text-ink-secondary">请至少选择 2 个已发布的助手进行对比。</p>
          <Link
            href="/assistants"
            className="mt-4 inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
          >
            去选择助手
          </Link>
        </div>
      ) : null}
      <ScoreMatrix
        series={preview ? [...SAMPLE_PREVIEW_SERIES] : series}
        preview={preview}
      />
    </div>
  )
}
