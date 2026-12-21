<template>
  <div class="page-shell account-shell auth-wrap">
    <section class="account-card">
      <span class="chip">全局账号</span>
      <h2 style="margin-top: 0.85rem">注册账号</h2>
      <p class="account-intro">注册后不会自动加入任何空间，可通过空间分享的加入链接加入；管理员导入的账号可直接使用账号标识作为初始密码登录。</p>

      <div v-if="error" class="notice notice-error">{{ error }}</div>

      <form class="account-form" @submit.prevent="submit">
        <div class="field">
          <label for="register-id">账号标识</label>
          <input id="register-id" v-model.trim="form.accountId" type="text" autocomplete="username" placeholder="2-64 个字符，支持字母、数字、汉字及 . _ @ -" required />
        </div>
        <div class="field">
          <label for="register-name">显示名称</label>
          <input id="register-name" v-model.trim="form.displayName" type="text" placeholder="他人看到的名字" required />
        </div>
        <div class="field">
          <label for="register-password">密码</label>
          <input id="register-password" v-model="form.password" type="password" autocomplete="new-password" placeholder="至少 4 个字符" required />
          <span class="field-hint">密码哈希只存在全局账号表中，空间不保存密码。</span>
        </div>
        <div class="field">
          <label for="register-confirm">确认密码</label>
          <input id="register-confirm" v-model="form.confirmPassword" type="password" autocomplete="new-password" required />
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" :disabled="pending">{{ pending ? '注册中…' : '注册并登录' }}</button>
          <NuxtLink to="/login" class="btn btn-ghost">已有账号，去登录</NuxtLink>
        </div>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { errorMessage, useAccount } from '~/composables/useAccount'

const { refresh } = useAccount()
const form = reactive({ accountId: '', displayName: '', password: '', confirmPassword: '' })
const pending = ref(false)
const error = ref('')

const submit = async () => {
  error.value = ''
  pending.value = true
  try {
    await $fetch('/api/account/register', { method: 'POST', body: form })
    await refresh()
    await navigateTo('/spaces')
  } catch (err: any) {
    error.value = errorMessage(err)
  } finally {
    pending.value = false
  }
}

useHead({ title: '注册账号 · Amigo 的个人主页' })
</script>

<style scoped>
.auth-wrap {
  max-width: 520px;
  margin: 0 auto;
}
</style>
