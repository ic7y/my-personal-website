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

## 功能说明

本项目包含个人站与桌号计时小程序两部分。

## 账号与空间

- 首页提供「登录 / 注册」入口；注册后可在「我的空间」创建空间，也可通过分享链接加入已有空间。
- 使用账号标识和密码登录，登录后可在「我的空间」切换已加入的空间。
- 管理员导入的新账号初始密码为账号标识。
- 加入链接可设置是否需要管理员审批；审批通过后即可进入空间。
- 空间创建者默认成为管理员，空间管理密码在创建时设置。

## 分组 / 选题 / 互评

- 管理页可设置每组人数、组数、换组次数，以及组名和选题的修改权限。
- 分组支持 Excel 导入，也支持成员自选、新建、加入和退出小组。
- 选题支持设置可选组数、改选和指定给小组。
- 互评活动可创建和启用；单人组按满分统计，统计区分「未提交」与「未评完」。
- 管理员可查看、修改和删除评分，也可批量导入评分；支持导出评价明细、互评汇总和分组结果。
