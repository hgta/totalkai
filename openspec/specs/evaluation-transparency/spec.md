# evaluation-transparency Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 评测方法总纲页

系统 SHALL 提供 `/methodology` 页面，逐一解释九维度的评分口径与证据要求，口径内容 MUST 来自共享九维度常量，与首页罗盘、评分卡保持一致。页面 SHALL 在九维度列表之后展示「核心概念」区块，概念内容 MUST 来自共享评测概念常量，与首页罗盘保持一致。

#### Scenario: 访问方法总纲

- **WHEN** 访客访问 `/methodology`
- **THEN** 系统返回 200 并展示九个维度（每个含名称、评分口径与证据要求）以及核心概念区块

#### Scenario: 口径与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的维度名称
- **THEN** 两者名称与顺序完全一致（同源常量）

#### Scenario: 核心概念与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的核心概念区块
- **THEN** 两者概念名称、分类与顺序完全一致（同源概念常量）

### Requirement: 数据说明与免责声明页

系统 SHALL 提供 `/about` 页面，说明数据来源、数据日期更新机制、内容审核流程、演示数据性质与免责声明。

#### Scenario: 访问数据说明

- **WHEN** 访客访问 `/about`
- **THEN** 系统返回 200 并展示数据来源说明、审核流程、演示数据声明与免责声明

#### Scenario: 演示数据声明可见

- **WHEN** 访客阅读 `/about`
- **THEN** 页面明确说明 AI 生成内容与演示评分不代表真实评测结论

### Requirement: AI 生成内容标注

系统 SHALL 对所有 AI 生成的种子内容施加「AI 生成·待人工复核」标记与数据日期，且该标记 SHALL 在前台内容上可见。

#### Scenario: 前台展示 AI 生成内容

- **WHEN** 访客查看一条标记为 AI 生成的内容
- **THEN** 页面显示「AI 生成·待人工复核」标识与数据日期

#### Scenario: 未标注内容不得作为种子发布

- **WHEN** seed 脚本生成的内容缺少数据日期或 AI 标记
- **THEN** 该内容以 draft 状态写入且不得被前台可见

### Requirement: 社区众测来源标注

系统 SHALL 在展示社区众测结果时明确标注「社区众测 · 非官方评分」，并在 `/about` 数据说明页补充社区互动内容的审核与口径说明，使读者可区分官方评分、演示数据与社区观点。

#### Scenario: 查看众测区块与数据说明

- **WHEN** 访客查看社区众测区块并阅读 `/about`
- **THEN** 两处均说明社区众测不计入官方评分且社区内容需审核后公开

#### Scenario: 了解社区内容审核与众测口径

- **WHEN** 访客阅读 `/about` 的「社区内容与众测口径」小节
- **THEN** 页面说明评论与话题先审后显、管理员可隐藏与恢复、众测为独立表的 1–5 分社区聚合且不计入官方评分，以及徽章贡献数计算口径

