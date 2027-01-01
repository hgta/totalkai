## MODIFIED Requirements

### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航中提供指向 `/agent`、`/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口，桌面端与移动端一致，替换原有禁用态「即将上线」。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「评测知识库」或「AI 评测 Agent」
- **THEN** 跳转到 `/wiki` 或 `/agent` 并返回 200（未登录访问 `/agent` 跳转 `/login`），不再显示禁用态

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击任一二级页面入口或「AI 评测 Agent」
- **THEN** 跳转到对应页面且菜单正确收起
