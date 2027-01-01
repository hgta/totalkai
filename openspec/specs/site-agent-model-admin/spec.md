# site-agent-model-admin Specification

## Purpose
TBD - created by archiving change website-as-agent. Update Purpose after archive.
## Requirements
### Requirement: 站长一次配置全站共享模型

系统 SHALL 允许管理员在 `/admin/agent` 配置一条全站共享模型连接（火山引擎方舟预设或自定义 OpenAI 兼容端点），服务端加密保存 API Key，配置生效后所有访客使用的站点 Agent 均可通过该连接调用模型；非管理员不得创建、修改或删除共享连接。

#### Scenario: 管理员绑定火山引擎订阅

- **WHEN** 管理员填入火山引擎 API Key 与模型名或 Endpoint ID
- **THEN** 系统保存平台共享连接并显示掩码，首页 Agent 进入模型增强模式

#### Scenario: 密钥不下发前端

- **WHEN** 任意页面、API 或 Server Action 返回模型配置信息
- **THEN** 响应仅包含是否配置与密钥掩码，不包含完整密钥或密文

#### Scenario: 非管理员无权配置

- **WHEN** 普通登录用户或匿名访客尝试创建共享连接
- **THEN** 系统拒绝操作，不影响其使用确定性模式的站点 Agent

