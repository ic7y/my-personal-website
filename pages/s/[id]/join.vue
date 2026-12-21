<template>
  <div class="page-shell account-shell join-wrap">
    <section class="account-card">
      <span class="chip">加入空间</span>
      <h2 style="margin-top: 0.85rem">{{ link?.spaceName || '空间加入' }}</h2>
      <p class="account-intro">
        一个账号标识全局唯一，跨空间复用。加入后即可用同一账号密码登录该空间。
        <template v-if="link?.requireApproval">该链接需要管理员审批。</template>
      </p>

      <div v-if="loadError" class="notice notice-error">{{ loadError }}</div>
      <div v-if="formError" class="notice notice-error">{{ formError }}</div>
      <div v-if="result" class="notice notice-success">{{ result }}</div>

      <form v-if="link && !result" class="account-form" @submit.prevent="join">
        <div v-if="me" class="notice notice-info">
          当前已登录账号：<strong>@{{ me.accountId }}</strong>（{{ me.displayName }}）。直接提交即可以该账号加入。
        </div>
        <div class="field">
          <label for="join-id">账号标识</label>
          <input id="join-id" v-model.trim="form.accountId" type="text" placeholder="学号 / 工号 / 自定义 ID" :readonly="!!me" required />
        </div>
        <div v-if="!me || existingAccount" class="field">
          <label for="join-password">密码</label>
          <input id="join-password" v-model="form.password" type="password" autocomplete="current-password" placeholder="已有账号请输入原密码；新账号可留空使用账号标识作为密码" />
          <span class="field-hint">已有全局账号需验证密码后加入；新账号若留空，初始密码 = 账号标识。</span>
        </div>
        <div v-if="!me && !existingAccount" class="field">
          <label for="join-name">显示名称</label>
          <input id="join-name" v-model.trim="form.displayName" type="text" placeholder="新账号必填" />
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" :disabled="pending">{{ pending ? '提交中…' : '加入空间' }}</button>
          <NuxtLink :to="`/s/${spaceId}`" class="btn btn-ghost">返回空间</NuxtLink>
        </div>
      </form>

      <div class="inline-links">
        <NuxtLink :to="`/login?spaceId=${spaceId}`">已有账号？登录</NuxtLink>
        <NuxtLink to="/register">注册账号</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { errorMessage, useAccount } from '~/composables/useAccount'

const route = useRoute()
const spaceId = computed(() => String(route.params.id || ''))
const token = computed(() => String(route.query.token || ''))
const { me, refresh } = useAccount()

type JoinLink = { spaceId: string; spaceName: string; requireApproval: boolean }

const link = ref<JoinLink | null>(null)
const loadError = ref('')
const formError = ref('')
const result = ref('')
const pending = ref(false)
const existingAccount = ref(false)
const form = reactive({ accountId: '', displayName: '', password: '' })

onMounted(async () => {
  await refresh()
  if (me.value) form.accountId = me.value.accountId
  try {
    const res = await $fetch<{ data: JoinLink }>(`/api/s/${spaceId.value}/join`, {
      query: { token: token.value }
    })
    link.value = res.data
  } catch (err: any) {
    loadError.value = errorMessage(err)
  }
})

const join = async () => {
  formError.value = ''
  pending.value = true
  try {
    const res = await $fetch<{ ok: boolean; data: { status: string }; message?: string }>(
      `/api/s/${spaceId.value}/join`,
      {
        method: 'POST',
        body: {
          token: token.value,
          accountId: form.accountId,
          displayName: form.displayName,
          password: form.password,
          passwordMode: form.password ? 'custom' : 'same'
        }
      }
    )
    result.value = res.message || (res.data.status === 'pending' ? '申请已提交，等待审批' : '加入成功')
    await refresh()
    setTimeout(() => navigateTo(`/s/${spaceId.value}`), 900)
  } catch (err: any) {
    formError.value = errorMessage(err)
    if (err?.data?.code === 'ACCOUNT_EXISTS') existingAccount.value = true
  } finally {
    pending.value = false
  }
}

useHead({ title: '加入空间 · Amigo 的个人主页' })
</script>

<style scoped>
.join-wrap {
  max-width: 620px;
  margin: 0 auto;
}
</style>
