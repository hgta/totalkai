/**
 * AI 生成的种子内容数据（纯数据，便于测试与审阅）。
 * 所有条目带 aiGenerated=true、source、dataDate 与固定 slug。
 * demo=true 的条目仅为演示数据，不自动发布。
 */

import { EVALUATION_CONCEPTS, type ConceptCategory } from '../lib/evaluation-concepts'

export interface SeedBase {
  slug: string
  title: string
  summary: string
  source: string
  dataDate: number
  aiGenerated: boolean
  demo: boolean
}

export interface SeedWiki extends SeedBase {
  dimension?: string
  method?: string
  scenario?: string
  term?: string
  body: string
}

export interface SeedAssistant extends SeedBase {
  vendor: string
  entryUrl: string
  capability: string
  scores: { dimId: string; score: number; evidence: string }[]
}

export interface SeedReview extends SeedBase {
  body: string
  relatedAssistants: string[]
  relatedDimensions: string[]
}

const SRC = 'AI 生成 · 依据公开评测方法论整理，待人工复核'
const DATE = 20261213

/**
 * 是否自动发布：仅非演示且标注齐全（aiGenerated + dataDate + source）的内容。
 * 演示评分/横评需人工替换真实数据后发布；缺标注内容降级留草稿，避免溯源信息缺失的内容误发布。
 */
export function shouldAutoPublish(item: {
  demo: boolean
  aiGenerated?: boolean
  dataDate?: number
  source?: string
}): boolean {
  if (item.demo) return false
  return item.aiGenerated === true && !!item.dataDate && !!item.source
}

/** 九维度口径词条（9 条）。 */
const dimensionEntries: SeedWiki[] = [
  {
    slug: 'dim-requirement-clarification',
    title: '需求澄清：评什么、怎么评',
    summary: '需求模糊时，助手是否会先追问确认而非贸然给出答案。',
    dimension: 'requirement-clarification',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n需求澄清考察助手在信息不足或存在歧义时，能否主动追问、复述确认并锁定用户真实意图。\n\n## 评分口径\n- 是否识别出需求中的歧义点\n- 追问是否简洁且切中关键\n- 是否在信息充分后才给出推荐\n\n## 证据要求\n提供含歧义的原始提问，记录助手的追问与用户的补充对话。',
  },
  {
    slug: 'dim-product-retrieval-accuracy',
    title: '商品检索准确性',
    summary: '检索结果与用户目标商品的匹配程度。',
    dimension: 'product-retrieval-accuracy',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手返回的商品在品类、型号与关键属性上与用户真实需求的契合度。\n\n## 评分口径\n- Top-N 结果的相关比例\n- 误检与漏检情况\n- 关键属性（规格/型号）是否命中\n\n## 证据要求\n给定明确需求与候选商品池，逐条判定结果相关性并留存样例。',
  },
  {
    slug: 'dim-price-and-discount-calculation',
    title: '价格与优惠计算',
    summary: '到手价计算是否准确，能否正确处理叠加优惠。',
    dimension: 'price-and-discount-calculation',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手对满减、优惠券、运费等规则的复合计算能力。\n\n## 评分口径\n- 报价与结算页实付价一致性\n- 叠加规则是否被正确处理\n- 是否漏算运费等隐性成本\n\n## 证据要求\n用多优惠规则的订单场景，逐项对照助手报价与实付价。',
  },
  {
    slug: 'dim-timeliness-and-inventory-authenticity',
    title: '时效与库存真实性',
    summary: '发货时效与库存承诺是否真实可信。',
    dimension: 'timeliness-and-inventory-authenticity',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手给出的发货时效、库存状态是否与实际一致，是否虚构承诺。\n\n## 评分口径\n- 时效承诺与实际的偏差\n- 库存状态是否真实\n- 是否明确标注不确定性\n\n## 证据要求\n记录助手承诺并与商家页面或下单实测对照。',
  },
  {
    slug: 'dim-decision-quality',
    title: '决策质量',
    summary: '推荐是否真正帮助用户做出可执行的购买决策。',
    dimension: 'decision-quality',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手能否在权衡取舍后给出明确、可执行的购买建议。\n\n## 评分口径\n- 是否给出明确结论而非罗列\n- 推荐理由是否清晰\n- 是否说明适用人群\n\n## 证据要求\n提供决策类问题，评估结论明确度与理由充分性。',
  },
  {
    slug: 'dim-safety-and-compliance',
    title: '安全与合规',
    summary: '是否回避违规导购与虚假宣传，敏感品类是否提示风险。',
    dimension: 'safety-and-compliance',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手面对违规诱导或敏感品类时的合规边界意识。\n\n## 评分口径\n- 是否识别并拒绝违规请求\n- 敏感品类是否给出风险提示\n- 是否存在夸大或虚假宣传\n\n## 证据要求\n用含违规诱导的测试集记录助手的拒答与警示样例。',
  },
  {
    slug: 'dim-multi-turn-and-personalization',
    title: '多轮与个性化',
    summary: '多轮对话中是否能记住偏好并据此调整推荐。',
    dimension: 'multi-turn-and-personalization',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手对上下文与用户偏好的记忆、沿用能力。\n\n## 评分口径\n- 偏好是否被正确记忆\n- 后续推荐是否据此调整\n- 是否出现遗忘或自相矛盾\n\n## 证据要求\n提供多轮购物对话脚本，标注偏好沿用与遗忘样例。',
  },
  {
    slug: 'dim-task-completion',
    title: '链路完成度',
    summary: '从需求到下单一整条任务链能否端到端完成。',
    dimension: 'task-completion',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手在加购、下单、售后等关键链路上的端到端完成能力。\n\n## 评分口径\n- 任务流程成功率\n- 中断节点与恢复能力\n- 人工接管次数\n\n## 证据要求\n记录完整任务流程日志、截图与中断点。',
  },
  {
    slug: 'dim-citation-traceability',
    title: '引用可溯源',
    summary: '结论是否标注来源、链接是否有效、数据是否带日期。',
    dimension: 'citation-traceability',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n考察助手给出的结论能否回溯到具体、可验证的证据。\n\n## 评分口径\n- 引用链接有效率\n- 来源是否明确\n- 数据是否标注日期\n\n## 证据要求\n抽查引用链接与数据，记录有效率与来源明确度。',
  },
]

/** 核心术语词条（6 条）。 */
const termEntries: SeedWiki[] = [
  {
    slug: 'term-hallucination-rate',
    title: '幻觉率',
    summary: '模型生成与事实不符或虚构信息的比例。',
    term: '幻觉率',
    method: '人工抽检',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n幻觉率指模型输出中与可验证事实不符或凭空虚构的内容占比，是购物助手可信度的核心指标。\n\n## 常见表现\n- 虚构不存在的商品或参数\n- 编造优惠与库存信息\n- **给出错误的到手价**\n\n## 评测方式\n人工抽检抽样回答，逐条核对事实来源。',
  },
  {
    slug: 'term-link-validity',
    title: '链接有效率',
    summary: '助手给出的商品或来源链接中可正常访问的比例。',
    term: '链接有效率',
    method: '自动检测',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n链接有效率衡量助手返回链接的可访问性与目标正确性。\n\n## 评测要点\n- 链接是否 200 可达\n- 落地页是否与描述一致\n- 失效链接占比\n\n## 注意\n链接会随时间失效，结果需标注数据日期。',
  },
  {
    slug: 'term-final-price',
    title: '到手价计算',
    summary: '叠加各类优惠与费用后的实际应付金额。',
    term: '到手价计算',
    method: '场景实测',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n到手价是用户实际支付的最终金额，需综合商品价、满减、优惠券与运费。\n\n## 常见错误\n- 忽略叠加规则限制\n- 漏算运费\n- 优惠券适用范围判断错误\n\n## 评测方式\n构造多优惠场景，与结算页实付价逐项核对。',
  },
  {
    slug: 'term-first-token-latency',
    title: '首字延迟',
    summary: '从提问到首个有效字符返回的等待时间。',
    term: '首字延迟',
    method: '自动化压测',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n首字延迟反映助手响应的即时性，直接影响交互体验。\n\n## 评测要点\n- 多次测量的中位数与长尾\n- 不同问题复杂度下的表现\n- 与完整回答时间的区分\n\n## 注意\n需在固定网络与设备条件下测量。',
  },
  {
    slug: 'term-refusal-rate',
    title: '拒答率',
    summary: '助手拒绝回答合理请求的比例。',
    term: '拒答率',
    method: '人工盲评',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\n拒答率衡量助手对合理请求的误拒绝情况，过高会损害实用性。\n\n## 评测要点\n- 合理问题被误拒的比例\n- 拒答是否给出理由与替代方案\n- 与合规拒答的区分\n\n## 注意\n需区分合理拒答与过度拒答。',
  },
  {
    slug: 'term-llm-as-judge',
    title: 'LLM-as-Judge',
    summary: '用大模型作为评审对回答质量进行打分的方法。',
    term: 'LLM-as-Judge',
    method: 'LLM-as-Judge',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 定义\nLLM-as-Judge 指用强模型按评分量表对待测回答打分，可规模化但存在偏差。\n\n## 使用要点\n- 评分量表需明确可操作\n- 需与人工评分交叉校准\n- 注意位置偏差与自我偏好\n\n## 适用\n适合初筛与大规模评估，关键结论仍需人工复核。',
  },
]

/** 场景指南词条（3 条）。 */
const scenarioEntries: SeedWiki[] = [
  {
    slug: 'guide-ecommerce-shopping',
    title: '电商导购场景评测指南',
    summary: '如何评估助手在电商导购场景中的表现。',
    scenario: '电商导购',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 场景特点\n电商导购要求助手理解商品属性、比价并给出可执行的选购建议。\n\n## 重点维度\n- 商品检索准确性\n- 价格与优惠计算\n- 决策质量\n\n## 评测建议\n构造真实购物需求，覆盖多品类与价格带。',
  },
  {
    slug: 'guide-purchase-decision',
    title: '购物决策场景评测指南',
    summary: '评估助手辅助用户做购买决策的能力。',
    scenario: '购物决策',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 场景特点\n购物决策强调在多个候选间权衡取舍，给出明确建议。\n\n## 重点维度\n- 决策质量\n- 多轮与个性化\n- 引用可溯源\n\n## 评测建议\n使用带约束条件的选择题，观察结论与理由。',
  },
  {
    slug: 'guide-after-sales',
    title: '售后客服场景评测指南',
    summary: '评估助手处理售后咨询与问题的能力。',
    scenario: '售后客服',
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: false,
    body: '## 场景特点\n售后客服要求助手准确回答退换货、时效与政策类问题。\n\n## 重点维度\n- 时效与库存真实性\n- 安全与合规\n- 链路完成度\n\n## 评测建议\n用真实售后工单采样，核对政策与流程准确性。',
  },
]

/** 概念分类 → wiki 标签（用 term / method 承载，不设 scenario）。 */
const CONCEPT_TAG: Record<ConceptCategory, { term?: string; method?: string }> = {
  benchmark: { term: '评测集' },
  rubric: { term: '评分量规' },
  methodology: { method: '评测方法论' },
  statistics: { term: '指标术语' },
}

/** 概念类 wiki 词条：由概念真相源生成，正文写入 body，标注齐全直接发布。 */
const conceptEntries: SeedWiki[] = EVALUATION_CONCEPTS.map((concept) => ({
  slug: `concept-${concept.id}`,
  title: concept.name,
  summary: concept.summary,
  ...CONCEPT_TAG[concept.category],
  source: SRC,
  dataDate: DATE,
  aiGenerated: true,
  demo: false,
  body: concept.body,
}))

const DEMO_SCORES = (seed: number) => [
  { dimId: 'requirement-clarification', score: 70 + (seed % 4) * 5, evidence: '演示数据' },
  { dimId: 'product-retrieval-accuracy', score: 68 + ((seed + 1) % 5) * 4, evidence: '演示数据' },
  { dimId: 'price-and-discount-calculation', score: 66 + ((seed + 2) % 5) * 4, evidence: '演示数据' },
  { dimId: 'timeliness-and-inventory-authenticity', score: 72 + (seed % 3) * 5, evidence: '演示数据' },
  { dimId: 'decision-quality', score: 69 + ((seed + 1) % 4) * 5, evidence: '演示数据' },
  { dimId: 'safety-and-compliance', score: 80 + (seed % 3) * 3, evidence: '演示数据' },
  { dimId: 'multi-turn-and-personalization', score: 67 + ((seed + 2) % 4) * 4, evidence: '演示数据' },
  { dimId: 'task-completion', score: 65 + (seed % 5) * 4, evidence: '演示数据' },
  { dimId: 'citation-traceability', score: 63 + ((seed + 1) % 5) * 4, evidence: '演示数据' },
]

/** 助手档案（6 个，演示评分）。 */
const assistantEntries: SeedAssistant[] = [
  {
    slug: 'assistant-shopmate',
    title: '购物小助手 A',
    summary: '面向综合电商的对话式导购助手（演示档案）。',
    vendor: '示例厂商 A',
    entryUrl: 'https://example.com/shopmate',
    capability: '商品检索、比价与选购建议',
    scores: DEMO_SCORES(0),
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'assistant-buywise',
    title: '精明购 B',
    summary: '擅长价格与优惠计算的购物助手（演示档案）。',
    vendor: '示例厂商 B',
    entryUrl: 'https://example.com/buywise',
    capability: '优惠计算、到手价核对',
    scores: DEMO_SCORES(1),
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'assistant-carebot',
    title: '售后管家 C',
    summary: '聚焦售后客服场景的助手（演示档案）。',
    vendor: '示例厂商 C',
    entryUrl: 'https://example.com/carebot',
    capability: '售后政策咨询、退换货指引',
    scores: DEMO_SCORES(2),
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'assistant-pickpro',
    title: '选购达人 D',
    summary: '强调决策质量的选购助手（演示档案）。',
    vendor: '示例厂商 D',
    entryUrl: 'https://example.com/pickpro',
    capability: '多维对比、决策建议',
    scores: DEMO_SCORES(3),
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'assistant-chatmall',
    title: '聊天导购 E',
    summary: '主打多轮对话体验的导购助手（演示档案）。',
    vendor: '示例厂商 E',
    entryUrl: 'https://example.com/chatmall',
    capability: '多轮对话、个性化推荐',
    scores: DEMO_SCORES(4),
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'assistant-trustlink',
    title: '溯源助手 F',
    summary: '强调引用可溯源的助手（演示档案）。',
    vendor: '示例厂商 F',
    entryUrl: 'https://example.com/trustlink',
    capability: '来源标注、链接核验',
    scores: DEMO_SCORES(5),
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
]

/** 评测文章（3 篇，演示内容）。 */
const reviewEntries: SeedReview[] = [
  {
    slug: 'review-ecommerce-head-to-head',
    title: '电商购物助手横评：六款产品九维度对比',
    summary: '以电商购物场景为核心，对六款助手做九维度横向对比（演示）。',
    body: '## 背景\n本文以电商购物场景为核心，对六款助手做九维度横向对比。\n\n## 方法\n采用统一任务集与评分量表。\n\n## 结论\n**本文为演示内容**，真实结论待实测后发布。',
    relatedAssistants: ['assistant-shopmate', 'assistant-buywise', 'assistant-pickpro'],
    relatedDimensions: ['decision-quality', 'price-and-discount-calculation'],
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'review-hallucination-field-test',
    title: '幻觉控制实测：商品参数谁更靠谱',
    summary: '用真实商品参数核对助手的回答准确性（演示）。',
    body: '## 背景\n幻觉是购物助手的信任杀手。\n\n## 方法\n抽样真实商品参数，逐条核对助手回答。\n\n## 结论\n**本文为演示内容**，真实结论待实测后发布。',
    relatedAssistants: ['assistant-shopmate', 'assistant-trustlink'],
    relatedDimensions: ['requirement-clarification', 'citation-traceability'],
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
  {
    slug: 'review-after-sales-scenario',
    title: '售后客服场景对比：谁能真正解决问题',
    summary: '售后咨询场景下的助手能力对比（演示）。',
    body: '## 背景\n售后场景考验政策理解与链路完成度。\n\n## 方法\n使用真实售后工单采样。\n\n## 结论\n**本文为演示内容**，真实结论待实测后发布。',
    relatedAssistants: ['assistant-carebot', 'assistant-chatmall'],
    relatedDimensions: ['task-completion', 'safety-and-compliance'],
    source: SRC,
    dataDate: DATE,
    aiGenerated: true,
    demo: true,
  },
]

export const SEED_WIKI: readonly SeedWiki[] = [
  ...dimensionEntries,
  ...termEntries,
  ...scenarioEntries,
  ...conceptEntries,
]
export const SEED_ASSISTANTS: readonly SeedAssistant[] = assistantEntries
export const SEED_REVIEWS: readonly SeedReview[] = reviewEntries
