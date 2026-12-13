# site-navigation Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航中提供指向 `/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口，桌面端与移动端一致，替换原有禁用态「即将上线」。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「评测知识库」
- **THEN** 跳转到 `/wiki` 并返回 200，不再显示禁用态

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击任一二级页面入口
- **THEN** 跳转到对应页面且菜单正确收起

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

