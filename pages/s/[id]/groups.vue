<template>
  <div class="page-shell account-shell">
    <div class="page-header">
      <div class="page-header-main">
        <NuxtLink :to="`/s/${spaceId}`" class="btn btn-ghost back-button" aria-label="返回上一层">
          ← 返回上一层
        </NuxtLink>
        <h2>分组与选题</h2>
      </div>
      <p>{{ info?.groupName ? `当前：${info.groupName}` : '选择或创建一个小组' }}</p>
    </div>

    <div v-if="loading" class="account-card">加载中…</div>
    <template v-else-if="info">
      <div v-if="error" class="notice notice-error">{{ error }}</div>
      <div v-if="success" class="notice notice-success">{{ success }}</div>

      <section v-if="info.groupNo" class="account-card">
        <div class="section-heading">
          <h3>第 {{ info.groupNo }} 组 · {{ info.groupName }}</h3>
          <span class="tag" :class="info.solo ? 'tag-warn' : ''">{{ info.peers.length }} 人{{ info.solo ? ' · 免评满分 100' : '' }}</span>
        </div>
        <p class="account-intro">{{ info.peers.map((p: any) => p.displayName).join('、') }}</p>
        <div v-if="info.canRenameGroup" class="inline-form">
          <input v-model.trim="newGroupName" class="mini-select" :placeholder="info.groupName" />
          <button class="btn btn-ghost" type="button" @click="renameGroup">修改组名</button>
        </div>
        <div class="form-actions" style="margin-top: 0.8rem">
          <NuxtLink :to="`/s/${spaceId}`" class="btn btn-primary">返回空间</NuxtLink>
          <button class="btn btn-ghost" type="button" :disabled="!info.canLeave" @click="leaveGroup">退出当前组</button>
        </div>
        <p v-if="!info.canLeave" class="field-hint">已达到最多换组次数 {{ info.maxChanges }} 次，无法继续退出。</p>
      </section>

      <section class="account-card">
        <h3>所有小组</h3>
        <p class="account-intro">
          {{ info.settings.maxGroupMembers ? `每组最多 ${info.settings.maxGroupMembers} 人` : '人数不限' }}
          · {{ info.settings.maxGroups ? `最多 ${info.settings.maxGroups} 组` : '组数不限' }}
          · 已换组 {{ info.changeCount }} 次
        </p>
        <div v-if="!info.groups.length" class="notice notice-info">还没有小组，你可以新建一个。</div>
        <div class="group-grid">
          <div v-for="group in info.groups" :key="group.groupNo" class="group-card">
            <div class="section-heading">
              <h4>第 {{ group.groupNo }} 组 · {{ group.groupName }}</h4>
              <span class="tag" :class="group.memberCount >= (info.settings.maxGroupMembers || 999) ? 'tag-muted' : ''">
                {{ group.memberCount }}{{ info.settings.maxGroupMembers ? `/${info.settings.maxGroupMembers}` : '' }} 人
              </span>
            </div>
            <p class="account-intro">{{ group.members.map((m: any) => m.displayName).join('、') || '暂无成员' }}</p>
            <p class="account-intro">选题：{{ group.topicTitle || '未选题' }}</p>
            <button
              class="btn btn-ghost"
              type="button"
              :disabled="!!info.groupNo || !info.canLeave || group.memberCount >= (info.settings.maxGroupMembers || 999) || !isCandidate"
              @click="joinGroup(group.groupNo)"
            >
              {{ group.memberCount >= (info.settings.maxGroupMembers || 999) ? '已满员' : '加入该组' }}
            </button>
          </div>
        </div>
        <form v-if="!info.groupNo && info.canLeave && isCandidate" class="inline-form" style="margin-top: 1rem" @submit.prevent="createGroup">
          <input v-model.trim="newGroupName" class="mini-select" placeholder="组名（可选，默认第 N 组）" />
          <button class="btn btn-primary" type="submit">新建小组</button>
        </form>
        <p v-if="info.candidates.length && !isCandidate" class="notice notice-warn">你不在本次自选分组名单中，请联系管理员。</p>
      </section>

      <section class="account-card">
        <h3>小组选题</h3>
        <p class="account-intro">
          {{ info.groupNo ? '选定后本组所有成员都能看到；改选会释放原选题名额。' : '需要先加入小组才能选题。' }}
          {{ info.topicSelectCreatorOnly && !info.canRenameGroup ? '仅建组人可选。' : '' }}
        </p>
        <div v-if="!topicData?.topics.length" class="notice notice-info">暂无选题。</div>
        <div v-else class="topic-grid">
          <div v-for="topic in topicData.topics" :key="topic.id" class="group-card">
            <h4>{{ topic.title }}</h4>
            <p class="account-intro">{{ topic.description || '无描述' }}</p>
            <p class="account-intro">已选 {{ topic.selectedGroups }}/{{ topic.maxGroups ?? '不限' }} 组</p>
            <button
              class="btn btn-ghost"
              type="button"
              :disabled="!info.groupNo || (topic.remaining !== null && topic.remaining <= 0 && topic.id !== topicData.currentTopicId)"
              @click="selectTopic(topic)"
            >
              {{ topic.id === topicData.currentTopicId ? '当前选题' : '选择该选题' }}
            </button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { errorMessage, useAccount } from '~/composables/useAccount'

const route = useRoute()
const spaceId = computed(() => String(route.params.id || ''))
const { me } = useAccount()
const accountId = computed(() => me.value?.accountId || '')

const info = ref<any>(null)
const topicData = ref<any>(null)
const loading = ref(true)
const error = ref('')
const success = ref('')
const newGroupName = ref('')

const notify = (message: string) => { success.value = message; error.value = ''; setTimeout(() => { success.value = '' }, 3000) }
const fail = (err: any) => { error.value = errorMessage(err); success.value = '' }

const load = async () => {
  loading.value = true
  try {
    const [groups, topics] = await Promise.all([
      $fetch<{ data: any }>(`/api/s/${spaceId.value}/groups`),
      $fetch<{ data: any }>(`/api/s/${spaceId.value}/topics`)
    ])
    info.value = groups.data
    topicData.value = topics.data
    newGroupName.value = ''
  } catch (err: any) { fail(err) } finally { loading.value = false }
}

onMounted(load)

const isCandidate = computed(() => {
  if (!info.value?.candidates?.length) return true
  return info.value.candidates.some((c: any) => c.accountId === accountId.value)
})

const action = async (body: any, message: string) => {
  error.value = ''
  try {
    const res = await $fetch<{ message?: string }>(`/api/s/${spaceId.value}/groups/action`, { method: 'POST', body })
    notify(res.message || message)
    await load()
  } catch (err: any) { fail(err) }
}

const createGroup = () => action({ action: 'create', groupName: newGroupName.value }, '小组已创建')
const joinGroup = (groupNo: number) => action({ action: 'join', groupNo }, '已加入小组')
const renameGroup = () => action({ action: 'rename', groupName: newGroupName.value }, '组名已更新')

const leaveGroup = () => {
  if (!confirm('确认退出当前组？历史评价会保留，之后可以重新选择小组。')) return
  error.value = ''
  $fetch(`/api/s/${spaceId.value}/groups/leave`, { method: 'POST' })
    .then((res: any) => { notify(res.message || '已退出当前组'); return load() })
    .catch(fail)
}

const selectTopic = async (topic: any) => {
  error.value = ''
  try {
    const res = await $fetch<{ message?: string }>(`/api/s/${spaceId.value}/topics`, { method: 'POST', body: { topicId: topic.id } })
    notify(res.message || '选题已保存')
    await load()
  } catch (err: any) { fail(err) }
}

useHead({ title: '分组与选题 · Amigo 的个人主页' })
</script>

<style scoped>
.page-header {
  position: sticky;
  top: 66px;
  z-index: 40;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin: -0.35rem 0 0;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--line);
  background: rgba(245, 248, 245, 0.94);
  box-shadow: 0 12px 24px -26px rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(10px);
}
.page-header-main { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
.page-header h2 { margin: 0; color: var(--ink); font-size: 1.35rem; font-weight: 700; letter-spacing: -0.01em; }
.page-header p { margin: 0; color: var(--muted); font-size: 0.92rem; }
.back-button { padding: 0.42rem 0.9rem; font-size: 0.85rem; white-space: nowrap; }
@media (max-width: 760px) {
  .page-header { top: 103px; }
}
.mini-select { padding: 0.55rem 0.7rem; border: 1px solid var(--line); border-radius: 10px; background: #fff; color: var(--ink); font: inherit; font-size: 0.86rem; }
.inline-form { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.group-grid, .topic-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.9rem; margin-top: 0.9rem; }
.group-card { padding: 0.9rem; border: 1px solid var(--line); border-radius: 12px; background: #fbfdfb; }
.group-card h4 { margin: 0 0 0.4rem; font-size: 0.95rem; }
.notice-warn { border: 1px solid #fde68a; background: #fffbeb; color: #92400e; padding: 0.6rem 0.8rem; border-radius: 10px; font-size: 0.86rem; }
</style>
