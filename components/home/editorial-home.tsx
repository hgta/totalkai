import Link from 'next/link'
import { ConceptSection } from '@/components/content/concept-section'
import { EditorialCard } from '@/components/content/editorial-card'
import { EmptyState } from '@/components/empty-state'
import { CommunityFeed } from '@/components/home/community-feed'
import { SiteAgentWorkspace } from '@/components/site-agent/workspace'
import { coverToneForIndex } from '@/components/visuals/cover-art'
import { DataStoryCard } from '@/components/visuals/data-story-card'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { RankingCard } from '@/components/visuals/ranking-card'
import { CONCEPT_CATEGORIES } from '@/lib/evaluation-concepts'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { contentItemHref } from '@/lib/content-href'
import type { CommunityTopicView } from '@/lib/community-queries'
import type { ContentItem } from '@/lib/db/schema'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import type { VisualSeries } from '@/lib/visual-data'

export interface EditorialHomeProps {
  publishedCount: number
  items: ContentItem[]
  visualSeries?: VisualSeries[]
  preview?: boolean
  communityTopics?: CommunityTopicView[]
  modelConfigured?: boolean
  modelApiKeyMask?: string | null
}

const TYPE_LABEL: Record<ContentItem['type'], string> = {
  wiki: '评测词条',
  assistant_profile: '助手档案',
  review_article: '评测文章',
}

const BAND_TONE: Record<ReturnType<typeof coverToneForIndex>, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}

export function EditorialHome({
  publishedCount,
  items,
  visualSeries = [...SAMPLE_PREVIEW_SERIES],
  preview = true,
  communityTopics = [],
  modelConfigured = false,
  modelApiKeyMask = null,
}: EditorialHomeProps) {
  const stats = [
    { value: EVALUATION_DIMENSIONS.length, label: '评测维度', tone: 'text-brand-indigoLight' },
    { value: publishedCount, label: '已发布词条', tone: 'text-brand-tealLight' },
    { value: CONCEPT_CATEGORIES.length, label: '类核心概念', tone: 'text-brand-coralLight' },
  ]

  return (
    <div className="space-y-14">
      <section className="editorial-hero editorial-grid overflow-hidden rounded-panel shadow-hero">
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-12">
            <p className="inline-flex rounded-pill bg-ink-inverse/10 px-3 py-1 text-xs font-semibold tracking-wide text-ink-inverse">
              前沿数据编辑部 · 中文 AI 购物助手评测
            </p>
            <h1 className="mt-5 text-hero font-semibold text-ink-inverse">
              中文 AI 购物助手评测平台
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-ink-inverse/90">
              totalk.ai 的整个网站就是你的评测 Agent：用自然语言检索已发布知识、核对官方评分、
              对比九维度证据，并在登录后执行自建 Harness。
            </p>
          </div>
        </div>
        <div className="border-t border-ink-inverse/15 bg-surface-canvas p-6 sm:p-10">
          <SiteAgentWorkspace
            modelConfigured={modelConfigured}
            modelApiKeyMask={modelApiKeyMask}
          />
        </div>
        <div className="grid grid-cols-1 gap-px border-t border-ink-inverse/15 bg-ink-inverse/10 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-brand-ink px-6 py-5 text-center">
              <p className={`text-display font-semibold ${stat.tone}`}>{stat.value}</p>
              <p className="mt-1 text-body-sm text-ink-inverse/80">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="agent-capabilities">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="agent-capabilities" className="text-display font-semibold text-ink-primary">
              Agent 工具与证据口径
            </h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              快捷任务直接发起 Agent 对话；所有回答绑定已发布证据卡，示例预览与真实评分严格区分。
            </p>
          </div>
          <span className="text-body-sm font-medium text-brand-indigo">快捷任务</span>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: '已发布知识检索', description: '只读取通过审核并已发布的词条、档案与评测文章。', tone: 'bg-brand-indigo' },
            { title: '官方评分核对', description: '展示已发布维度评分与证据，无已发布评分时绝不臆造数值。', tone: 'bg-brand-teal' },
            { title: '示例预览标注', description: '真实评分不足时显式标注示例预览，不作为真实评测结论。', tone: 'bg-brand-amber' },
            { title: '社区与 Harness', description: '社区话题先审后显；登录后可让 Agent 执行自建 Harness。', tone: 'bg-brand-coral' },
          ].map((capability) => (
            <li key={capability.title} className="overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card">
              <div className={`h-1.5 w-full ${capability.tone}`} />
              <div className="p-5">
                <h3 className="text-base font-semibold text-ink-primary">{capability.title}</h3>
                <p className="mt-2 text-body-sm text-ink-secondary">{capability.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-display font-semibold text-ink-primary">评测罗盘（九维度）</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              平台的每一条评分都基于这套维度体系，逐维度给出评分口径与证据。
            </p>
          </div>
          <Link href="/methodology" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            查看完整评分口径 →
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EVALUATION_DIMENSIONS.map((dimension, index) => {
            const tone = coverToneForIndex(index)
            return (
              <li
                key={dimension.id}
                className="overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift"
              >
                <Link
                  href={`/wiki?dimension=${dimension.id}`}
                  className="block h-full focus-ring"
                >
                  <div className={`h-1.5 w-full ${BAND_TONE[tone]}`} />
                  <div className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-ink text-xs font-semibold text-ink-inverse">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-base font-semibold text-ink-primary">{dimension.name}</h3>
                    </div>
                    <p className="mt-3 line-clamp-3 text-body-sm text-ink-secondary">
                      {dimension.criteria}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-display font-semibold text-ink-primary">评测洞察</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              以九维度图形、色阶矩阵与图文数据故事呈现评测结论，数值与色彩并重。
            </p>
          </div>
          <Link href="/compare" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            进入横向对比 →
          </Link>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <DimensionRadar
            series={visualSeries}
            title="九维度评分雷达"
            preview={preview}
          />
          <RankingCard series={visualSeries} preview={preview} />
        </div>
        {items.length > 0 ? (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 3).map((item, index) => (
              <li key={item.id}>
                <DataStoryCard
                  href={contentItemHref(item)}
                  title={item.title}
                  summary={item.summary}
                  category={TYPE_LABEL[item.type]}
                  metric="九维度 · 0–100 分"
                  seed={`story-${item.slug}`}
                  tone={coverToneForIndex(index)}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <ConceptSection />

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-display font-semibold text-ink-primary">最新内容</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              仅展示通过人工审核并已发布的词条、档案与评测文章。
            </p>
          </div>
          <Link href="/reviews" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            浏览全部评测文章 →
          </Link>
        </div>
        <div className="mt-6">
          {items.length === 0 ? (
            <EmptyState
              title="还没有已发布的内容"
              description="内容需经人工审核后才会出现在这里。"
            />
          ) : (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, index) => (
                <li key={item.id}>
                  <EditorialCard
                    href={contentItemHref(item)}
                    title={item.title}
                    summary={item.summary}
                    category={TYPE_LABEL[item.type]}
                    meta={`${TYPE_LABEL[item.type]} · /${item.slug}`}
                    seed={`content-${item.slug}`}
                    tone={coverToneForIndex(index)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <CommunityFeed topics={communityTopics} />

      <section className="rounded-panel border border-surface-border bg-editorial-glow p-6 sm:p-8">
        <h2 className="text-section font-semibold text-ink-primary">发布与审核说明</h2>
        <p className="mt-2 text-body-sm text-ink-secondary">
          本站内容遵循「草稿 → 待审 → 发布」状态机，仅已发布内容对前台可见；
          每条结论标注来源与数据日期，确保评分有依据、数据可溯源。
        </p>
        <Link
          href="/about"
          className="mt-4 inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
        >
          查看数据说明与免责声明
        </Link>
      </section>
    </div>
  )
}
