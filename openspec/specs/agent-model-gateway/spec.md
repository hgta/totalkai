# agent-model-gateway Specification

## Purpose
TBD - created by archiving change ai-evaluation-agent-harness. Update Purpose after archive.
## Requirements
### Requirement: 模型连接配置与火山引擎预设

系统 SHALL 允许登录用户创建个人模型连接，支持「火山引擎方舟」预设（默认 `https://ark.cn-beijing.volces.com/api/v3`）与「OpenAI 兼容」自定义端点（base URL、模型名、API Key）；管理员 SHALL 可创建对所有登录用户可见的平台共享连接。连接地址仅允许 https 或本机开发地址。

#### Scenario: 使用火山引擎订阅创建连接

- **WHEN** 登录用户选择火山引擎预设并填写 API Key 与模型名或 Endpoint ID
- **THEN** 系统创建归属该用户的连接，列表显示名称、提供方、模型与密钥掩码，不显示完整 API Key

#### Scenario: 自定义其他大模型端点

- **WHEN** 登录用户选择 OpenAI 兼容并填写自定义 HTTPS 地址、模型名与 API Key
- **THEN** 系统保存连接且仅在该用户或管理员会话中可用

#### Scenario: 拒绝不安全地址

- **WHEN** 用户提交明文外部 http 地址或非 http(s) 协议
- **THEN** 系统拒绝保存并返回可读校验错误

### Requirement: API Key 加密与归属隔离

系统 SHALL 使用基于 `SESSION_SECRET` 的 AES-256-GCM 加密存储 API Key，所有接口返回值与页面仅包含掩码；查询、修改与删除连接 MUST 限定为本人连接或平台共享连接（共享连接仅管理员可修改/删除）。

#### Scenario: 密文与掩码输出

- **WHEN** 任意连接管理接口或 `/agent` 页面返回连接数据
- **THEN** 响应中不包含完整 API Key 或密文，仅包含掩码

#### Scenario: 用户无法操作他人连接

- **WHEN** 用户 A 尝试测试、修改或删除用户 B 的私有连接
- **THEN** 系统拒绝操作且不泄露该连接是否存在

### Requirement: 连通性测试

系统 SHALL 提供连接测试动作，向配置的 chat completions 端点发送最小请求，记录 `last_checked_at` 与 `last_error`，返回成功延迟或可读错误信息。

#### Scenario: 测试通过

- **WHEN** 用户对有效连接执行连通性测试
- **THEN** 系统返回成功与耗时毫秒，并更新 `last_checked_at`

#### Scenario: 测试失败

- **WHEN** 端点不可达或鉴权失败
- **THEN** 系统返回可读错误并更新 `last_error`，不泄漏 API Key 原文

