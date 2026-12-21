# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## 工程结构：个人站 / 微信小程序

本项目包含两块相对独立的应用，共用同一个 Nuxt 服务与 MySQL 数据库：

- **个人站**（Nuxt Web）：页面在 `pages/`，账号与空间工具接口在 `server/api/account/`、`server/api/spaces/`、`server/api/s/`，对应工具函数 `server/utils/accounts.ts`、`space-admin.ts`、`space-state.ts`、`excel.ts` 等。
- **桌号计时微信小程序**：前端小程序源码在 `wx-app/`（用微信开发者工具打开），后端接口集中在 `server/wxapp/api/`，工具函数在 `server/wxapp/utils/`。这些接口通过 `nuxt.config.ts` 的 `serverHandlers` 注册回原路由（`/api/tables`、`/api/orders`、`/api/wechat/login`、`/api/me/role`、`/api/admin/openids`），小程序端请求地址无需改动。
- 两者共用的只有 `server/utils/db.ts`（数据库连接与建表）。

## 账号与空间模块

- 数据库表会在首次请求时自动创建（全局账号、空间、成员、会话、加入链接、导入名单、分组、选题、评价、超级管理员）。
- 首页提供「登录 / 注册」入口；登录后可创建空间、`/s/<空间ID>` 进入空间、`/spaces` 查看与切换「我的空间」。
- 全局账号以「账号标识」唯一标识，密码哈希只存在 `global_accounts` 表；管理员 Excel 导入的新账号初始密码 = 账号标识。
- 加入链接形如 `/s/<空间ID>/join?token=...`，可设置是否审批；审批通过的成员自动登录。会话 Cookie 为 `amigo_sid`。
- 超级管理员：在环境变量 `SUPER_ADMIN_IDS` 中填写逗号分隔的账号标识（如 `admin001,teacher01`），首次启动会写入 `super_admins` 表，拥有全部空间管理权限。
- 空间管理密码在创建空间时设置，成员在空间页可用该密码进入管理页；空间创建者默认管理员。

## 分组 / 选题 / 互评模块

- 管理页可设置每组最大人数、最多组数、最多换组次数，以及是否仅建组人可改组名/选题。
- 分组支持 Excel 导入结果（列：账号标识、小组号，可选显示名称、组名）与成员自选（新建组、加入未满组、退出后回到未分组），组号从 1 起复用空位，单人组退出后原组消失。
- 选题支持上限组数、改选释放名额、管理员指定；删除已选题目会自动解绑。
- 互评活动创建时保存当前分组快照，评分按活动 ID 隔离；单人组免评并按 100 分统计，统计区分「完全未提交」与「未评完」。
- 管理员可改分/删分并记录操作日志，也可 Excel 批量覆盖评分；导出提供评价明细 CSV（含当前是否同组）、互评汇总 Excel（动态评价人列、两位小数平均分）与分组结果 Excel。
