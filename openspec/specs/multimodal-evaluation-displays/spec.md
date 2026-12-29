# multimodal-evaluation-displays Specification

## Purpose
TBD - created by archiving change multimodal-evaluation-displays. Update Purpose after archive.
## Requirements
### Requirement: 评测数据可视化组件族

系统 SHALL 提供基于九维度单一真相源的可复用可视化组件，包含维度雷达/条形图、横向对比矩阵、榜单卡片、维度关系图谱与图文数据故事卡，且以色阶与数值文本共同表达评分。

#### Scenario: 已发布数据渲染图表与表格

- **WHEN** 首页与对比页存在可展示的已发布评测数据
- **THEN** 页面同时呈现图形化评分、结构化矩阵表格与图文卡片，且色彩之外有数值文本等价信息

#### Scenario: 九维度口径保持一致

- **WHEN** 对比可视化组件与 `EVALUATION_DIMENSIONS` 常量
- **THEN** 维度数量、顺序与名称完全一致

### Requirement: 示例预览与草稿严格隔离

系统 SHALL 在已发布助手不足 2 个时，以独立「示例预览」组件展示榜单与对比版式，并显著标注「示例预览 · 非真实评测结论」；前台可视化组件 SHALL 只消费 `status=published` 的数据，不得读取草稿或 demo 评分作为真实结论。

#### Scenario: 草稿态助手仍存在时访问首页与对比页

- **WHEN** 6 份助手档案与评分仍为 draft 且访客访问首页或 `/compare`
- **THEN** 页面展示明确标注的示例预览与引导文案，不出现任何草稿标题或草稿分数

#### Scenario: 发布后自动切换到真实数据

- **WHEN** 助手档案与评分经审核变为 published
- **THEN** 同一可视化组件渲染真实已发布数据并移除示例预览标注

### Requirement: 图表与矩阵的可访问性和响应式

系统 SHALL 为每个 SVG 图形提供标题与文字替代说明，对比矩阵在移动视口可横向滚动且表头可读。

#### Scenario: 移动视口查看对比矩阵

- **WHEN** 访客以 375px 宽度查看对比矩阵
- **THEN** 首列维度名称清晰可见，其余列可横向滚动，评分数值不裁切

