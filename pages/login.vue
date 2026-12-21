<template>
  <div class="page-shell account-shell auth-wrap">
    <section class="account-card">
      <span class="chip">全局账号</span>
      <h2 style="margin-top: 0.85rem">登录</h2>
      <p class="account-intro">账号标识（学号 / 工号 / 自定义 ID）在所有空间通用，一次登录即可切换多个空间。</p>

      <div v-if="error" class="notice notice-error">{{ error }}</div>

      <form class="account-form" @submit.prevent="submit">
        <div class="field">
          <label for="login-id">账号标识</label>
          <input id="login-id" v-model.trim="form.accountId" type="text" autocomplete="username" placeholder="例如：20240001" required />
        </div>
        <div class="field">
          <label for="login-password">密码</label>
          <input id="login-password" v-model="form.password" type="password" autocomplete="current-password" placeholder="管理员导入的账号初始密码为账号标识" required />
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" :disabled="pending">{{ pending ? '登录中…' : '登录' }}</button>
          <NuxtLink to="/register" class="btn btn-ghost">注册账号</NuxtLink>
        </div>
      </form>

      <div class="inline-links">
        <NuxtLink to="/spaces">进入我的空间</NuxtLink>
        <NuxtLink to="/">返回首页</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { errorMessage, useAccount } from '~/composables/useAccount'

const route = useRoute()
const { refresh } = useAccount()
const form = reactive({ accountId: '', password: '' })
const pending = ref(false)
const error = ref('')

const spaceId = computed(() => String(route.query.spaceId || ''))

const submit = async () => {
  error.value = ''
  pending.value = true
  try {
    await $fetch('/api/account/login', {
      method: 'POST',
      body: { ...form, spaceId: spaceId.value || undefined }
    })
    await refresh()
    await navigateTo(spaceId.value ? `/s/${spaceId.value}` : '/spaces')
  } catch (err: any) {
    error.value = errorMessage(err)
  } finally {
    pending.value = false
  }
}

useHead({ title: '登录 · Amigo 的个人主页' })
</script>

<style scoped>
.auth-wrap {
  max-width: 520px;
  margin: 0 auto;
}
</style>
