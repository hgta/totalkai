## 1. 可视化组件族（零新依赖）

- [x] 1.1 新增 `components/visuals/dimension-radar.tsx`：基于 `EVALUATION_DIMENSIONS` 的九维度 SVG 雷达/条形图，含 `<title>` 与数值列表等价物
- [ ] 1.2 新增 `components/visuals/score-matrix.tsx`：带色阶、最优项高亮与数值文本的对比矩阵，移动端首列固定、其余可横向滚动
- [ ] 1.3 新增 `components/visuals/ranking-card.tsx` 与 `components/visuals/dimension-map.tsx`：榜单卡片与维度关系图谱
- [ ] 1.4 新增 `components/visuals/data-story-card.tsx`：封面图 + 数据指标 + 摘要的图文叙事卡

## 2. 示例预览与草稿隔离

- [ ] 2.1 新增 `lib/sample-preview.ts` 静态示例数据，仅在已发布助手不足 2 个时供版式预览，不写入任何内容表
- [ ] 2.2 所有示例位强制渲染「示例预览 · 非真实评测结论」徽标并链接 `/about`，不进入 sitemap 与官方评分聚合
- [ ] 2.3 补充测试：草稿助手/评分存在时前台可视化不读取其标题与分数，发布后自动切换到真实数据

## 3. 页面接入

- [ ] 3.1 重构 `components/content/compare-table.tsx` 与 `app/compare/page.tsx`，接入可视化矩阵与示例预览
- [ ] 3.2 升级 `app/page.tsx`：基于 32 条已发布 wiki 构建分类图谱、维度可视化与精选图文数据故事卡
- [ ] 3.3 升级 `app/methodology/page.tsx` 与 `components/content/concept-section.tsx`：维度口径图形化呈现，保持与首页同源
- [ ] 3.4 升级 `app/assistants/page.tsx` 与 `[slug]/page.tsx` 的展示容器，使发布后无需改版式即可显示雷达与榜单

## 4. 验证与回归

- [ ] 4.1 补充组件/查询测试覆盖色阶、数值等价物、草稿隔离与示例预览标注
- [ ] 4.2 运行 `npm test`、`npm run typecheck`、`npm run lint`，并复核 375px 矩阵横向滚动与图形可访问性
