import { describe, expect, it } from 'vitest'
import { filterWikiEntries, WIKI_SCENARIOS } from '@/lib/wiki-filters'
import type { WikiEntryView } from '@/lib/queries'

function entry(id: string, scenario: string | null, dimId: string | null): WikiEntryView {
  return {
    id,
    type: 'wiki',
    slug: id,
    title: id,
    status: 'published',
    summary: null,
    tags: null,
    source: null,
    dataDate: null,
    aiGenerated: null,
    demo: null,
    dimId,
    method: null,
    scenario,
    term: null,
    body: null,
  }
}

const entries: WikiEntryView[] = [
  entry('a', '电商导购', 'hallucination'),
  entry('b', '电商导购', 'decision-quality'),
  entry('c', '售后客服', 'hallucination'),
  entry('d', '购物决策', 'decision-quality'),
  entry('concept-benchmark-contamination', null, null), // 无 scenario 的概念词条
]

describe('wiki 场景常量', () => {
  it('默认聚焦三个电商场景', () => {
    expect(WIKI_SCENARIOS).toEqual(['电商导购', '购物决策', '售后客服'])
  })
})

describe('wiki 筛选逻辑', () => {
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

  it('按维度筛选', () => {
    expect(filterWikiEntries(entries, undefined, 'hallucination').map((e) => e.id)).toEqual(['a', 'c'])
  })

  it('场景与维度组合筛选', () => {
    expect(filterWikiEntries(entries, '电商导购', 'hallucination').map((e) => e.id)).toEqual(['a'])
  })

  it('多选场景（逗号分隔）筛选', () => {
    expect(
      filterWikiEntries(entries, '电商导购,购物决策').map((e) => e.id).sort(),
    ).toEqual(['a', 'b', 'd'])
  })

  it('无匹配返回空数组', () => {
    expect(filterWikiEntries(entries, '不存在的场景')).toEqual([])
  })
})
