## 1. 数据模型与迁移

- [x] 1.1 新增 agent_model_connections、agent_eval_runs、agent_eval_run_items 三张表与类型定义
- [x] 1.2 新增 0004_ai_eval_agent.sql、Drizzle snapshot 与 journal 条目
- [x] 1.3 实现启动期幂等补表 ensureAgentHarnessTables 并接入 instrumentation.ts

## 2. 模型接入网关

- [x] 2.1 实现火山引擎/自定义端点预设解析与 HTTPS 地址校验
- [x] 2.2 实现基于 SESSION_SECRET 的 API Key AES-256-GCM 加密、解密与掩码
- [x] 2.3 实现连接 CRUD、归属隔离查询与连通性测试纯函数（可注入 fetch）

## 3. Harness 内核

- [x] 3.1 实现用例校验、chat completions 调用、关键词与 LLM 裁判评分及汇总
- [x] 3.2 实现运行记录与逐条明细的持久化查询

## 4. Server Actions 与页面

- [x] 4.1 实现连接管理、连通性测试与运行评测 Server Actions
- [x] 4.2 实现 /agent Agent 控制台页面与交互组件
- [x] 4.3 导航新增 /agent 入口，首页与 /about 增加 AI Agent 元素

## 5. 验证与交付

- [x] 5.1 完成全量测试、类型检查、lint、构建与 OpenSpec 校验
- [x] 5.2 分支推送、合并 main 并复核线上部署
