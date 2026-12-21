<template>
  <div class="page-shell account-shell">
    <div class="section-heading">
      <h2>{{ info?.space?.name || '空间' }}</h2>
      <p>空间 ID：{{ spaceId }}</p>
    </div>

    <div v-if="loading" class="account-card">加载中…</div>

    <template v-else-if="info">
      <section v-if="!info.viewer.loggedIn" class="account-card narrow-card">
        <h3>登录进入空间</h3>
        <p class="account-intro">使用全局账号标识和密码登录。还不是本空间成员？可通过加入链接加入。</p>
        <div v-if="error" class="notice notice-error">{{ error }}</div>
        <form class="account-form" @submit.prevent="loginToSpace">
          <div class="field">
            <label for="space-login-id">账号标识</label>
            <input id="space-login-id" v-model.trim="loginForm.accountId" type="text" required />
          </div>
          <div class="field">
            <label for="space-login-password">密码</label>
            <input id="space-login-password" v-model="loginForm.password" type="password" required />
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit" :disabled="pending">{{ pending ? '登录中…' : '登录空间' }}</button>
            <NuxtLink :to="joinPath" class="btn btn-ghost">通过链接加入</NuxtLink>
          </div>
        </form>
        <div class="inline-links">
          <NuxtLink :to="`/login?spaceId=${spaceId}`">全局登录</NuxtLink>
          <NuxtLink to="/register">注册账号</NuxtLink>
        </div>
      </section>

      <section v-else-if="!info.viewer.isMember" class="account-card narrow-card">
        <h3>你还未加入该空间</h3>
        <p class="account-intro">
          当前账号 @{{ info.viewer.accountId }} 不属于该空间。
          {{ info.viewer.status === 'pending' ? '你的加入申请正在等待管理员审批。' : '请联系管理员获取加入链接。' }}
        </p>
        <div class="form-actions">
          <NuxtLink :to="joinPath" class="btn btn-primary">使用加入链接加入</NuxtLink>
          <NuxtLink to="/spaces" class="btn btn-ghost">我的空间</NuxtLink>
        </div>
      </section>

      <template v-else>
        <div class="stat-row">
          <div class="stat-pill"><strong>{{ groupData?.groupNo ?? '未分组' }}</strong><span>我的组号</span></div>
          <div class="stat-pill"><strong>{{ groupData?.groupName || '—' }}</strong><span>我的组名</span></div>
          <div class="stat-pill"><strong>{{ info.viewer.role === 'admin' ? '管理员' : '成员' }}</strong><span>本空间角色</span></div>
          <div class="stat-pill"><strong style="font-size: 1rem">{{ groupData?.topic?.title || '未选题' }}</strong><span>小组选题</span></div>
        </div>

        <div v-if="error" class="notice notice-error">{{ error }}</div>
        <div v-if="success" class="notice notice-success">{{ success }}</div>

        <div class="form-actions" style="margin-bottom: 1.1rem">
          <NuxtLink :to="`/s/${spaceId}/groups`" class="btn btn-primary">管理分组与选题</NuxtLink>
          <NuxtLink v-if="info.viewer.isAdmin" :to="`/s/${spaceId}/admin`" class="btn btn-ghost">进入管理页</NuxtLink>
        </div>

        <div class="grid-2">
          <section class="account-card">
            <h3>我的小组</h3>
            <p v-if="!groupData?.groupNo" class="account-intro">你还没有分组，请前往「管理分组与选题」新建或加入小组。</p>
            <template v-else>
              <p class="account-intro">第 {{ groupData.groupNo }} 组，共 {{ groupData.peers?.length || 0 }} 人。</p>
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>账号标识</th><th>显示名称</th><th>角色</th></tr></thead>
                  <tbody>
                    <tr v-for="peer in groupData.peers" :key="peer.accountId">
                      <td>{{ peer.accountId }}</td>
                      <td>{{ peer.displayName }}</td>
                      <td>{{ peer.role === 'admin' ? '管理员' : '成员' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>

            <h3 style="margin-top: 1.2rem">互评活动</h3>
            <p v-if="!evalData?.activity" class="notice notice-info">当前空间暂无进行中的互评活动。</p>
            <template v-else>
              <p class="account-intro">{{ evalData.activity.name }} · 已提交 {{ evalData.mySubmittedCount }} 条</p>
              <p v-if="evalData.solo" class="notice notice-success">单人组无互评对象，按满分 100 处理，无需提交评价。</p>
              <div v-else-if="!evalData.peers?.length" class="notice notice-info">当前同组暂无其他成员。</div>
              <div v-else class="peer-list">
                <div v-for="peer in evalData.peers" :key="peer.accountId" class="peer-row">
                  <span>{{ peer.displayName }}（{{ peer.accountId }}）</span>
                  <input v-model.number="scoreMap[peer.accountId]" class="mini-input" type="number" min="0" max="100" placeholder="0-100" />
                  <button class="btn btn-ghost" type="button" :disabled="pending" @click="submitEvaluation(peer.accountId)">提交评价</button>
                </div>
              </div>
            </template>
          </section>

          <section class="account-card">
            <h3>评价记录</h3>
            <p class="account-intro">管理员可查看全部记录；普通成员只能查看与自己相关的记录。</p>
            <div v-if="!evaluations.length" class="notice notice-info">暂无评价记录。</div>
            <div v-else class="table-wrap">
              <table class="data-table">
                <thead><tr><th>评价人</th><th>被评价人</th><th>分数</th><th>当前同组</th></tr></thead>
                <tbody>
                  <tr v-for="(item, index) in evaluations" :key="`${item.raterId}-${item.rateeId}-${index}`">
                    <td>{{ item.raterName || item.raterId }}</td>
                    <td>{{ item.rateeName || item.rateeId }}</td>
                    <td><strong>{{ item.score }}</strong></td>
                    <td>{{ item.currentSameGroup || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="info.viewer.isAdmin" class="form-actions" style="margin-top: 1.2rem">
              <a class="btn btn-ghost" :href="`/api/s/${spaceId}/admin/export`">导出评价 CSV</a>
              <a class="btn btn-ghost" :href="`/api/s/${spaceId}/admin/export-summary`">导出汇总 Excel</a>
            </div>
          </section>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { errorMessage, useAccount } from '~/composables/useAccount'

const route = useRoute()
const spaceId = computed(() => String(route.params.id || ''))
const joinPath = computed(() => `/s/${spaceId.value}/join`)
const { refresh: refreshAccount } = useAccount()

type SpaceInfo = {
  space: { id: string; name: string }
  viewer: {
    loggedIn: boolean
    accountId: string | null
    role: string | null
    status: string | null
    groupNo: number | null
    isMember: boolean
    isAdmin: boolean
  }
}

const info = ref<SpaceInfo | null>(null)
const groupData = ref<any>(null)
const evalData = ref<any>(null)
const evaluations = ref<any[]>([])
const scoreMap = reactive<Record<string, number>>({})
const loading = ref(true)
const pending = ref(false)
const error = ref('')
const success = ref('')
const loginForm = reactive({ accountId: '', password: '' })

const showError = (err: any) => { error.value = errorMessage(err); success.value = '' }

const loadMemberData = async () => {
  const [groups, evaluationsRes] = await Promise.all([
    $fetch<{ data: any }>(`/api/s/${spaceId.value}/groups`),
    $fetch<{ data: any }>(`/api/s/${spaceId.value}/evaluations`)
  ])
  groupData.value = groups.data
  evalData.value = evaluationsRes.data
  evaluations.value = evaluationsRes.data.evaluations || []
  for (const peer of evaluationsRes.data.peers || []) {
    if (scoreMap[peer.accountId] === undefined) scoreMap[peer.accountId] = 80
  }
}

const load = async () => {
  loading.value = true
  error.value = ''
  try {
    const res = await $fetch<{ data: SpaceInfo }>(`/api/s/${spaceId.value}`)
    info.value = res.data
    if (info.value?.viewer.isMember) await loadMemberData()
  } catch (err: any) {
    showError(err)
  } finally {
    loading.value = false
  }
}

onMounted(load)

const loginToSpace = async () => {
  pending.value = true
  error.value = ''
  try {
    await $fetch(`/api/s/${spaceId.value}/login`, { method: 'POST', body: loginForm })
    await refreshAccount()
    await load()
  } catch (err: any) { showError(err) } finally { pending.value = false }
}

const submitEvaluation = async (rateeId: string) => {
  pending.value = true
  error.value = ''
  success.value = ''
  try {
    const res = await $fetch<{ message?: string }>(`/api/s/${spaceId.value}/evaluations`, {
      method: 'POST',
      body: { rateeId, score: scoreMap[rateeId] }
    })
    success.value = res.message || '评价已保存'
    await load()
  } catch (err: any) { showError(err) } finally { pending.value = false }
}

useHead(() => ({ title: `${info.value?.space?.name || '空间'} · Amigo 的个人主页` }))
</script>

<style scoped>
.narrow-card { max-width: 560px; }
.peer-list { display: grid; gap: 0.55rem; }
.peer-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.55rem 0.7rem; border: 1px solid var(--line); border-radius: 10px; background: #fbfdfb; }
.peer-row span { flex: 1; min-width: 160px; font-size: 0.88rem; }
.mini-input { width: 90px; padding: 0.45rem 0.55rem; border: 1px solid var(--line); border-radius: 8px; font: inherit; font-size: 0.85rem; }
</style>
