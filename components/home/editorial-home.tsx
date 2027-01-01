import Link from 'next/link'
import { ConceptSection } from '@/components/content/concept-section'
import { EditorialCard } from '@/components/content/editorial-card'
import { EmptyState } from '@/components/empty-state'
import { CommunityFeed } from '@/components/home/community-feed'
import { CoverArt, coverToneForIndex } from '@/components/visuals/cover-art'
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
          <div className="lg:col-span-7">
            <p className="inline-flex rounded-pill bg-ink-inverse/10 px-3 py-1 text-xs font-semibold tracking-wide text-ink-inverse">
              前沿数据编辑部 · 中文 AI 购物助手评测
            </p>
            <h1 className="mt-5 text-hero font-semibold text-ink-inverse">
              中文 AI 购物助手评测平台
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-ink-inverse/90">
              totalk.ai 聚焦「AI 购物助手怎么评」与「评出来是什么」：沉淀评测方法论与指标解读，
              维护 AI 购物助手档案与评分卡，并提供可复核的横向对比与深度评测文章。
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/agent"
                className="inline-flex min-h-11 items-center rounded-card bg-brand-coralLight px-5 text-sm font-semibold text-brand-ink shadow-card hover:opacity-90 focus-ring"
              >
                进入 AI 评测 Agent
              </Link>
              <Link
                href="/wiki"
                className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-ink-inverse shadow-card hover:bg-brand-teal focus-ring"
              >
                进入评测知识库
              </Link>
              <Link
                href="/methodology"
                className="inline-flex min-h-11 items-center rounded-card border border-ink-inverse/30 px-5 text-sm font-medium text-ink-inverse hover:bg-ink-inverse/10 focus-ring"
              >
                查看九维度口径
              </Link>
            </div>
          </div>
          <div className="h-56 overflow-hidden rounded-card border border-ink-inverse/20 shadow-hero lg:col-span-5 lg:h-72">
            <CoverArt seed="hero-compass" tone="ink" label="评测罗盘主视觉图形" />
          </div>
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
            <h2 id="agent-capabilities" className="text-display font-semibold text-ink-primary">Agent 能力带</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              从自有模型接入到独立评分复盘，把评测口径变成可执行的运行记录。
            </p>
          </div>
          <Link href="/agent" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            进入 AI 评测 Agent →
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: '火山引擎接入', description: '预置方舟默认端点与模型名，填入订阅 API Key 即可连通。', tone: 'bg-brand-indigo' },
            { title: '自定义模型', description: '支持任意 OpenAI 兼容 HTTPS 端点，密钥加密保存并仅显示掩码。', tone: 'bg-brand-teal' },
            { title: 'Harness 执行', description: '内置可编辑用例，按关键词要点或 LLM 裁判逐条评分并记录失败原因。', tone: 'bg-brand-amber' },
            { title: '独立评分复盘', description: '运行记录按账号独立保存，可回看输出、分数与耗时，不计入官方评分。', tone: 'bg-brand-coral' },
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
