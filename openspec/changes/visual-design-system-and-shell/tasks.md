## 1. 设计系统地基

- [x] 1.1 在 `tailwind.config.ts` 扩展「前沿数据编辑部」色板（墨蓝/靛蓝/青绿/琥珀/珊瑚）、字体尺度、圆角与阴影 token
- [x] 1.2 更新 `app/globals.css`：全局排版基线、渐变与网格纹理工具类、focus 环与 AA 对比度校验
- [x] 1.3 新增 `components/visuals/cover-art.tsx`（按维度或 slug 确定性生成的本地 SVG/渐变封面，含 `role="img"` 与 `aria-label`）

## 2. 全局外壳升级

- [x] 2.1 重构 `components/site-header.tsx`：深墨蓝吸顶导航、品牌标识、当前位置提示、移动端抽屉菜单
- [ ] 2.2 重构 `components/site-footer.tsx`：分层版式，保留 4 个权威评测站外链与安全属性
- [ ] 2.3 调整 `app/layout.tsx` 主容器为宽屏响应式栅格，保持 SEO 元数据与 404 语义

## 3. 首页与通用组件视觉化

- [ ] 3.1 重构 `app/page.tsx`：Hero 主视觉、数据概览带、九维度彩色卡片、精选内容图文卡与审核说明区
- [ ] 3.2 新增 `components/content/editorial-card.tsx` 图文卡片模板，供首页与二级列表页复用
- [ ] 3.3 升级 `components/empty-state.tsx` 与 `app/not-found.tsx`：带图形示意与明确引导
- [ ] 3.4 二级页面（`/wiki`、`/assistants`、`/reviews`、`/methodology`、`/about`）套用新卡片与容器视觉，不改内容与路由

## 4. 验证与回归

- [ ] 4.1 运行 `npm test`、`npm run typecheck`、`npm run lint` 并确认无新增失败
- [ ] 4.2 在 1280px 与 375px 视口截图复核首页、导航与空态，确认无横向溢出、文字对比度达标
