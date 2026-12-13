/**
 * 评测核心概念单一真相源。
 * 知识库 seed（scripts/seed-data.ts）与首页罗盘/方法论页（ConceptSection）共同消费，
 * 概念名称与摘要只在此处维护，保证定义一致、避免两处漂移。
 * 本文件不得 import React；维度（九维度）定义在 lib/evaluation-dimensions.ts，互不混改。
 */

export type ConceptCategory = 'benchmark' | 'rubric' | 'methodology' | 'statistics'

export interface EvaluationConcept {
  /** kebab-case 稳定标识，用于生成 wiki slug：concept-<id> */
  id: string
  /** 中文显示名，与 seed 的 title、卡片标题同源 */
  name: string
  /** 四大分类之一 */
  category: ConceptCategory
  /** 一句话摘要，与 seed 的 summary、卡片摘要同源 */
  summary: string
  /** 完整正文（markdown），写入 wiki_entries.body，详情页展示全文 */
  body: string
}

/** 四大分类的固定顺序与显示名，供 seed 标签与概念卡片分组渲染。 */
export const CONCEPT_CATEGORIES: readonly { id: ConceptCategory; label: string }[] = [
  { id: 'benchmark', label: '评测集' },
  { id: 'rubric', label: 'Rubrics 评分细则' },
  { id: 'methodology', label: '评测方法论' },
  { id: 'statistics', label: '指标与统计' },
]

export const EVALUATION_CONCEPTS: readonly EvaluationConcept[] = [
  // ── 评测集 benchmark ──────────────────────────────────────────
  {
    id: 'benchmark-composition',
    name: '评测集构成',
    category: 'benchmark',
    summary: '一个评测集由任务样本、期望输出、评分标准与元数据四部分构成。',
    body: '## 定义\n评测集由任务样本、期望输出、评分标准与元数据四部分构成，是评测可复现与可对比的基础。\n\n## 评量口径\n- 每个样本是否有明确任务描述与可核对的期望结果\n- 是否附带难度、场景、来源等元数据以便分层分析\n- 评分标准是否与九维度口径对齐\n\n## 注意\n缺少元数据会使结果无法分层定位短板。',
  },
  {
    id: 'benchmark-representativeness',
    name: '评测集代表性',
    category: 'benchmark',
    summary: '样本分布需覆盖真实用户场景与难度梯度，避免以偏概全。',
    body: '## 定义\n代表性指评测集的场景、难度与用户分布是否贴近真实使用场景，使结论可外推。\n\n## 评量口径\n- 场景覆盖是否包含高频与长尾需求\n- 难度是否形成梯度而非集中于单一水平\n- 抽样是否与真实流量分布对齐\n\n## 注意\n只覆盖简单场景的评测集会系统性高估助手能力。',
  },
  {
    id: 'benchmark-contamination',
    name: '数据污染（Contamination）',
    category: 'benchmark',
    summary: '评测题进入模型训练数据会导致分数虚高，需去重与动态更新。',
    body: '## 定义\n数据污染指评测样本泄露进模型训练数据，使模型「记住答案」而非真正具备能力，导致分数虚高。\n\n## 评量口径\n- 是否与公开题库/训练集做过去重检测\n- 是否采用动态更新的新题降低记忆风险\n- 高分样本是否可追溯到具体题目来源\n\n## 注意\n污染会让横向对比失去意义，发布结论前必须排查。',
  },

  // ── Rubrics 评分细则 rubric ────────────────────────────────────
  {
    id: 'rubric-definition',
    name: '评分量规（Rubric）',
    category: 'rubric',
    summary: '把主观质量判断结构化为可复现的分档评分标准。',
    body: '## 定义\n评分量规是把「回答质量」这类主观判断拆解为可观察、可复现的分档标准，使不同评分者得出一致结论。\n\n## 评量口径\n- 是否明确列出评分维度与考察点\n- 是否给出分值范围与各档边界\n- 是否为评分者提供可直接对照的判据\n\n## 注意\n量规越具体，评分一致性越高，但需避免过度细化损害可读性。',
  },
  {
    id: 'rubric-level-descriptors',
    name: '等级描述',
    category: 'rubric',
    summary: '每个分值档位配可观察的行为锚点，减少评分者主观差异。',
    body: '## 定义\n等级描述为量规的每个分值档位给出具体、可观察的行为锚点（anchor），让评分者对「这一档长什么样」形成共识。\n\n## 评量口径\n- 各档描述是否互斥且覆盖完整\n- 是否用真实回答片段作为锚点示例\n- 相邻档位差异是否可分辨\n\n## 注意\n缺少锚点时，同一回答在不同评分者手中可能相差数档。',
  },
  {
    id: 'rubric-vs-criteria',
    name: '量规与评分口径的关系',
    category: 'rubric',
    summary: '口径定义「评什么」，量规规定「每档长什么样」，二者配套使用。',
    body: '## 定义\n评分口径回答「评什么、怎么算分」，评分量规回答「每个分值档位的具体表现」，二者是同一评分体系的不同抽象层。\n\n## 评量口径\n- 口径是否落到九维度中的具体维度\n- 量规是否与口径逐条对应而非另起炉灶\n- 打分证据是否可同时支撑口径与量规判定\n\n## 注意\n只写口径不写量规，会导致打分尺度因人而异；二者必须同源维护。',
  },

  // ── 评测方法论 methodology ─────────────────────────────────────
  {
    id: 'method-human-vs-auto',
    name: '人工评测 vs 自动评测',
    category: 'methodology',
    summary: '人工评测可信但昂贵，自动评测可规模化但需与人工校准。',
    body: '## 定义\n人工评测由评分者按量规打分，可信度高但成本大；自动评测用程序或模型打分，可规模化但需校准。\n\n## 评量口径\n- 关键结论是否有人工复核\n- 自动指标是否与人工评分做过一致性检验\n- 成本、覆盖规模与可信度之间是否取得平衡\n\n## 注意\n实践中通常采用自动初筛 + 人工复核的混合方案。',
  },
  {
    id: 'method-ab-blind-test',
    name: 'A/B 盲测',
    category: 'methodology',
    summary: '隐去系统身份并随机呈现顺序，避免品牌与位置偏差。',
    body: '## 定义\nA/B 盲测指评分者在不知道回答来自哪个系统的情况下，对匿名、随机排序的回答打分，以消除品牌偏好与位置偏差。\n\n## 评量口径\n- 是否隐藏系统名称与可识别特征\n- 呈现顺序是否随机化并平衡\n- 评分者是否与被测系统无利益关联\n\n## 注意\n非盲测会系统性偏向知名系统，使对比结果失真。',
  },
  {
    id: 'method-llm-as-judge',
    name: 'LLM-as-Judge',
    category: 'methodology',
    summary: '用大模型按量规打分，需与人工交叉校准并防范偏好偏差。',
    body: '## 定义\nLLM-as-Judge 指用大模型充当评分者，依照明确量规对待测回答打分，兼具一定可解释性与规模化能力。\n\n## 评量口径\n- 量规与判据是否足够明确、可操作\n- 是否与人工评分做过一致性与偏差检验\n- 是否防范位置偏好、冗长偏好等系统性偏差\n\n## 注意\nLLM 打分不能替代人工校准，高风险结论须人工复核。',
  },
  {
    id: 'method-score-calibration',
    name: '打分校准',
    category: 'methodology',
    summary: '用标注样本统一评分者尺度，使不同批次分数可比。',
    body: '## 定义\n打分校准指用一组带标准答案的标注样本统一评分者（人或模型）的打分尺度，使跨评分者、跨批次的分数具有可比性。\n\n## 评量口径\n- 是否设置校准集并在正式评分前打分对齐\n- 评分者一致性指标（如一致率/相关系数）是否达标\n- 漂移超阈值时是否重新校准\n\n## 注意\n未经校准的分数不可直接相加或跨批次比较。',
  },

  // ── 指标与统计 statistics ──────────────────────────────────────
  {
    id: 'stat-confidence-interval',
    name: '置信区间',
    category: 'statistics',
    summary: '分数应带区间而非单点，反映样本估计的不确定性。',
    body: '## 定义\n置信区间给出总体分数可能落入的范围，量化由抽样带来的不确定性，比单点分数更能反映结论可靠度。\n\n## 评量口径\n- 是否报告区间而非仅报平均分\n- 区间宽度是否与样本量、方差相匹配\n- 对比结论是否考虑区间重叠\n\n## 注意\n区间很宽时，「谁更好」的结论并不成立。',
  },
  {
    id: 'stat-sample-size',
    name: '样本量',
    category: 'statistics',
    summary: '样本量决定结论稳定性，过小则波动大、不足以区分差异。',
    body: '## 定义\n样本量指参与评测的任务或回答数量，直接影响分数估计的稳定性与可检验的最小差异。\n\n## 评量口径\n- 样本量是否覆盖各场景与难度分层\n- 是否说明样本量对区间宽度的影响\n- 小样本结论是否标注为初步/参考\n\n## 注意\n样本过小时，单次波动即可改变排名，不宜下强结论。',
  },
  {
    id: 'stat-significance',
    name: '显著性',
    category: 'statistics',
    summary: '差异需经显著性检验，避免把随机波动当成真实提升。',
    body: '## 定义\n显著性检验用于判断两系统分数差异是否超出随机波动范围，防止把偶然波动误读为真实能力提升。\n\n## 评量口径\n- 是否说明所用检验方法与显著性水平\n- 是否同时报告效应量而不仅看 p 值\n- 多次对比是否控制多重检验带来的假阳性\n\n## 注意\n统计显著不等于业务显著，仍需结合幅度判断价值。',
  },
  {
    id: 'stat-weighted-total',
    name: '加权总分',
    category: 'statistics',
    summary: '多维度汇总需明确权重与依据，避免掩盖单维短板。',
    body: '## 定义\n加权总分把九维度分数按权重汇总为一个综合分，权重分配应公开、可解释，并与评测目标一致。\n\n## 评量口径\n- 权重来源是否与业务优先级一致并公开\n- 是否同时展示各维度分以防短板被掩盖\n- 权重敏感性是否做过检验\n\n## 注意\n单一总分易掩盖安全/合规等关键维度的低分，须配合维度分一起解读。',
  },
]

/** 按四大分类分组，返回每组概念数组；顺序由 CONCEPT_CATEGORIES 决定。 */
export function groupByCategory(): Record<ConceptCategory, EvaluationConcept[]> {
  const grouped = Object.fromEntries(
    CONCEPT_CATEGORIES.map((c) => [c.id, [] as EvaluationConcept[]]),
  ) as Record<ConceptCategory, EvaluationConcept[]>
  for (const concept of EVALUATION_CONCEPTS) {
    grouped[concept.category].push(concept)
  }
  return grouped
}
