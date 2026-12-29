# crowdsourced-voting Specification

## Purpose
TBD - created by archiving change community-interactions-and-publishing. Update Purpose after archive.
## Requirements
### Requirement: 众测投票与打分

系统 SHALL 允许已登录用户对已发布助手档案的九个评测维度提交 1–5 分体验评分，同一用户对同一助手同一维度仅计一票，可修改或撤销；聚合结果 SHALL 以票数、均值（保留一位小数）与 1–5 分布形式在独立「社区众测」区块展示。

#### Scenario: 用户提交并修改众测评分

- **WHEN** 已登录用户对某助手的「决策质量」提交 4 分后改为 5 分
- **THEN** 聚合均值按最新 5 分重算，票数仍为 1

#### Scenario: 用户撤销众测评分

- **WHEN** 已登录用户撤销自己对某维度的评分
- **THEN** 该用户的票从聚合中移除，票数减 1，无剩余票时该维度显示暂无评分

#### Scenario: 未登录用户尝试投票

- **WHEN** 未登录访客点击众测投票
- **THEN** 系统引导登录，不写入任何投票数据

#### Scenario: 对草稿或非助手内容投票被拒绝

- **WHEN** 已登录用户尝试向未发布助手或其他类型内容提交众测评分
- **THEN** 系统拒绝写入且不泄露该内容存在

### Requirement: 社区众测与官方评分物理隔离

系统 SHALL 将众测数据存储在独立表中，不得写入 `assistant_scores`，不得改变官方评分卡、榜单与对比矩阵数值；展示时 SHALL 标注「社区众测 · 非官方评分」。

#### Scenario: 众测均分与官方分不同

- **WHEN** 社区众测均分与 `assistant_scores` 官方分存在差异
- **THEN** 官方评分卡与对比矩阵仍显示官方分，众测区块单独显示社区均分与免责标注

