# community-identity Specification

## Purpose
TBD - created by archiving change community-identity-and-auth. Update Purpose after archive.
## Requirements
### Requirement: 社区账号注册与登录

系统 SHALL 提供社区账号注册、登录与登出能力，使用邮箱与用户名唯一校验、加盐密码哈希存储（禁止明文），并通过 HttpOnly、SameSite=Lax 的会话 Cookie 维持登录态；登录失败 SHALL 返回统一错误文案并对连续失败做频率限制。

#### Scenario: 新用户注册成功

- **WHEN** 访客提交合法邮箱、用户名、昵称与符合强度要求的密码
- **THEN** 系统创建社区用户、写入哈希密码并设置会话 Cookie，自动进入登录态

#### Scenario: 重复邮箱或用户名注册

- **WHEN** 访客提交已存在的邮箱或用户名
- **THEN** 系统拒绝注册并提示对应字段已存在，不创建重复账号

#### Scenario: 错误密码登录

- **WHEN** 用户使用错误密码登录
- **THEN** 系统返回统一「账号或密码错误」提示并记录失败次数，不泄露账号是否存在

#### Scenario: 登出失效

- **WHEN** 登录用户执行登出
- **THEN** 服务端会话记录失效且 Cookie 被清除，后续受保护写操作被拒绝

### Requirement: 会话鉴权与管理员权限隔离

系统 SHALL 对社区写操作校验服务端会话；社区账号 SHALL 不具备 `/admin` 审核或内容发布权限，未登录访客 SHALL 可只读浏览已发布内容。

#### Scenario: 未登录访问公开内容

- **WHEN** 未登录访客浏览已发布词条或对比页
- **THEN** 内容正常展示，不出现登录错误

#### Scenario: 社区账号尝试访问管理后台

- **WHEN** 已登录社区用户访问 `/admin`
- **THEN** 系统按既有管理员鉴权拒绝访问

### Requirement: 个人主页与徽章等级

系统 SHALL 提供 `/members/[username]` 个人主页，展示昵称、头像标识与基于已审核通过贡献计算的徽章/等级；公开页面 SHALL NOT 暴露用户邮箱或密码哈希。

#### Scenario: 访问个人主页

- **WHEN** 访客访问一个已注册用户的 `/members/[username]`
- **THEN** 页面展示昵称、头像与当前徽章/等级，且不显示邮箱

#### Scenario: 新用户初始徽章

- **WHEN** 刚注册且尚无审核通过贡献的用户打开个人主页
- **THEN** 展示「新成员」初始徽章

#### Scenario: 徽章档位由贡献数纯函数计算

- **WHEN** 以贡献数 `0` / `1–4` / `5–19` / `≥20` 调用徽章计算纯函数
- **THEN** 依次返回「新成员」/「贡献者」/「活跃贡献者」/「资深评测员」；本变更尚无贡献统计表，页面固定以贡献数 `0` 展示初始态，后续互动变更以已审核通过的有效贡献数驱动同一函数

