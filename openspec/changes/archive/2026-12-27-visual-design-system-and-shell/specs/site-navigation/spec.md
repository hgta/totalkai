## ADDED Requirements

### Requirement: 吸顶品牌导航与视觉分层

系统 SHALL 将全局页头升级为深墨蓝吸顶导航，含品牌标识、主导航链接与清晰的当前位置提示；页脚 SHALL 使用分层版式保留既有权威站外链，并保持移动端菜单可用。

#### Scenario: 滚动页面时导航保持可用

- **WHEN** 访客在桌面视口向下滚动页面
- **THEN** 深色品牌导航吸顶显示，主导航链接始终可点击

#### Scenario: 导航视觉升级不改变跳转目标

- **WHEN** 访客点击任一主导航或页脚外链
- **THEN** 跳转目标与升级前一致，外链仍带 `rel="noopener noreferrer"`
