import type { VisualSeries } from './visual-data'

/**
 * 纯静态示例预览数据：仅在已发布助手不足 2 个时用于版式预览。
 * 不导入任何数据库模块、不写入内容表、不进入 sitemap 与官方评分聚合。
 * 使用中性虚构名与固定分值，绝不读取或复刻草稿档案标题与 demo 评分。
 */
export const SAMPLE_PREVIEW_SERIES: readonly VisualSeries[] = Object.freeze([
  Object.freeze({
    label: '示例助手·甲',
    scores: Object.freeze({
      'requirement-clarification': 58,
      'product-retrieval-accuracy': 72,
      'price-and-discount-calculation': 84,
      'timeliness-and-inventory-authenticity': 66,
      'decision-quality': 78,
      'safety-and-compliance': 92,
      'multi-turn-and-personalization': 71,
      'task-completion': 63,
      'citation-traceability': 88,
    }),
  }),
  Object.freeze({
    label: '示例助手·乙',
    scores: Object.freeze({
      'requirement-clarification': 76,
      'product-retrieval-accuracy': 91,
      'price-and-discount-calculation': 68,
      'timeliness-and-inventory-authenticity': 82,
      'decision-quality': 94,
      'safety-and-compliance': 74,
      'multi-turn-and-personalization': 86,
      'task-completion': 79,
      'citation-traceability': 83,
    }),
  }),
  Object.freeze({
    label: '示例助手·丙',
    scores: Object.freeze({
      'requirement-clarification': 64,
      'product-retrieval-accuracy': 77,
      'price-and-discount-calculation': 93,
      'timeliness-and-inventory-authenticity': 59,
      'decision-quality': 70,
      'safety-and-compliance': 88,
      'multi-turn-and-personalization': 62,
      'task-completion': 90,
      'citation-traceability': 75,
    }),
  }),
])
