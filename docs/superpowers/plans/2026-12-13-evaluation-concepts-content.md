---
archived-with: 2026-12-14-evaluation-concepts-content
status: final
---
﻿---
change: evaluation-concepts-content
design-doc: docs/superpowers/specs/2026-12-13-evaluation-concepts-content-design.md
base-ref: 473bb792254cd3346ef638c95e5acf361db5658f
---

# 评测概念内容补充 Implementation Plan

> **给实现者（agentic worker）：** 建议按任务逐个实施，每一步用 checkbox (`- [ ]`) 跟踪，每个 Task 完成后提交一次（commit message 用简体中文）。
> 本计划基于 base-ref `473bb792254cd3346ef638c95e5acf361db5658f`，覆盖 `openspec/changes/evaluation-concepts-content/tasks.md` 的 6 组 15 项任务。
> 需求事实源为 `openspec/changes/evaluation-concepts-content/specs/` 下的三个 delta spec；技术决策见 design doc。

**Goal:** 把评测核心概念（评测集 / Rubrics / 评测方法论 / 指标统计）建立为共享单一真相源，写入知识库 seed 并在 `/wiki` 默认可见，同时在首页罗盘与方法论页以同源卡片展示。

**Architecture:**
```
lib/evaluation-concepts.ts（新增，单一真相源）
  EvaluationConcept { id, name, category, summary, body }
  category ∈ { benchmark, rubric, methodology, statistics }（每类 ≥2）
  导出 EVALUATION_CONCEPTS / CONCEPT_CATEGORIES / groupByCategory()
        ├─→ scripts/seed-data.ts → concept-<id> wiki 词条 → db:seed → /wiki/[slug] 全文+AI 标识
        ├─→ app/wiki/wiki-browser.tsx：默认 scenario=''（「全部」）→ 概念词条默认可见
        └─→ components/content/concept-section.tsx → 首页 app/page.tsx + 方法论页（同源）
```

**Tech Stack:** Next.js 15.5.28 App Router / React 19 / TypeScript strict / Tailwind CSS 3.4 / Vitest 2 + `renderToStaticMarkup` / Drizzle ORM + better-sqlite3 / npm scripts。

## Global Constraints

1. 不修改数据库 schema、不修改 `EVALUATION_DIMENSIONS` 九维度定义、不修改审核后台流程（Non-Goals）。
2. 不引入新外部依赖；不扩展助手档案 / 评测文章内容。
3. TypeScript strict，禁止 `any`；所有注释、文档、commit message 用简体中文。
4. `lib/` 不得 import React；`components/` 不得直接访问数据库。
5. 概念的名称与摘要只有一处定义（`lib/evaluation-concepts.ts`）：seed 的 `title`/`summary` 与卡片都直接读同一常量，禁止另行硬编码（对齐 delta spec「概念定义同源」）。
6. 概念词条无 `scenario` 字段（不塞场景标签，语义错误）；可见性由 `/wiki` 默认「全部」视图保证。
7. 概念词条标注齐全：`demo=false` + `aiGenerated=true` + `dataDate` + `source`，使 `shouldAutoPublish()` 返回 `true`。
8. seed 保持固定 slug + `onConflictDoNothing()` 幂等；本次为初始补充，无存量 `concept-*` 冲突。
9. 概念 id 用 kebab-case，slug 统一 `concept-<id>`，与现有 `term-*` / `dim-*` / `scenario-*` 全局不冲突。
10. TDD：含测试的 Task 先写失败测试（红）→ 实现（绿）→ 确认全绿。测试命令 `npm test -- <相对路径>`（vitest include `tests/**/*.test.ts(x)`，别名 `@` → 项目根）。

---

## File Structure（本次变更）

| 路径 | 动作 | 职责 |
|---|---|---|
| `lib/evaluation-concepts.ts` | 新建 | 概念类型、四类枚举、14 个概念常量、`groupByCategory()` |
| `tests/lib/evaluation-concepts.test.ts` | 新建 | 四类齐备 / id 唯一 / 字段完整 / 分组正确 |
| `scripts/seed-data.ts` | 修改 | 新增 `conceptEntries`，并入 `SEED_WIKI` |
| `tests/scripts/seed-data.test.ts` | 修改 | 断言概念词条存在、标注齐全、可发布、同源 |
| `app/wiki/wiki-browser.tsx` | 修改 | 默认 `scenario=''`（「全部」tab 默认选中） |
| `tests/lib/wiki-filters.test.ts` | 修改 | 空场景返回全部（含无 scenario 的概念词条） |
| `components/content/concept-section.tsx` | 新建 | 四类分组 + 紧凑卡片网格，链接 `/wiki/concept-<id>` |
| `app/page.tsx` | 修改 | 九维度区之后渲染 `<ConceptSection />` |
| `app/methodology/page.tsx` | 修改 | 九维度列表之后渲染 `<ConceptSection />` |
| `tests/components/concept-section.test.tsx` | 新建 | 四类分组、链接正确、与真相源一致、顺序一致 |
| `data/totalkai.db` | 运行时生成 | `db:migrate` + `db:seed` 写入概念词条（published） |

## 任务依赖与并行

```
Task 1（真相源）→ Task 2（seed）/ Task 3（筛选）/ Task 4（组件+页面）【三者可并行】
Task 2 + Task 4 完成 → Task 5（数据落地+HTTP 冒烟）
全部完成 → Task 6（全量验证）
```

---

## Task 1: 评测概念单一真相源（tasks.md 1.1 / 1.2 / 1.3）

**目标：** 建立 `lib/evaluation-concepts.ts`，定义类型、四类分类与 14 个概念内容，并单元测试锁定结构。

**对应 delta spec 场景：** `evaluation-concepts` →「四类概念齐备」「概念定义同源」。

**Files:**
- Create: `d:/vip/AI/code/totalkai/lib/evaluation-concepts.ts`
- Create: `d:/vip/AI/code/totalkai/tests/lib/evaluation-concepts.test.ts`

**依赖：** 无（起始任务）。参照 `lib/evaluation-dimensions.ts` 常量结构风格。

**Interfaces:**
- Produces: `EvaluationConcept`, `ConceptCategory`, `CONCEPT_CATEGORIES`, `EVALUATION_CONCEPTS`, `groupByCategory()` —— 供 Task 2/4 消费。

- [x] **Step 1: 写失败测试（1.3）** 创建 `tests/lib/evaluation-concepts.test.ts`：

```ts
import { describe, expect, it } from 'vitest'
import {
  CONCEPT_CATEGORIES,
  EVALUATION_CONCEPTS,
  groupByCategory,
  type ConceptCategory,
} from '@/lib/evaluation-concepts'

const CATEGORY_IDS: ConceptCategory[] = ['benchmark', 'rubric', 'methodology', 'statistics']

describe('评测概念单一真相源', () => {
  it('四类分类齐备且顺序稳定', () => {
    expect(CONCEPT_CATEGORIES.map((c) => c.id)).toEqual(CATEGORY_IDS)
  })

  it('四类概念齐备：每类至少 2 个概念', () => {
    const grouped = groupByCategory()
    for (const id of CATEGORY_IDS) {
      expect(grouped[id].length).toBeGreaterThanOrEqual(2)
    }
  })

  it('分组结果覆盖全部概念且不丢不重', () => {
    const grouped = groupByCategory()
    const flat = CATEGORY_IDS.flatMap((id) => grouped[id])
    expect(flat).toHaveLength(EVALUATION_CONCEPTS.length)
    expect(new Set(flat.map((c) => c.id)).size).toBe(EVALUATION_CONCEPTS.length)
  })

  it('概念 id 唯一且为 kebab-case', () => {
    const ids = EVALUATION_CONCEPTS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/)
  })

  it('每个概念字段完整：name/summary/body 非空、category 合法', () => {
    for (const c of EVALUATION_CONCEPTS) {
      expect(c.name.length).toBeGreaterThan(0)
      expect(c.summary.length).toBeGreaterThan(0)
      expect(c.body.length).toBeGreaterThan(0)
      expect(CATEGORY_IDS).toContain(c.category)
      expect(c.body).toContain('## 定义')
      expect(c.body).toContain('## 评量口径')
    }
  })
})
```

- [x] **Step 2: 运行确认失败** `npm test -- tests/lib/evaluation-concepts.test.ts` → FAIL（模块不存在）。

- [x] **Step 3: 实现（1.1 + 1.2）** 创建 `lib/evaluation-concepts.ts`：

```ts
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
```

- [x] **Step 4: 运行确认通过** `npm test -- tests/lib/evaluation-concepts.test.ts` → PASS。

- [x] **Step 5: Commit** `git add lib/evaluation-concepts.ts tests/lib/evaluation-concepts.test.ts && git commit -m "新增评测概念单一真相源与单元测试"`

---

## Task 2: 知识库概念词条 seed（tasks.md 2.1 / 2.2）

**目标：** 基于概念真相源生成 `concept-*` wiki 词条并并入 `SEED_WIKI`，标注齐全可直接发布。

**对应 delta spec 场景：** `evaluation-concepts` →「概念定义同源」「概念词条直接发布」「概念词条可定位详情」。

**Files:**
- Modify: `d:/vip/AI/code/totalkai/scripts/seed-data.ts`
- Modify: `d:/vip/AI/code/totalkai/tests/scripts/seed-data.test.ts`

**依赖：** Task 1。与 Task 3、Task 4 可并行。

**Interfaces:**
- Consumes: `EVALUATION_CONCEPTS`, `ConceptCategory` from `lib/evaluation-concepts`。

- [x] **Step 1: 写失败测试（2.2）** 在 `tests/scripts/seed-data.test.ts` 顶部加 `import { EVALUATION_CONCEPTS } from '@/lib/evaluation-concepts'`，在 describe 内新增（并把原 `expect(SEED_WIKI).toHaveLength(18)` 改为动态值 `18 + EVALUATION_CONCEPTS.length`）：

```ts
it('包含全部 seed wiki（18 条原有 + 概念词条）', () => {
  expect(SEED_WIKI).toHaveLength(18 + EVALUATION_CONCEPTS.length)
})

it('概念词条存在且 slug 为 concept-<id>', () => {
  const concepts = SEED_WIKI.filter((w) => w.slug.startsWith('concept-'))
  expect(concepts).toHaveLength(EVALUATION_CONCEPTS.length)
  const expected = EVALUATION_CONCEPTS.map((c) => `concept-${c.id}`)
  expect(concepts.map((w) => w.slug).sort()).toEqual(expected.sort())
})

it('概念词条与真相源同源：title/summary/body 一致', () => {
  for (const c of EVALUATION_CONCEPTS) {
    const w = SEED_WIKI.find((x) => x.slug === `concept-${c.id}`)
    expect(w).toBeDefined()
    expect(w!.title).toBe(c.name)
    expect(w!.summary).toBe(c.summary)
    expect(w!.body).toBe(c.body)
  }
})

it('概念词条标注齐全且可直接发布', () => {
  const concepts = SEED_WIKI.filter((w) => w.slug.startsWith('concept-'))
  for (const w of concepts) {
    expect(w.demo).toBe(false)
    expect(w.aiGenerated).toBe(true)
    expect(w.dataDate).toBeGreaterThan(0)
    expect(w.source).toBeTruthy()
    expect(w.body).toContain('## 定义')
    expect(w.body).toContain('## 评量口径')
    expect(shouldAutoPublish(w)).toBe(true)
  }
})

it('概念词条不带 scenario 标签（由默认「全部」视图保证可见）', () => {
  const concepts = SEED_WIKI.filter((w) => w.slug.startsWith('concept-'))
  for (const w of concepts) expect(w.scenario).toBeUndefined()
})
```

- [x] **Step 2: 运行确认失败** `npm test -- tests/scripts/seed-data.test.ts` → FAIL（概念词条未生成）。

- [x] **Step 3: 实现（2.1）** 在 `scripts/seed-data.ts` 顶部加 `import { EVALUATION_CONCEPTS, type ConceptCategory } from '../lib/evaluation-concepts'`；在 `SEED_WIKI` 定义前新增：

```ts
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
```

并把 `SEED_WIKI` 汇总改为：

```ts
export const SEED_WIKI: readonly SeedWiki[] = [
  ...dimensionEntries,
  ...termEntries,
  ...scenarioEntries,
  ...conceptEntries,
]
```

> `scripts/seed-content.ts` 无需修改——它遍历 `SEED_WIKI`，按 `w.term`/`w.method`/`w.body` 写入 wikiEntries，`scenario` undefined 写 null，`statusFor()` 经 `shouldAutoPublish()` 得到 published；详情页 `EvidenceCard` 读 `source`/`dataDate`/`aiGenerated` 显示标识。

- [x] **Step 4: 运行确认通过** `npm test -- tests/scripts/seed-data.test.ts` → PASS。

- [x] **Step 5: Commit** `git add scripts/seed-data.ts tests/scripts/seed-data.test.ts && git commit -m "知识库 seed 接入评测概念真相源"`

---

## Task 3: 修复知识库默认筛选（tasks.md 3.1 / 3.2）

**目标：** `/wiki` 默认「全部」视图、不按单一场景过滤，使无 scenario 的概念词条默认可见，保留场景/维度筛选。

**对应 delta spec 场景：** `evaluation-knowledge-base` →「访问知识库列表」「按场景筛选」「按维度筛选」。

**Files:**
- Modify: `d:/vip/AI/code/totalkai/app/wiki/wiki-browser.tsx`
- Modify: `d:/vip/AI/code/totalkai/tests/lib/wiki-filters.test.ts`

**依赖：** 无（可与 Task 2、Task 4 并行）。

> **实现注记（避免误改）：** 现有 `wiki-browser.tsx` 第 31–42 行已有「全部场景」按钮（点击 `setScenario('')`）；`WIKI_SCENARIOS`（`lib/wiki-filters.ts:4`）仅含 3 个真实场景。缺陷只在第 17 行默认值 `initialDimension ? '' : '电商导购'`。**3.1 实质是把默认 state 改为 `''`**，让现有「全部场景」按钮默认选中。**不要**往 `WIKI_SCENARIOS` 塞 `'全部'`（会产生重复 tab、使过滤返回空、破坏既有断言）。

- [x] **Step 1: 写失败测试（3.2）** 在 `tests/lib/wiki-filters.test.ts` 的 `entries` 数组新增一个无场景词条 `entry('concept-benchmark-contamination', null, null)`，新增/调整用例（原「无筛选返回全部」期望数组同步加入该 id）：

```ts
it('空场景（默认「全部」）返回全部，含无 scenario 的概念词条', () => {
  expect(filterWikiEntries(entries, '').map((e) => e.id)).toEqual([
    'a', 'b', 'c', 'd', 'concept-benchmark-contamination',
  ])
  expect(filterWikiEntries(entries, undefined).map((e) => e.id)).toContain(
    'concept-benchmark-contamination',
  )
})

it('按场景筛选时概念词条（无 scenario）不出现', () => {
  expect(filterWikiEntries(entries, '售后客服').map((e) => e.id)).toEqual(['c'])
})
```

> `filterWikiEntries(entries, '')` 当前已返回全部（空串被 `filter(Boolean)` 去掉），此测试锁定行为契约；默认值修复在 3.1。

- [x] **Step 2: 运行测试** `npm test -- tests/lib/wiki-filters.test.ts` → 更新断言后应全绿。

- [x] **Step 3: 实现（3.1）** 修改 `app/wiki/wiki-browser.tsx` 第 17 行：

```diff
-  const [scenario, setScenario] = useState<string>(initialDimension ? '' : '电商导购')
+  // 默认「全部」：scenario='' 不过滤，使无场景标签的概念词条在默认视图可见
+  const [scenario, setScenario] = useState<string>('')
```

`initialDimension` 仍用于维度下拉初值（第 18 行不变）；「全部场景」按钮、场景 tab、维度筛选均保持不变。

- [x] **Step 4: 验证** `npm test -- tests/lib/wiki-filters.test.ts` 全绿；`npm run typecheck` 通过。

- [x] **Step 5: Commit** `git add app/wiki/wiki-browser.tsx tests/lib/wiki-filters.test.ts && git commit -m "修复知识库默认筛选使概念词条可见"`

---

## Task 4: 罗盘与方法论页概念展示（tasks.md 4.1 / 4.2 / 4.3 / 4.4）

**目标：** 新增同源可复用 `ConceptSection` 组件，在首页罗盘与方法论页九维度之后各渲染一处。

**对应 delta spec 场景：** `evaluation-concepts` →「罗盘可见核心概念」「概念卡片链接知识库」「概念定义同源」；`evaluation-transparency` →「访问方法总纲」「口径与首页一致」「核心概念与首页一致」。

**Files:**
- Create: `d:/vip/AI/code/totalkai/components/content/concept-section.tsx`
- Create: `d:/vip/AI/code/totalkai/tests/components/concept-section.test.tsx`
- Modify: `d:/vip/AI/code/totalkai/app/page.tsx`
- Modify: `d:/vip/AI/code/totalkai/app/methodology/page.tsx`

**依赖：** Task 1（概念常量）。与 Task 2、Task 3 可并行；组内 4.2 与 4.3 在 4.1 后可并行。

**Interfaces:**
- Consumes: `CONCEPT_CATEGORIES`, `groupByCategory()` from `lib/evaluation-concepts`。

- [x] **Step 1: 写失败测试（4.4）** 创建 `tests/components/concept-section.test.tsx`（沿用 `renderToStaticMarkup` 风格）：

```tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ConceptSection } from '@/components/content/concept-section'
import {
  CONCEPT_CATEGORIES,
  EVALUATION_CONCEPTS,
  groupByCategory,
} from '@/lib/evaluation-concepts'

describe('ConceptSection 核心概念区块', () => {
  it('按四类分组渲染分类标题', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    for (const cat of CONCEPT_CATEGORIES) expect(html).toContain(cat.label)
  })

  it('每个概念渲染名称与摘要，且来自同一真相源', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    for (const c of EVALUATION_CONCEPTS) {
      expect(html).toContain(c.name)
      expect(html).toContain(c.summary)
    }
  })

  it('卡片链接到对应 /wiki/concept-<id> 详情', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    for (const c of EVALUATION_CONCEPTS) {
      expect(html).toContain(`href="/wiki/concept-${c.id}"`)
    }
  })

  it('分组与顺序同源：分类顺序与组内顺序与 groupByCategory 一致', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    const grouped = groupByCategory()
    const flat = CONCEPT_CATEGORIES.flatMap((cat) => grouped[cat.id])
    for (let i = 1; i < flat.length; i++) {
      expect(html.indexOf(flat[i - 1].name)).toBeLessThan(html.indexOf(flat[i].name))
    }
  })
})
```

> 若 `next/link` 在 vitest node 环境报错，在文件顶部加 `vi.mock('next/link', () => ({ default: ({ href, children }: any) => <a href={href}>{children}</a> }))`；组件实现仍用 `next/link`。

- [x] **Step 2: 运行确认失败** `npm test -- tests/components/concept-section.test.tsx` → FAIL（组件不存在）。

- [x] **Step 3: 实现组件（4.1）** 创建 `components/content/concept-section.tsx`（server component）：

```tsx
import Link from 'next/link'
import {
  CONCEPT_CATEGORIES,
  groupByCategory,
} from '@/lib/evaluation-concepts'

/** 核心概念区块：按四类分组的紧凑卡片（名称 + 摘要），链接到知识库词条。
 *  首页罗盘与方法论页共用此组件，保证概念名称/分类/顺序同源一致。 */
export function ConceptSection() {
  const grouped = groupByCategory()
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">核心概念</h2>
        <p className="mt-2 text-sm text-slate-600">
          评测集、评分量规、评测方法论与指标统计的核心定义，点击可查看完整词条。
        </p>
      </div>
      {CONCEPT_CATEGORIES.map((cat) => (
        <div key={cat.id}>
          <h3 className="text-sm font-medium uppercase tracking-wide text-slate-500">{cat.label}</h3>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {grouped[cat.id].map((concept) => (
              <li
                key={concept.id}
                className="rounded-md border border-slate-200 px-3 py-2 transition-colors hover:border-slate-300"
              >
                <Link
                  href={`/wiki/concept-${concept.id}`}
                  className="text-sm font-semibold text-slate-900 hover:underline"
                >
                  {concept.name}
                </Link>
                <p className="mt-1 text-xs leading-5 text-slate-600">{concept.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
```

- [x] **Step 4: 运行确认通过** `npm test -- tests/components/concept-section.test.tsx` → PASS。

- [x] **Step 5: 首页接入（4.2）** 修改 `app/page.tsx`：加 `import { ConceptSection } from '@/components/content/concept-section'`，在九维度 `</section>` 之后、「最新内容」`<section>` 之前插入 `<ConceptSection />`。

- [x] **Step 6: 方法论页接入（4.3）** 修改 `app/methodology/page.tsx`：加同名 import，在九维度 `</ol>` 之后、`</div>` 之前插入 `<ConceptSection />`。

- [x] **Step 7: 验证** `npm run typecheck` 通过；`npm test -- tests/components/concept-section.test.tsx` 全绿。

- [x] **Step 8: Commit** `git add components/content/concept-section.tsx tests/components/concept-section.test.tsx app/page.tsx app/methodology/page.tsx && git commit -m "首页与方法论页展示同源核心概念区块"`

---

## Task 5: 数据落地与前台可见（tasks.md 5.1 / 5.2）

**目标：** 将概念词条写入本地库并确认 published，HTTP 冒烟验证 `/wiki`、详情页、首页与方法论页。

**对应 delta spec 场景：** 全部 4 个 capability scenario 的运行时验证。

**Files：** 运行时数据 `data/totalkai.db`；不新增/修改源码。

**依赖：** Task 2 + Task 4 完成。

- [x] **Step 1: 数据落地（5.1）** 在项目根执行 `npm run db:migrate`、`npm run db:seed`。确认概念词条状态为 published：

```bash
npx tsx -e "import { getDb } from './lib/db/client'; const rows = getDb().prepare(\"select slug, status from content_items where slug like 'concept-%' order by slug\").all() as {slug:string,status:string}[]; console.log(rows.length, rows.every(r => r.status === 'published'), rows.slice(0,3))"
```

判定：计数 14、`every(...)` 为 `true`、slug 以 `concept-` 开头。

- [x] **Step 2: HTTP 冒烟（5.2）** `npm run build` 后启动服务（`npm run start` 或 standalone），另开终端用 `curl.exe`（PowerShell 避免 alias）：

```powershell
curl.exe -s http://localhost:3000/wiki | Select-String "评测集构成|数据污染|评分量规"
curl.exe -s -o NUL -w "%{http_code}`n" http://localhost:3000/wiki/concept-benchmark-contamination
curl.exe -s http://localhost:3000/wiki/concept-benchmark-contamination | Select-String "定义|评量口径|AI 生成|数据日期"
curl.exe -s http://localhost:3000/ | Select-String "核心概念|评测集构成|置信区间"
curl.exe -s http://localhost:3000/methodology | Select-String "核心概念|评测集构成|置信区间"
```

判定：`/wiki` 默认 HTML 含概念标题；详情页 200 含正文与 AI 标识；`/` 与 `/methodology` 含「核心概念」及相同概念名称。

- [x] **Step 3: 记录验证结果** 在 tasks.md 记录冒烟通过（无需代码提交；若需持久化，写入验证报告草稿）。

---

## Task 6: 全量验证（tasks.md 6.1 / 6.2）

**目标：** lint / typecheck / 全测试 / build 全绿，并通过 OpenSpec 校验。

**Files：** 无（验证任务）。

**依赖：** Task 1–5 全部完成。

- [x] **Step 1: 全量质量门禁（6.1）** 依次执行，全部退出码 0：

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

`npm test` 应覆盖新增/扩展的 4 个测试文件 + 全部既有测试。若 lint 报未使用变量，检查 `wiki-browser.tsx`（`initialDimension` 保留用于维度初值，不删）。

- [x] **Step 2: OpenSpec 校验（6.2）** `npx openspec validate evaluation-concepts-content --strict` → 通过（三个 delta spec 结构合规、场景格式正确）。

- [x] **Step 3: Commit** `git commit -m "全量验证通过（lint/typecheck/test/build/openspec）"`（若验证产生持久产物）。

---

## 验收对照表（delta spec 场景 → 验证任务）

| delta spec | Scenario | 覆盖任务 | 验证方式 |
|---|---|---|---|
| evaluation-concepts | 四类概念齐备 | 1.1/1.2/1.3 | `evaluation-concepts.test.ts` |
| evaluation-concepts | 概念定义同源 | 2.1/2.2 + 4.1/4.4 | seed 同源断言 + 组件同源断言 |
| evaluation-concepts | 概念词条直接发布 | 2.1/2.2 + 5.1 | `shouldAutoPublish` 断言 + DB 状态查询 |
| evaluation-concepts | 概念词条可定位详情 | 2.1 + 5.2 | `/wiki/concept-*` 200 + 正文/AI 标识 |
| evaluation-concepts | 罗盘可见核心概念 | 4.1/4.2/4.4 + 5.2 | 组件测试 + 首页冒烟 |
| evaluation-concepts | 概念卡片链接知识库 | 4.1/4.4 + 5.2 | `href` 断言 + 跳转目标 |
| evaluation-concepts | 方法论页概念与首页一致 | 4.3/4.4 + 5.2 | 顺序同源断言 + 两页冒烟 |
| evaluation-knowledge-base | 访问知识库列表（默认全部含概念） | 3.1/3.2 + 5.2 | 空场景筛选测试 + `/wiki` 冒烟 |
| evaluation-knowledge-base | 按场景/维度筛选 | 3.1/3.2 | `wiki-filters.test.ts` 回归断言 |
| evaluation-transparency | 访问方法总纲 | 4.3 + 5.2 | `/methodology` 含九维度 + 核心概念 |
| evaluation-transparency | 口径与首页一致 | 4.3 | 九维度常量同源（既有实现未改） |
| evaluation-transparency | 核心概念与首页一致 | 4.1/4.3/4.4 | 同源组件 + 顺序断言 |

## 回滚方案

概念为新增内容，回滚成本低：
1. 删除 `lib/evaluation-concepts.ts`、`components/content/concept-section.tsx` 及 3 个测试文件；
2. 还原 `scripts/seed-data.ts` / `tests/scripts/seed-data.test.ts` / `app/wiki/wiki-browser.tsx` / `app/page.tsx` / `app/methodology/page.tsx` / `tests/lib/wiki-filters.test.ts`；
3. 如需清理 DB：`delete from content_items where slug like 'concept-%'`（级联清理 wiki_entries 后重跑 seed 校验既有 18 条不受影响）；
4. 不触及 schema、九维度定义与审核后台，无需迁移回滚。

## 已知风险与处置

- **[概念更新需重跑 seed]** seed 按 slug 幂等，已存在 slug 跳过；本次初始补充无冲突；后续概念正文变更需评估强制更新策略（删除旧 slug 后重跑）。
- **[首页信息密度]** 概念区块置于九维度之后、卡片仅名称+摘要；如发现过长可调整网格列数/收紧 padding，不影响同源逻辑与测试。
- **[`next/link` 在 vitest node 环境 SSR]** 已给出 mock 备选；组件实现保持 `next/link`，不影响生产导航。
