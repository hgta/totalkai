## MODIFIED Requirements

### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航以「Agent」作为主入口（指向 `/` 的首页 Agent 工作台并提供全局抽屉），并保留指向 `/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口；桌面端与移动端一致。原 `/agent` 独立模块收敛为管理员运行时底座入口，不再作为普通访客的主要导航项。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「Agent」或任一二级页面入口
- **THEN** 分别进入首页 Agent 工作台或对应二级页面并返回 200，不再以独立 `/agent` 模块作为主入口

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击「Agent」或任一二级页面入口
- **THEN** 跳转到对应页面且菜单正确收起，Agent 抽屉可正常唤起
