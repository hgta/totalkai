# evaluation-concepts Specification

## Purpose
TBD - created by archiving change evaluation-concepts-content. Update Purpose after archive.
## Requirements
### Requirement: 评测概念单一真相源

系统 SHALL 通过共享常量 `lib/evaluation-concepts.ts` 定义评测核心概念，覆盖四类：评测集（benchmark）、Rubrics 评分细则、评测方法论、指标与统计。每个概念 SHALL 含唯一标识、名称、分类、摘要与正文，且该常量 SHALL 被知识库 seed 与首页罗盘/方法论页共同消费以保证定义一致。

#### Scenario: 概念定义同源

- **WHEN** 对比知识库概念词条与罗盘/方法论页概念卡片的内容
- **THEN** 两者名称与摘要完全一致，均源自同一常量定义

#### Scenario: 四类概念齐备

- **WHEN** 读取概念真相源常量
- **THEN** 返回的概念覆盖评测集、Rubrics 评分细则、评测方法论、指标与统计四类，每类至少一个概念

### Requirement: 概念词条写入知识库

系统 SHALL 基于概念真相源在 `scripts/seed-data.ts` 生成概念类 wiki 词条，使用 `term` 或 `method` 标签承载、正文写入 `body`，且概念词条 SHALL 满足 `demo=false` + `aiGenerated=true` + `dataDate` + `source` 齐全以便直接发布。

#### Scenario: 概念词条直接发布

- **WHEN** 执行 `db:seed` 写入概念词条（标注齐全、非演示）
- **THEN** 概念词条以 `published` 状态写入本地库并在 `/wiki` 前台可见

#### Scenario: 概念词条可定位详情

- **WHEN** 访客从 `/wiki` 点击一个概念词条
- **THEN** `/wiki/[slug]` 展示该概念的定义、正文、评量口径与来源数据日期

### Requirement: 首页罗盘展示核心概念

系统 SHALL 在首页评测罗盘的九维度区之后展示「核心概念」区块，按四类分组呈现带分类视觉标识与图形封面的图文概念卡片（名称 + 摘要），并链接到知识库对应词条；「评测洞察」中的数据故事卡 SHALL 与核心概念卡片共用同一套封面、分类色带与图文卡片视觉语言，且仅指向已发布内容。

#### Scenario: 罗盘可见核心概念

- **WHEN** 访客访问首页
- **THEN** 评测罗盘下方展示核心概念区块，包含四类带图文排布的概念卡片

#### Scenario: 概念卡片链接知识库

- **WHEN** 访客点击罗盘中的概念卡片
- **THEN** 跳转到对应概念词条的 `/wiki/[slug]` 详情页

#### Scenario: 数据故事卡与概念卡同源

- **WHEN** 对比首页「评测洞察」中的数据故事卡与「核心概念」概念卡
- **THEN** 两者使用同一封面与分类色带组件，且数据故事卡仅指向已发布内容

### Requirement: 方法论页展示核心概念

系统 SHALL 在 `/methodology` 页面的九维度列表之后展示与首页同源的「核心概念」区块。

#### Scenario: 方法论页概念与首页一致

- **WHEN** 对比 `/methodology` 与首页的核心概念区块
- **THEN** 两者概念名称、分类与顺序完全一致（同源常量）

