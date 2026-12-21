// nuxt.config.ts 顶部加上这一行
import { defineNuxtConfig } from 'nuxt/config'



export default defineNuxtConfig({
  modules: [
    '@nuxtjs/tailwindcss',
    '@nuxt/ui'
  ],

  ui: {
    icons: ['heroicons', 'simple-icons'],
    primary: 'emerald',
    gray: 'slate'
  },

  tailwindcss: {
    // 确保Tailwind配置被正确加载
    configPath: 'tailwind.config.js',
    exposeConfig: true, // 暴露Tailwind配置给Nuxt
    exposeLevel: 2 // 暴露完整配置
  },

  devServer: {
    port: 3000
  },

  // 关闭 app manifest，避免 Nuxt 3.12 内置 manifest-route-rule 中间件被自动扫描+显式注册两次而告警
  // （本站未使用 routeRules 客户端重定向，关闭无影响）
  experimental: {
    appManifest: false
  },

  // 全局应用头部 meta（移动端适配）
  app: {
    head: {
      meta: [
        // 确保移动端正确缩放
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ]
    }
  },

  compatibilityDate: '2026-06-21',

  // 微信小程序（桌号计时）后端接口物理上放在 server/wxapp/api/，
  // 通过 serverHandlers 注册回原路由，保证小程序端请求地址不变。
  serverHandlers: [
    { route: '/api/tables', method: 'GET', handler: '~/server/wxapp/api/tables/tables.get.ts' },
    { route: '/api/tables', method: 'POST', handler: '~/server/wxapp/api/tables/tables.post.ts' },
    { route: '/api/tables/:id', method: 'GET', handler: '~/server/wxapp/api/tables/[id]/[id].get.ts' },
    { route: '/api/tables/:id', method: 'PUT', handler: '~/server/wxapp/api/tables/[id]/[id].put.ts' },
    { route: '/api/tables/:id/qrcode-image', method: 'GET', handler: '~/server/wxapp/api/tables/[id]/qrcode-image.get.ts' },
    { route: '/api/tables/:id/qrcode-save', method: 'POST', handler: '~/server/wxapp/api/tables/[id]/qrcode-save.post.ts' },
    { route: '/api/tables/:id/qrcode', method: 'GET', handler: '~/server/wxapp/api/tables/[id]/qrcode.get.ts' },
    { route: '/api/orders', method: 'GET', handler: '~/server/wxapp/api/orders/orders.get.ts' },
    { route: '/api/wechat/login', method: 'POST', handler: '~/server/wxapp/api/wechat/login.post.ts' },
    { route: '/api/admin/openids', method: 'GET', handler: '~/server/wxapp/api/admin/openids/openids.get.ts' },
    { route: '/api/admin/openids', method: 'POST', handler: '~/server/wxapp/api/admin/openids/openids.post.ts' },
    { route: '/api/admin/openids/:openid', method: 'DELETE', handler: '~/server/wxapp/api/admin/openids/[openid].delete.ts' },
    { route: '/api/me/role', method: 'GET', handler: '~/server/wxapp/api/me/role.get.ts' }
  ]
})

