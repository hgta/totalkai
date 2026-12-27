# visual-design-system Specification

## Purpose
TBD - created by archiving change visual-design-system-and-shell. Update Purpose after archive.
## Requirements
### Requirement: 全站统一「前沿数据编辑部」设计 token

系统 SHALL 在 Tailwind 主题配置中定义统一的设计 token，包含深墨蓝主色、靛蓝/青绿/琥珀/珊瑚强调色、中性表面色、字体尺度、圆角、阴影与渐变，且所有页面 SHALL 仅使用这套 token，不得退回纯黑白灰默认样式。

#### Scenario: 全站使用统一色板

- **WHEN** 访问首页与任一二级页面
- **THEN** 页面呈现一致的品牌色、强调色与层级表面，非纯黑白文本排布

#### Scenario: 文本与背景对比度达标

- **WHEN** 检查正文、标签与按钮的文本色与背景色组合
- **THEN** 对比度满足 WCAG AA（正文 ≥ 4.5:1，大字 ≥ 3:1）

### Requirement: 图文结合卡片与本地 SVG 封面

系统 SHALL 提供可复用的图文卡片与本地 SVG/渐变封面组件，封面按内容维度或 slug 确定性生成，附可访问名称，不依赖外部图片 CDN。

#### Scenario: 内容列表呈现图文卡片

- **WHEN** 首页或列表页展示已发布内容
- **THEN** 每条卡片包含图形封面、标题、摘要与分类视觉标识，而非纯文字行

#### Scenario: 封面资源离线可用

- **WHEN** 在无外网环境下渲染封面组件
- **THEN** SVG/渐变封面正常显示且带有 `role="img"` 与描述性 `aria-label`

### Requirement: 响应式与可访问性基线

系统 SHALL 在桌面与移动视口提供无横向溢出的响应式布局，并保持键盘可达与语义化标签。

#### Scenario: 移动视口访问任意页面

- **WHEN** 访客以 375px 宽度访问首页与二级页面
- **THEN** 布局自适应单列、无横向滚动、导航与主要操作可达

