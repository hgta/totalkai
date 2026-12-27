## Context

站点已有内容审核闭环（`draft → in-review → published`）与 `publishedOnly()` 前台门禁。在 `community-identity-and-auth` 提供用户主体、`multimodal-evaluation-displays` 提供展示容器后，需要补齐用户之间的互动与社区内容发布链路。

## Goals / Non-Goals

**Goals:**
- 评论/回复、反应、收藏/关注、话题提问、众测投票打分与分享卡片
- 社区动态流与后台审核能力，互动只在已发布内容上开放
- 众测聚合与官方评分物理隔离

**Non-Goals:**
- 不改官方评分卡与榜单计算、不让普通用户发布或修改官方内容
- 不发布现有 demo 草稿、不引入实时推送服务

## Decisions

1. **统一互动数据模型**：`community_comments`（含 `target_type`、`target_id`、`parent_id`、`status`）、`community_reactions`、`community_bookmarks`、`community_follows`、`community_topics`、`community_votes`。所有指向内容的 `target_id` 在写入前校验 `content_items.status = 'published'`。
2. **写操作统一经 Server Action + 当前会话**：与管理员鉴权同样的边界防护；单用户频率限制、长度上限（评论 1000 字、话题 2000 字）、本人可编辑/删除，他人内容由管理员在 `/admin` 隐藏或恢复。
3. **众测分数独立表 `community_votes`，只做聚合展示**：按维度聚合均分与票数，在页面标注「社区众测 · 非官方评分」，不写入 `assistant_scores`，不改变 `ScoreCard` 与对比矩阵的官方数值。
4. **分享卡片由服务端生成静态 OG/引用卡组件**：生成可复制的规范 URL 与图文卡片，不依赖外部截图服务。
5. **审核态沿用三态语义**：评论与话题新发为 `in-review`（本人可见 + 管理员队列），审核通过后公开；已发布被隐藏的记录对前台不可见。

## Risks / Trade-offs

- [互动表增多导致查询复杂] → 通过 `lib/queries.ts` 统一封装聚合查询，避免页面直接拼 SQL。
- [社区内容与官方评分混淆] → 众测区块固定独立视觉容器与免责标注，官方评分卡不展示众测数值。
- [垃圾评论与灌票] → 登录门槛、频率限制、审核队列与同用户单次投票唯一约束。

## Migration Plan

新增互动表并通过幂等迁移落地；先上线身份，再分任务启用评论→反应/收藏→话题→众测，任一模块可独立关闭。回退按模块隐藏入口并保留数据。

## Open Questions

审核采用「先审后显」还是「先显后审」在 build 阶段与产品确认；默认按先审后显实现。
