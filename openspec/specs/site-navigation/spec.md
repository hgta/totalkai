# site-navigation Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航以「Agent」作为主入口（指向 `/` 的首页 Agent 工作台并提供全局抽屉），并保留指向 `/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口；桌面端与移动端一致。原 `/agent` 独立模块收敛为管理员运行时底座入口，不再作为普通访客的主要导航项。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「Agent」或任一二级页面入口
- **THEN** 分别进入首页 Agent 工作台或对应二级页面并返回 200，不再以独立 `/agent` 模块作为主入口

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击「Agent」或任一二级页面入口
- **THEN** 跳转到对应页面且菜单正确收起，Agent 抽屉可正常唤起

### Requirement: 页脚权威评测站外链

系统 SHALL 在全局页脚展示 4 个权威中文大模型评测站外链（OpenCompass 司南、SuperCLUE、C-Eval、CMMLU），每项含名称与一句话说明，使用 `target="_blank" rel="noopener noreferrer"`。

#### Scenario: 页脚外链可点击

- **WHEN** 访客点击页脚「OpenCompass 司南」链接
- **THEN** 在新标签页打开 `opencompass.org.cn`，原页面保持不变

#### Scenario: 外链安全属性

- **WHEN** 渲染任一页脚外链
- **THEN** 该链接含 `rel="noopener noreferrer"` 属性

### Requirement: sitemap 与 robots

系统 SHALL 提供动态生成的 `/sitemap.xml` 与 `/robots.txt`，sitemap 仅收录 `status=published` 的页面且随内容发布自动更新，robots 允许主流爬虫抓取并指向 sitemap。

#### Scenario: sitemap 收录已发布内容

- **WHEN** 一条内容从 draft 发布为 published
- **THEN** `/sitemap.xml` 自动包含该内容对应 URL

#### Scenario: sitemap 排除草稿

- **WHEN** 数据库中存在草稿内容
- **THEN** `/sitemap.xml` 不包含任何草稿内容的 URL

#### Scenario: robots 指向 sitemap

- **WHEN** 爬虫访问 `/robots.txt`
- **THEN** 返回 200 且包含 sitemap 地址

### Requirement: 吸顶品牌导航与视觉分层

系统 SHALL 将全局页头升级为深墨蓝吸顶导航，含品牌标识、主导航链接与清晰的当前位置提示；页脚 SHALL 使用分层版式保留既有权威站外链，并保持移动端菜单可用。

#### Scenario: 滚动页面时导航保持可用

- **WHEN** 访客在桌面视口向下滚动页面
- **THEN** 深色品牌导航吸顶显示，主导航链接始终可点击

#### Scenario: 导航视觉升级不改变跳转目标

- **WHEN** 访客点击任一主导航或页脚外链
- **THEN** 跳转目标与升级前一致，外链仍带 `rel="noopener noreferrer"`

### Requirement: 导航展示社区登录态

系统 SHALL 在全局导航展示登录/注册入口（未登录）或用户菜单与登出入口（已登录），桌面端与移动端行为一致，并保留既有二级页面入口。

#### Scenario: 未登录访客查看导航

- **WHEN** 未登录访客访问任意页面
- **THEN** 导航显示登录与注册入口，且既有评测导航链接均可用

#### Scenario: 登录用户查看导航

- **WHEN** 用户登录后访问任意页面
- **THEN** 导航显示昵称入口（指向个人主页）与登出操作，移动端菜单同样可用

