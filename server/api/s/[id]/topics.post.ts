import { execute, query } from '../../../utils/db'
import { apiFail, apiOk } from '../../../utils/response'
import { getMembership, isSpaceAdmin } from '../../../utils/accounts'
import { requireMember } from '../../../utils/space-admin'
import { getSettings } from '../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const membership = await getMembership(spaceId, session.accountId)
  const groupNo = membership?.group_no
  if (groupNo === null || groupNo === undefined) {
    return apiFail(event, 400, '你需要先加入一个小组才能选题', 'NO_GROUP')
  }

  const settings = await getSettings(spaceId)
  if (settings.topic_select_creator_only && !(await isSpaceAdmin(spaceId, session.accountId, session))) {
    const rows = await query('SELECT creator_account_id FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    if (rows[0]?.creator_account_id && rows[0].creator_account_id !== session.accountId) {
      return apiFail(event, 403, '只有建组人或管理员可以选题', 'NOT_GROUP_CREATOR')
    }
  }

  const topicId = Number(body?.topicId)
  const topicRows = await query('SELECT id, title, max_groups AS maxGroups FROM space_topics WHERE id = ? AND space_id = ?', [topicId, spaceId])
  if (!topicRows.length) return apiFail(event, 404, '选题不存在', 'TOPIC_NOT_FOUND')

  const current = await query('SELECT topic_id FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
  const previousTopicId = current[0]?.topic_id ?? null
  if (Number(previousTopicId) !== topicId) {
    const used = await query('SELECT COUNT(*) AS n FROM space_groups WHERE space_id = ? AND topic_id = ?', [spaceId, topicId])
    const maxGroups = topicRows[0].maxGroups
    if (maxGroups !== null && maxGroups !== undefined && Number(used[0]?.n || 0) >= Number(maxGroups)) {
      return apiFail(event, 400, `该选题最多可选 ${maxGroups} 组，当前已满`, 'TOPIC_FULL')
    }
  }

  await execute('INSERT IGNORE INTO space_groups (space_id, group_no) VALUES (?, ?)', [spaceId, groupNo])
  await execute('UPDATE space_groups SET topic_id = ? WHERE space_id = ? AND group_no = ?', [topicId, spaceId, groupNo])
  return apiOk(
    { groupNo, topicId, title: topicRows[0].title, previousTopicId },
    previousTopicId ? '选题已更新，原选题名额已释放' : '小组选题已保存'
  )
})
