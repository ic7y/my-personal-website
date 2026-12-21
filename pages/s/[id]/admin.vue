<template>
  <div class="page-shell account-shell">
    <div class="section-heading">
      <h2>空间管理{{ overview?.space?.name ? ` · ${overview.space.name}` : '' }}</h2>
      <p>成员、分组、选题、互评与数据导出</p>
      <div v-if="overview" class="rename-bar">
        <template v-if="!renaming">
          <span class="muted">空间名称：{{ overview.space.name }}</span>
          <button type="button" class="btn btn-ghost" @click="startRename">修改名称</button>
        </template>
        <form v-else class="inline-form" @submit.prevent="saveRename">
          <input v-model.trim="newSpaceName" class="mini-select" type="text" maxlength="128" required aria-label="新的空间名称" />
          <button class="btn btn-primary" type="submit" :disabled="renamingPending">保存</button>
          <button type="button" class="btn btn-ghost" @click="renaming = false">取消</button>
        </form>
      </div>
    </div>

    <div v-if="denied" class="account-card narrow-card">
      <h3>需要管理员权限</h3>
      <p class="account-intro">可使用空间管理密码进入，或登录 role=admin 的管理员账号。</p>
      <div v-if="error" class="notice notice-error">{{ error }}</div>
      <form v-if="me" class="account-form" @submit.prevent="adminLogin">
        <div class="field">
          <label for="admin-pwd">空间管理密码</label>
          <input id="admin-pwd" v-model="adminPassword" type="password" required />
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" :disabled="pending">进入管理页</button>
          <NuxtLink :to="`/s/${spaceId}`" class="btn btn-ghost">返回空间</NuxtLink>
        </div>
      </form>
      <div v-else class="form-actions">
        <NuxtLink :to="`/login?spaceId=${spaceId}`" class="btn btn-primary">先登录账号</NuxtLink>
      </div>
    </div>

    <template v-else-if="overview">
      <div class="stat-row">
        <div class="stat-pill"><strong>{{ overview.stats.memberCount }}</strong><span>已加入成员</span></div>
        <div class="stat-pill"><strong>{{ overview.stats.pendingCount }}</strong><span>待审批</span></div>
        <div class="stat-pill"><strong>{{ overview.stats.groupCount }}</strong><span>小组数</span></div>
        <div class="stat-pill"><strong>{{ overview.stats.soloGroupCount }}</strong><span>单人组免评</span></div>
        <div class="stat-pill"><strong>{{ overview.stats.topicCount }}</strong><span>选题数</span></div>
        <div class="stat-pill"><strong>{{ overview.stats.evaluationCount }}</strong><span>评价数</span></div>
        <div class="stat-pill"><strong>{{ overview.stats.avgScore ?? '—' }}</strong><span>平均分</span></div>
      </div>

      <div v-if="error" class="notice notice-error">{{ error }}</div>
      <div v-if="success" class="notice notice-success">{{ success }}</div>

      <section class="account-card">
        <div class="section-heading"><h3>分组与互评设置</h3><p>留空表示不限制</p></div>
        <form class="settings-grid" @submit.prevent="saveSettings">
          <div class="field"><label>每组最大人数</label><input v-model="settingsForm.maxGroupMembers" type="number" min="1" placeholder="不限" /></div>
          <div class="field"><label>最多组数</label><input v-model="settingsForm.maxGroups" type="number" min="1" placeholder="不限" /></div>
          <div class="field"><label>最多换组次数</label><input v-model="settingsForm.maxGroupChanges" type="number" min="0" placeholder="不限" /></div>
          <label class="check-row"><input v-model="settingsForm.groupRenameCreatorOnly" type="checkbox" />仅建组人可改组名</label>
          <label class="check-row"><input v-model="settingsForm.topicSelectCreatorOnly" type="checkbox" />仅建组人可选选题</label>
          <div class="form-actions"><button class="btn btn-primary" type="submit">保存设置</button></div>
        </form>
      </section>

      <section class="account-card">
        <div class="section-heading"><h3>成员管理</h3><p>共 {{ overview.members.length }} 条记录</p></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>账号标识</th><th>显示名称</th><th>角色</th><th>状态</th><th>组号</th><th>换组</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="member in overview.members" :key="member.accountId">
                <td>{{ member.accountId }}</td>
                <td>{{ member.displayName }}</td>
                <td><span class="tag" :class="{ 'tag-warn': member.role === 'admin' }">{{ member.role === 'admin' ? '管理员' : '成员' }}</span></td>
                <td><span class="tag" :class="member.status === 'pending' ? 'tag-warn' : ''">{{ member.status === 'pending' ? '待审批' : '已加入' }}</span></td>
                <td>
                  <select class="mini-select" :value="member.groupNo ?? ''" @change="setGroup(member, $event)">
                    <option value="">未分组</option>
                    <option v-for="group in overview.groups" :key="group.groupNo" :value="group.groupNo">{{ group.groupNo }} · {{ group.groupName }}</option>
                  </select>
                </td>
                <td>{{ member.changeCount ?? 0 }}</td>
                <td>
                  <div class="row-actions">
                    <button v-if="member.status === 'pending'" type="button" @click="memberAction(member, 'approve')">通过</button>
                    <button v-if="member.role !== 'admin'" type="button" @click="memberAction(member, 'set-admin')">设为管理员</button>
                    <button v-else-if="member.accountId !== me?.accountId" type="button" @click="memberAction(member, 'unset-admin')">取消管理员</button>
                    <button v-if="member.accountId !== me?.accountId" type="button" @click="memberAction(member, 'remove')">移除</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="account-card">
        <div class="section-heading">
          <h3>分组全貌</h3>
          <a class="btn btn-ghost" :href="`/api/s/${spaceId}/admin/export-groups`">导出分组 Excel</a>
        </div>
        <form class="inline-form" @submit.prevent="autoGroup">
          <input v-model.number="groupCount" class="mini-select" type="number" min="1" max="99" aria-label="分组数量" />
          <button class="btn btn-ghost" type="submit">随机分组</button>
          <button class="btn btn-ghost" type="button" @click="clearGroups">清空分组</button>
          <button class="btn btn-ghost" type="button" @click="createEmptyGroup">新建空组</button>
        </form>
        <div v-if="!overview.groups.length" class="notice notice-info" style="margin-top: 0.8rem">尚未分组。</div>
        <div v-else class="group-grid">
          <div v-for="group in overview.groups" :key="group.groupNo" class="group-card">
            <div class="section-heading">
              <h4>第 {{ group.groupNo }} 组 · {{ group.groupName }}</h4>
              <span class="tag" :class="group.solo ? 'tag-warn' : ''">{{ group.memberCount }} 人{{ group.solo ? ' · 免评满分' : '' }}</span>
            </div>
            <p class="account-intro">已选选题：{{ group.topicTitle || '未选题' }}</p>
            <div class="row-actions">
              <input v-model="renameMap[group.groupNo]" class="mini-select" :placeholder="group.groupName" />
              <button type="button" @click="renameGroup(group)">改名</button>
              <button type="button" @click="deleteGroup(group)">删组</button>
            </div>
            <div class="table-wrap" style="margin-top: 0.6rem">
              <table class="data-table">
                <tbody>
                  <tr v-for="member in group.members" :key="member.accountId">
                    <td>{{ member.displayName }}</td>
                    <td class="row-actions">
                      <button type="button" @click="removeFromGroup(member)">移出</button>
                      <select class="mini-select" :value="member.accountId" :data-source="member.accountId" @change="swapMember($event)">
                        <option :value="member.accountId">交换…</option>
                        <option v-for="other in allGroupedMembers" :key="other.accountId" :value="other.accountId" :disabled="other.accountId === member.accountId">{{ other.displayName }}</option>
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <p class="account-intro" style="margin-top: 0.9rem">未分组成员：{{ overview.unassigned.map((m: any) => m.displayName).join('、') || '无' }}</p>
      </section>

      <div class="grid-2">
        <section class="account-card">
          <h3>Excel 导入分组结果</h3>
          <p class="account-intro">表中账号若尚未加入空间，可自动按姓名补建成员（初始密码 = 账号标识）。不会删除已有评价，换组明细在导入后显示。</p>
          <button type="button" class="format-toggle" @click="formatHelpOpen = !formatHelpOpen">
            {{ formatHelpOpen ? '收起' : '查看' }}导入格式说明 <span class="caret">{{ formatHelpOpen ? '▲' : '▼' }}</span>
          </button>
          <div v-show="formatHelpOpen" class="format-help">
            <table class="data-table">
              <thead><tr><th>列头</th><th>是否必填</th><th>说明</th></tr></thead>
              <tbody>
                <tr><td><code>组号</code></td><td>必填</td><td>1–999 的整数。可用别名：<code>小组号</code>、<code>分组号</code>、<code>groupNo</code>。</td></tr>
                <tr><td><code>账号标识</code></td><td>必填</td><td>学号 / 工号 / 自定义 ID。可用别名：<code>学号</code>、<code>工号</code>、<code>accountId</code> 等。</td></tr>
                <tr><td><code>姓名</code></td><td>可选</td><td>显示名称；账号不在空间内时按此名自动建号。别名：<code>显示名称</code>、<code>name</code>。</td></tr>
                <tr><td><code>组名</code></td><td>可选</td><td>小组名称，留空默认为「第 N 组」。别名：<code>groupName</code>。</td></tr>
                <tr><td><code>选题</code></td><td>可选</td><td>如 <code>选题1:标题</code> 或纯标题；按标题查找或自动新建并绑定到该组，每组只绑定一次。</td></tr>
              </tbody>
            </table>
            <p class="account-intro" style="margin: 0.6rem 0 0">
              示例（第一行设置组名与选题，同组其余行可留空）：<br />
              <code>组号　账号标识　姓名　组名　选题</code><br />
              <code>1　2611607192　王敬钧　一组　选题1:电动汽车充电行为实证研究</code><br />
              <code>1　2611607160　梁安里</code>
            </p>
            <p class="account-intro" style="margin: 0.4rem 0 0">支持 .xlsx / .xls / .csv；行号从第 2 行算起。重复账号、非法组号会在「展开明细」中列为异常。</p>
          </div>
          <form class="account-form" @submit.prevent="importGroups">
            <div class="field"><label for="group-file">选择文件</label><input id="group-file" type="file" accept=".xlsx,.xls,.csv" required @change="onGroupFileChange" /></div>
            <div class="field field-check">
              <label><input v-model="autoBindMembers" type="checkbox" /> 自动补建缺失成员（按表中姓名建号，初始密码 = 账号标识）</label>
            </div>
            <div class="form-actions"><button class="btn btn-primary" type="submit" :disabled="importing">上传并覆盖分组</button></div>
          </form>
          <div v-if="groupDiff" class="notice notice-success diff-box">
            <button type="button" class="result-toggle" @click="groupDiffExpanded = !groupDiffExpanded">
              <span>{{ groupDiff.message }}</span>
              <span class="result-toggle-hint">{{ groupDiffExpanded ? '收起详情' : '展开明细' }} <span class="caret">{{ groupDiffExpanded ? '▲' : '▼' }}</span></span>
            </button>
            <pre v-show="groupDiffExpanded" class="result-detail">{{ JSON.stringify(groupDiff.data, null, 2) }}</pre>
          </div>
        </section>

        <section class="account-card">
          <h3>成员自选分组名单</h3>
          <p class="account-intro">设置允许自选分组的成员后，他们将看到小组列表并自主建组/加入。当前名单 {{ overview.candidates.length }} 人。</p>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" @click="setCandidates('unassigned')">未分组成员</button>
            <button class="btn btn-ghost" type="button" @click="setCandidates('all')">全部成员</button>
          </div>
          <form class="account-form" style="margin-top: 0.8rem" @submit.prevent="uploadCandidates">
            <div class="field"><label for="candidate-file">或上传名单 Excel</label><input id="candidate-file" type="file" accept=".xlsx,.xls,.csv" @change="onCandidateFileChange" /></div>
            <div class="form-actions"><button class="btn btn-ghost" type="submit">上传名单</button></div>
          </form>
        </section>
      </div>

      <section class="account-card">
        <div class="section-heading"><h3>互评活动</h3><p>创建后可对当前分组成员互评，单人组按满分统计</p></div>
        <form class="settings-grid" @submit.prevent="createActivity">
          <div class="field"><label>活动名称</label><input v-model.trim="activityForm.name" type="text" required /></div>
          <div class="field"><label>活动管理密码</label><input v-model="activityForm.adminPassword" type="password" minlength="4" required /></div>
          <div class="form-actions"><button class="btn btn-primary" type="submit">创建活动</button></div>
        </form>
        <div v-if="!overview.activities.length" class="notice notice-info" style="margin-top: 0.8rem">暂无活动。</div>
        <div v-else class="table-wrap" style="margin-top: 0.8rem">
          <table class="data-table">
            <thead><tr><th>ID</th><th>名称</th><th>状态</th><th>评分数</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="activity in overview.activities" :key="activity.id">
                <td>{{ activity.id }}</td>
                <td>{{ activity.name }}</td>
                <td><span class="tag" :class="activity.active ? '' : 'tag-muted'">{{ activity.active ? '当前活动' : '未激活' }}</span></td>
                <td>{{ activity.evaluationCount }}</td>
                <td class="row-actions">
                  <button type="button" @click="activateActivity(activity)">启用</button>
                  <button type="button" @click="deleteActivity(activity)">删除</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="account-card">
        <div class="section-heading"><h3>选题管理</h3><p>上限为空表示不限组数</p></div>
        <form class="settings-grid" @submit.prevent="createTopic">
          <div class="field"><label>标题</label><input v-model.trim="topicForm.title" type="text" required /></div>
          <div class="field"><label>描述</label><input v-model.trim="topicForm.description" type="text" /></div>
          <div class="field"><label>最多可选组数</label><input v-model="topicForm.maxGroups" type="number" min="1" placeholder="不限" /></div>
          <div class="form-actions"><button class="btn btn-ghost" type="submit">添加选题</button></div>
        </form>
        <div v-if="!overview.topics.length" class="notice notice-info" style="margin-top: 0.8rem">暂无选题。</div>
        <div v-else class="table-wrap" style="margin-top: 0.8rem">
          <table class="data-table">
            <thead><tr><th>选题</th><th>已选/上限</th><th>剩余</th><th>指定给小组</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="topic in overview.topics" :key="topic.id">
                <td><strong>{{ topic.title }}</strong><br /><small class="muted">{{ topic.description }}</small></td>
                <td>{{ topic.selectedGroups }}/{{ topic.maxGroups ?? '不限' }}</td>
                <td>{{ topic.remaining ?? '不限' }}</td>
                <td>
                  <select class="mini-select" @change="assignTopic(topic, $event)">
                    <option value="">不指定</option>
                    <option v-for="group in overview.groups" :key="group.groupNo" :value="group.groupNo" :selected="group.topicId === topic.id">第 {{ group.groupNo }} 组</option>
                  </select>
                </td>
                <td class="row-actions">
                  <button type="button" @click="editTopic(topic)">编辑</button>
                  <button type="button" @click="deleteTopic(topic)">删除</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="account-card">
        <div class="section-heading"><h3>评分管理与统计</h3><p>当前活动：{{ currentActivityName }}</p></div>
        <div v-if="stats" class="stat-row">
          <div class="stat-pill"><strong>{{ stats.summary.fullyUnsubmitted.length }}</strong><span>完全未提交</span></div>
          <div class="stat-pill"><strong>{{ stats.summary.incomplete.length }}</strong><span>未评完</span></div>
          <div class="stat-pill"><strong>{{ stats.summary.soloCount }}</strong><span>单人组免评</span></div>
        </div>
        <p class="account-intro" v-if="stats">
          完全未提交：{{ stats.summary.fullyUnsubmitted.map((m: any) => m.displayName).join('、') || '无' }}<br />
          未评完：{{ stats.summary.incomplete.map((m: any) => `${m.displayName}(${m.submitted}/${m.peers})`).join('、') || '无' }}
        </p>
        <div v-if="stats?.evaluations.length" class="table-wrap">
          <table class="data-table">
            <thead><tr><th>评价人</th><th>被评价人</th><th>组号</th><th>分数</th><th>当前同组</th><th>备注</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="(item, index) in stats.evaluations" :key="index">
                <td>{{ item.raterName || item.raterId }}</td>
                <td>{{ item.rateeName || item.rateeId }}</td>
                <td>{{ item.groupNo }}</td>
                <td>{{ item.score }}</td>
                <td><span class="tag" :class="item.currentSameGroup === '否' ? 'tag-muted' : ''">{{ item.currentSameGroup }}</span></td>
                <td>{{ item.comment || '—' }}</td>
                <td class="row-actions">
                  <button type="button" @click="editScore(item)">改分</button>
                  <button type="button" @click="deleteScore(item)">删除</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="notice notice-info">当前活动暂无评分。</div>

        <h3 style="margin-top: 1.2rem">批量覆盖评分（Excel）</h3>
        <form class="account-form" @submit.prevent="uploadScores">
          <div class="field"><label for="score-file">列头：评价人账号标识、被评价人账号标识、分数</label><input id="score-file" type="file" accept=".xlsx,.xls,.csv" @change="onScoreFileChange" /></div>
          <div class="form-actions"><button class="btn btn-ghost" type="submit">批量更新</button></div>
        </form>

        <h3 style="margin-top: 1.2rem">评分修改日志</h3>
        <div v-if="!stats?.logs.length" class="notice notice-info">暂无修改记录。</div>
        <div v-else class="table-wrap">
          <table class="data-table">
            <thead><tr><th>时间</th><th>评价人</th><th>被评价人</th><th>原分数 → 新分数</th><th>操作人</th></tr></thead>
            <tbody>
              <tr v-for="log in stats.logs" :key="log.id">
                <td>{{ formatTime(log.createdAt) }}</td><td>{{ log.raterId }}</td><td>{{ log.rateeId }}</td>
                <td>{{ log.oldScore }} → {{ log.newScore }}</td><td>{{ log.operatorId }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="account-card">
        <div class="section-heading"><h3>数据导出</h3></div>
        <div class="form-actions">
          <a class="btn btn-ghost" :href="`/api/s/${spaceId}/admin/export`">评价明细 CSV</a>
          <a class="btn btn-ghost" :href="`/api/s/${spaceId}/admin/export-summary`">互评汇总 Excel</a>
          <a class="btn btn-ghost" :href="`/api/s/${spaceId}/admin/export-groups`">分组结果 Excel</a>
        </div>
        <p class="account-intro" style="margin-top: 0.6rem">可分别导出评价明细、互评汇总和分组结果。</p>
      </section>

      <section class="account-card">
        <h3>成员加入链接</h3>
        <label class="check-row"><input v-model="requireApproval" type="checkbox" />新链接需要管理员审批</label>
        <div class="form-actions"><button class="btn btn-ghost" type="button" @click="createLink">生成加入链接</button></div>
        <div v-for="link in overview.links" :key="link.token" class="link-row">
          <code>/s/{{ spaceId }}/join?token={{ link.token }}</code>
          <span class="tag" :class="link.active ? '' : 'tag-muted'">{{ link.requireApproval ? '需审批' : '直接加入' }}{{ link.active ? '' : ' · 已停用' }}</span>
          <div class="row-actions">
            <button type="button" @click="copyText(`${origin}/s/${spaceId}/join?token=${link.token}`)">复制</button>
            <button v-if="link.active" type="button" @click="toggleLink(link)">停用</button>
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
const { me, refresh: refreshAccount } = useAccount()

const overview = ref<any>(null)
const currentActivityName = computed(() => {
  const currentId = overview.value?.currentActivityId
  return overview.value?.activities?.find((a: any) => a.id === currentId)?.name || '未设置'
})
const stats = ref<any>(null)
const denied = ref(false)
const pending = ref(false)
const error = ref('')
const success = ref('')
const adminPassword = ref('')
const origin = ref('')
const requireApproval = ref(false)
const groupCount = ref(3)
const renameMap = reactive<Record<number, string>>({})
const diff = ref<any>(null)
const groupDiff = ref<any>(null)
const groupDiffExpanded = ref(false)
const formatHelpOpen = ref(false)
const renaming = ref(false)
const renamingPending = ref(false)
const newSpaceName = ref('')
const autoBindMembers = ref(true)
const importing = ref(false)
const importFile = ref<File | null>(null)
const groupFile = ref<File | null>(null)
const candidateFile = ref<File | null>(null)
const scoreFile = ref<File | null>(null)

const settingsForm = reactive({ maxGroupMembers: '', maxGroups: '', maxGroupChanges: '', groupRenameCreatorOnly: false, topicSelectCreatorOnly: false })
const activityForm = reactive({ name: '', adminPassword: '' })
const topicForm = reactive({ title: '', description: '', maxGroups: '' })

const notify = (message: string) => { success.value = message; error.value = ''; setTimeout(() => { success.value = '' }, 4000) }
const fail = (err: any) => { error.value = errorMessage(err); success.value = '' }
const formatTime = (value: any) => value ? new Date(value).toLocaleString('zh-CN') : '—'

const load = async () => {
  pending.value = true
  error.value = ''
  try {
    const res = await $fetch<{ data: any }>(`/api/s/${spaceId.value}/admin/overview`)
    overview.value = res.data
    denied.value = false
    const settings = res.data.settings || {}
    settingsForm.maxGroupMembers = settings.max_group_members ?? ''
    settingsForm.maxGroups = settings.max_groups ?? ''
    settingsForm.maxGroupChanges = settings.max_group_changes ?? ''
    settingsForm.groupRenameCreatorOnly = !!settings.group_rename_creator_only
    settingsForm.topicSelectCreatorOnly = !!settings.topic_select_creator_only
    for (const group of res.data.groups || []) renameMap[group.groupNo] = group.groupName
    try {
      const statRes = await $fetch<{ data: any }>(`/api/s/${spaceId.value}/admin/stats`)
      stats.value = statRes.data
    } catch { stats.value = null }
  } catch (err: any) {
    denied.value = true
    if (![401, 403].includes(err?.response?.status)) fail(err)
  } finally {
    pending.value = false
  }
}

onMounted(async () => {
  origin.value = window.location.origin
  await refreshAccount()
  await load()
})

const post = async (path: string, body: any, message?: string) => {
  const res = await $fetch<{ message?: string }>(`/api/s/${spaceId.value}/admin/${path}`, { method: 'POST', body })
  notify(message || res.message || '操作成功')
  await load()
}

const adminLogin = async () => {
  try {
    await $fetch(`/api/s/${spaceId.value}/admin-login`, { method: 'POST', body: { adminPassword: adminPassword.value } })
    await refreshAccount()
    await load()
  } catch (err: any) { fail(err) }
}

const startRename = () => {
  newSpaceName.value = overview.value?.space?.name || ''
  renaming.value = true
}
const saveRename = async () => {
  if (!newSpaceName.value) return
  renamingPending.value = true
  try {
    await $fetch(`/api/s/${spaceId.value}/admin/rename`, { method: 'POST', body: { name: newSpaceName.value } })
    renaming.value = false
    notify('空间名称已更新')
    await load()
    await refreshAccount()
  } catch (err: any) { fail(err) } finally { renamingPending.value = false }
}

const saveSettings = () => post('settings', settingsForm, '分组设置已保存')
const memberAction = (member: any, action: string) => post('members', { accountId: member.accountId, action })
const setGroup = (member: any, event: Event) => post('groups', { action: 'manual', accountId: member.accountId, groupNo: (event.target as HTMLSelectElement).value || null })
const autoGroup = () => post('groups', { action: 'auto', groupCount: groupCount.value })
const clearGroups = () => { if (confirm('确认清空所有成员分组？历史评价会保留。')) return post('groups', { action: 'clear' }) }
const createEmptyGroup = () => post('groups', { action: 'create' })
const renameGroup = (group: any) => post('groups', { action: 'rename', groupNo: group.groupNo, groupName: renameMap[group.groupNo] })
const deleteGroup = (group: any) => { if (confirm(`确认删除第 ${group.groupNo} 组？组内成员将变为未分组。`)) return post('groups', { action: 'delete', groupNo: group.groupNo }) }
const removeFromGroup = (member: any) => post('groups', { action: 'remove-member', accountId: member.accountId })
const swapMember = (event: Event) => {
  const accountId = (event.target as HTMLSelectElement).value
  const source = (event.target as HTMLSelectElement).dataset.source
  if (!source || accountId === source) return
  return post('groups', { action: 'swap', accountId: source, secondAccountId: accountId })
}

const allGroupedMembers = computed(() => (overview.value?.groups || []).flatMap((g: any) => g.members))

const onFileChange = (event: Event, target: 'import' | 'group' | 'candidate' | 'score') => {
  const file = (event.target as HTMLInputElement).files?.[0] || null
  if (target === 'import') importFile.value = file
  if (target === 'group') groupFile.value = file
  if (target === 'candidate') candidateFile.value = file
  if (target === 'score') scoreFile.value = file
}
const onImportFileChange = (e: Event) => onFileChange(e, 'import')
const onGroupFileChange = (e: Event) => onFileChange(e, 'group')
const onCandidateFileChange = (e: Event) => onFileChange(e, 'candidate')
const onScoreFileChange = (e: Event) => onFileChange(e, 'score')

const uploadExcel = async (path: string, file: File | null, extra: Record<string, string> = {}) => {
  if (!file) return
  importing.value = true
  error.value = ''
  try {
    const form = new FormData()
    form.append('file', file)
    for (const [key, value] of Object.entries(extra)) form.append(key, value)
    const res = await $fetch<{ data: any; message?: string }>(`/api/s/${spaceId.value}/admin/${path}`, { method: 'POST', body: form })
    return res
  } catch (err: any) { fail(err) } finally { importing.value = false }
}

const importMembers = async () => {
  const res = await uploadExcel('import', importFile.value, { mode: 'append' })
  if (res) { diff.value = { message: res.message, data: res.data }; notify(res.message || '导入完成'); await load() }
}
const importGroups = async () => {
  const res = await uploadExcel('group-import', groupFile.value, { autoBind: String(autoBindMembers.value) })
  if (res) { groupDiff.value = { message: res.message, data: res.data }; groupDiffExpanded.value = false; notify(res.message || '分组导入完成'); await load() }
}
const uploadCandidates = async () => {
  const res = await uploadExcel('candidates', candidateFile.value)
  if (res) { notify(res.message || '名单已更新'); await load() }
}
const uploadScores = async () => {
  const res = await uploadExcel('scores', scoreFile.value, { action: 'bulk-import' })
  if (res) { notify(res.message || '评分已更新'); await load() }
}
const setCandidates = (action: string) => post('candidates', { action })

const createLink = () => post('links', { requireApproval: requireApproval.value }, '加入链接已生成')
const toggleLink = (link: any) => post('links', { action: 'deactivate', token: link.token }, '链接已停用')
const copyText = async (text: string) => {
  try { await navigator.clipboard.writeText(text); notify('链接已复制') } catch { error.value = '复制失败，请手动复制' }
}

const createActivity = async () => {
  try { await post('activities', activityForm, '互评活动已创建'); activityForm.name = ''; activityForm.adminPassword = '' } catch (err: any) { fail(err) }
}
const activateActivity = (activity: any) => post('activities', { action: 'activate', activityId: activity.id }, '已启用该活动')
const deleteActivity = (activity: any) => {
  if (!confirm(`确认删除活动「${activity.name}」及其全部评分？`)) return
  const password = prompt('请输入活动管理密码（超级管理员可留空）') || ''
  return post('activities', { action: 'delete', activityId: activity.id, adminPassword: password }, '活动已删除')
}

const createTopic = async () => {
  try { await post('topics', topicForm, '选题已添加'); topicForm.title = ''; topicForm.description = ''; topicForm.maxGroups = '' } catch (err: any) { fail(err) }
}
const editTopic = (topic: any) => {
  const title = prompt('选题标题', topic.title)
  if (title === null) return
  const maxGroups = prompt('最多可选组数（留空不限）', topic.maxGroups ?? '')
  if (maxGroups === null) return
  return post('topics', { action: 'edit', topicId: topic.id, title, maxGroups }, '选题已更新')
}
const deleteTopic = (topic: any) => {
  if (!confirm(`确认删除「${topic.title}」？已选择的小组会自动解绑。`)) return
  return post('topics', { action: 'delete', topicId: topic.id })
}
const assignTopic = (topic: any, event: Event) => {
  const value = (event.target as HTMLSelectElement).value
  const groupNo = value === '' ? Number(overview.value?.groups?.find((g: any) => g.topicId === topic.id)?.groupNo || 0) : Number(value)
  if (!groupNo) return
  return post('topics', { action: 'set-group', groupNo, topicId: value === '' ? null : topic.id })
}

const editScore = (item: any) => {
  const input = prompt(`将 ${item.raterId} → ${item.rateeId} 的分数从 ${item.score} 改为（0-100）`, String(item.score))
  if (input === null) return
  return post('scores', { raterId: item.raterId, rateeId: item.rateeId, score: Number(input) }, '评分已更新')
}
const deleteScore = (item: any) => {
  if (!confirm('确认删除这条评价记录？')) return
  return post('scores', { action: 'delete', raterId: item.raterId, rateeId: item.rateeId }, '评价已删除')
}

useHead({ title: '空间管理 · Amigo 的个人主页' })
</script>

<style scoped>
.narrow-card { max-width: 520px; }
.mini-select { padding: 0.35rem 0.55rem; border: 1px solid var(--line); border-radius: 8px; background: #fff; color: var(--ink); font: inherit; font-size: 0.78rem; }
.inline-form { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
.link-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0.6rem; padding: 0.55rem 0.65rem; border: 1px solid var(--line); border-radius: 10px; }
.link-row code { flex: 1; min-width: 220px; word-break: break-all; font-size: 0.75rem; }
.diff-box { margin-top: 0.9rem; }
.result-toggle { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 0.8rem; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 0.86rem; text-align: left; cursor: pointer; }
.result-toggle-hint { flex: none; color: var(--brand-600); font-size: 0.78rem; }
.result-toggle-hint .caret { display: inline-block; width: 0.9em; }
.result-detail { max-height: 340px; overflow: auto; margin: 0.7rem 0 0; padding: 0.7rem 0.8rem; border: 1px solid var(--line); border-radius: 8px; background: #fff; font-size: 0.74rem; line-height: 1.5; }
.format-toggle { padding: 0; border: 0; background: none; color: var(--brand-600); font: inherit; font-size: 0.82rem; cursor: pointer; }
.format-toggle .caret { display: inline-block; width: 0.9em; }
.format-help { margin-top: 0.7rem; padding: 0.8rem; border: 1px solid var(--line); border-radius: 10px; background: #fbfdfb; }
.format-help code { font-size: 0.74rem; word-break: break-all; }
.format-help .data-table { font-size: 0.78rem; }
.rename-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 0.5rem; }
.rename-bar .muted { font-size: 0.86rem; }
.btn-text { padding: 0; border: 0; background: none; color: #b91c1c; font: inherit; font-size: 0.8rem; cursor: pointer; }
.check-row { display: flex; align-items: center; gap: 0.5rem; color: var(--ink-soft); font-size: 0.86rem; }
.check-row input { width: auto; accent-color: var(--brand-600); }
.settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.8rem; align-items: end; }
.group-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 0.9rem; margin-top: 0.9rem; }
.group-card { padding: 0.9rem; border: 1px solid var(--line); border-radius: 12px; background: #fbfdfb; }
.group-card h4 { margin: 0; font-size: 0.95rem; }
</style>
