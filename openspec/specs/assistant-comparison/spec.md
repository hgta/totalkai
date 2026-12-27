# assistant-comparison Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 横向对比页面

系统 SHALL 提供 `/compare` 页面，通过 `ids` 查询参数接收 2–4 个已发布助手的 slug，以可视化九维度对比矩阵展示各助手评分（含色阶、数值与最优项高亮），并支持从档案页选择助手进入对比；已发布助手不足 2 个时 SHALL 展示明确标注的示例预览与选择引导，不读取草稿记录。

#### Scenario: 带有效参数访问对比

- **WHEN** 访客访问 `/compare?ids=assistant-a,assistant-b`
- **THEN** 系统返回 200 并以可视化矩阵并排展示两个助手的九维度评分

#### Scenario: 参数数量不足

- **WHEN** 访客访问 `/compare` 但 `ids` 参数助手数少于 2
- **THEN** 系统展示带示例预览标注的引导界面提示至少选择 2 个已发布助手，不渲染空矩阵

#### Scenario: 参数数量超限

- **WHEN** 访客传入超过 4 个助手 slug
- **THEN** 系统仅取前 4 个渲染并提示上限，或拒绝并给出明确错误提示

#### Scenario: 参数含未发布或不存在的 slug

- **WHEN** `ids` 中含草稿状态或不存在的助手 slug
- **THEN** 系统忽略该项，仅对比剩余有效已发布助手；若有效项不足 2 则展示引导界面

#### Scenario: 演示数据标注

- **WHEN** 对比矩阵中包含演示评分
- **THEN** 矩阵上显示「演示数据」标识

#### Scenario: 助手无已发布真实评分

- **WHEN** 选中的助手只有 `demo=true` 的草稿评分、没有已发布真实评分
- **THEN** 该助手在矩阵中显示「待真实评测」而非演示分数，或整体展示带「示例预览」标注的空态引导

