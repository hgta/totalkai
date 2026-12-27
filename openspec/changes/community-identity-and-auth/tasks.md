## 1. 数据模型与迁移

- [x] 1.1 在 `lib/db/schema.ts` 新增 `community_users` 与 `community_sessions` 表及唯一索引、过期索引
- [x] 1.2 确保 `lib/db/migrate.ts` 幂等执行新表迁移，并补充 schema/迁移测试

## 2. 认证与会话核心

- [x] 2.1 新增 `lib/community-password.ts`：Node `crypto.scrypt` 加盐哈希与 `timingSafeEqual` 校验
- [x] 2.2 新增 `lib/community-auth.ts`：会话创建/读取/撤销、Cookie 属性（HttpOnly、SameSite=Lax、生产 Secure）与当前用户读取
- [x] 2.3 新增 `lib/community-validation.ts`：邮箱/用户名/昵称/密码强度校验与登录失败频率限制

## 3. 页面与交互

- [x] 3.1 新增 `app/register/page.tsx`、`app/login/page.tsx` 与对应 Server Actions，失败返回统一文案
- [x] 3.2 新增退出登录 Server Action 与用户菜单入口，接入 `components/site-header.tsx`（桌面与移动端一致）
- [ ] 3.3 新增 `app/members/[username]/page.tsx`：昵称、头像标识、徽章/等级展示，不暴露邮箱

## 4. 权限隔离与验证

- [ ] 4.1 验证社区会话与 `/admin` 管理员会话互不授予权限，未登录访客只读公开内容
- [ ] 4.2 补充密码哈希、会话、注册/登录非法输入与权限隔离测试；运行 `npm test`、`npm run typecheck`、`npm run lint`
