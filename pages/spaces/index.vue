<template>
  <div class="page-shell account-shell">
    <div class="section-heading">
      <h2>我的空间</h2>
      <p>一个账号可加入多个空间，切换空间无需重新登录</p>
    </div>

    <section v-if="!me" class="account-card">
      <h2>登录后查看你的空间</h2>
      <p class="account-intro">使用全局账号标识和密码登录；还没有账号可以先注册。</p>
      <div class="form-actions">
        <NuxtLink to="/login" class="btn btn-primary">登录</NuxtLink>
        <NuxtLink to="/register" class="btn btn-ghost">注册</NuxtLink>
      </div>
    </section>

    <template v-else>
      <section class="account-card">
        <h3>已加入的空间（{{ me.spaces.length }}）</h3>
        <div v-if="me.spaces.length" class="space-list">
          <NuxtLink v-for="space in me.spaces" :key="space.id" :to="`/s/${space.id}`" class="space-item">
            <span>
              <strong>{{ space.name }}</strong>
              <small>空间 ID：{{ space.id }} · {{ space.role === 'admin' ? '管理员' : '成员' }}</small>
            </span>
            <span aria-hidden="true">→</span>
          </NuxtLink>
        </div>
        <p v-else class="account-intro">还没有加入任何空间。创建一个空间，或使用分享的加入链接加入。</p>
      </section>

      <div class="grid-2">
        <section class="account-card">
          <h3>新建空间</h3>
          <p class="account-intro">填写空间名称与管理密码，你将自动成为该空间管理员。</p>
          <div v-if="createError" class="notice notice-error">{{ createError }}</div>
          <div v-if="createdLink" class="notice notice-success">
            空间已创建，成员加入链接：<br />
            <code>{{ createdLink }}</code>
          </div>
          <form class="account-form" @submit.prevent="createSpace">
            <div class="field">
              <label for="space-name">空间名称</label>
              <input id="space-name" v-model.trim="createForm.name" type="text" placeholder="例如：2026 软件工程小组" required />
            </div>
            <div class="field">
              <label for="admin-password">管理密码</label>
              <input id="admin-password" v-model="createForm.adminPassword" type="password" placeholder="至少 4 个字符" required />
            </div>
            <label class="check-row">
              <input v-model="createForm.requireApproval" type="checkbox" />
              新成员加入需要管理员审批
            </label>
            <div class="form-actions">
              <button class="btn btn-primary" type="submit" :disabled="creating">{{ creating ? '创建中…' : '创建空间' }}</button>
            </div>
          </form>
        </section>

        <section class="account-card">
          <h3>通过链接加入空间</h3>
          <p class="account-intro">粘贴管理员分享的完整加入链接或链接 token。</p>
          <div v-if="joinError" class="notice notice-error">{{ joinError }}</div>
          <form class="account-form" @submit.prevent="goJoin">
            <div class="field">
              <label for="join-url">加入链接</label>
              <input id="join-url" v-model.trim="joinUrl" type="text" placeholder="/s/SPACEID/join?token=..." required />
            </div>
            <div class="form-actions">
              <button class="btn btn-ghost" type="submit">前往加入</button>
            </div>
          </form>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { errorMessage, useAccount } from '~/composables/useAccount'

const { me, refresh } = useAccount()
const createForm = reactive({ name: '', adminPassword: '', requireApproval: false })
const creating = ref(false)
const createError = ref('')
const createdLink = ref('')
const joinUrl = ref('')
const joinError = ref('')

onMounted(() => void refresh())

const createSpace = async () => {
  createError.value = ''
  createdLink.value = ''
  creating.value = true
  try {
    const res = await $fetch<{ ok: boolean; data: { id: string; joinUrl: string } }>('/api/spaces', {
      method: 'POST',
      body: createForm
    })
    await refresh()
    createdLink.value = `${window.location.origin}${res.data.joinUrl}`
    createForm.name = ''
    createForm.adminPassword = ''
  } catch (err: any) {
    createError.value = errorMessage(err)
  } finally {
    creating.value = false
  }
}

const goJoin = () => {
  joinError.value = ''
  const match = joinUrl.value.match(/\/s\/([^/?#]+)\/join\?token=([^&#]+)/)
  if (!match) {
    joinError.value = '链接格式不正确，应形如 /s/空间ID/join?token=...'
    return
  }
  navigateTo(`/s/${match[1]}/join?token=${match[2]}`)
}

useHead({ title: '我的空间 · Amigo 的个人主页' })
</script>

<style scoped>
.space-list {
  display: grid;
  gap: 0.6rem;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--ink-soft);
  font-size: 0.88rem;
}

.check-row input {
  width: auto;
  accent-color: var(--brand-600);
}

code {
  word-break: break-all;
  font-size: 0.8rem;
}
</style>
