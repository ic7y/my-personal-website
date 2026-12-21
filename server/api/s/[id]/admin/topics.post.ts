import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getTopicUsage } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const action = String(body?.action ?? 'create')

  if (action === 'delete') {
    const topicId = Number(body?.topicId)
    const rows = await query('SELECT id FROM space_topics WHERE id = ? AND space_id = ?', [topicId, spaceId])
    if (!rows.length) return apiFail(event, 404, '选题不存在', 'TOPIC_NOT_FOUND')
    const bound = await query('SELECT group_no AS groupNo FROM space_groups WHERE space_id = ? AND topic_id = ?', [spaceId, topicId])
    await execute('UPDATE space_groups SET topic_id = NULL WHERE topic_id = ? AND space_id = ?', [topicId, spaceId])
    await execute('DELETE FROM space_topics WHERE id = ? AND space_id = ?', [topicId, spaceId])
    return apiOk(
      { topicId, unboundGroups: bound.map((b: any) => Number(b.groupNo)) },
      bound.length
        ? `选题已删除，已自动解绑 ${bound.length} 个小组`
        : '选题已删除'
    )
  }

  if (action === 'edit') {
    const topicId = Number(body?.topicId)
    const title = String(body?.title ?? '').trim()
    if (!title || title.length > 200) return apiFail(event, 400, '选题标题需为 1-200 个字符', 'INVALID_TITLE')
    const rawMax = body?.maxGroups
    const maxGroups = rawMax === null || rawMax === undefined || rawMax === '' ? null : Number(rawMax)
    if (maxGroups !== null && (!Number.isInteger(maxGroups) || maxGroups < 1 || maxGroups > 9999)) {
      return apiFail(event, 400, '最多可选组数需为空或 1-9999 的整数', 'INVALID_MAX_GROUPS')
    }
    const selected = await query('SELECT COUNT(*) AS n FROM space_groups WHERE space_id = ? AND topic_id = ?', [spaceId, topicId])
    if (maxGroups !== null && Number(selected[0]?.n || 0) > maxGroups) {
      return apiFail(event, 400, `当前已有 ${selected[0].n} 组选择该选题，不能把上限调低`, 'MAX_GROUPS_TOO_LOW')
    }
    await execute(
      'UPDATE space_topics SET title = ?, description = ?, max_groups = ? WHERE id = ? AND space_id = ?',
      [title, String(body?.description ?? '').trim().slice(0, 2000), maxGroups, topicId, spaceId]
    )
    return apiOk({ topicId, title, maxGroups }, '选题已更新')
  }

  if (action === 'set-group') {
    const groupNo = Number(body?.groupNo)
    const topicId = body?.topicId === null || body?.topicId === undefined || body?.topicId === '' ? null : Number(body.topicId)
    if (!Number.isInteger(groupNo) || groupNo < 1) return apiFail(event, 400, '无效的组号', 'INVALID_GROUP_NO')
    if (topicId !== null) {
      const topicRows = await query('SELECT id, max_groups AS maxGroups FROM space_topics WHERE id = ? AND space_id = ?', [topicId, spaceId])
      if (!topicRows.length) return apiFail(event, 404, '选题不存在', 'TOPIC_NOT_FOUND')
      const current = await query('SELECT topic_id FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
      if (Number(current[0]?.topic_id) !== topicId) {
        const used = await query('SELECT COUNT(*) AS n FROM space_groups WHERE space_id = ? AND topic_id = ?', [spaceId, topicId])
        const maxGroups = topicRows[0].maxGroups
        if (maxGroups !== null && Number(used[0]?.n || 0) >= Number(maxGroups)) {
          return apiFail(event, 400, `该选题最多可选 ${maxGroups} 组，当前已满`, 'TOPIC_FULL')
        }
      }
    }
    await execute('INSERT IGNORE INTO space_groups (space_id, group_no) VALUES (?, ?)', [spaceId, groupNo])
    await execute('UPDATE space_groups SET topic_id = ? WHERE space_id = ? AND group_no = ?', [topicId, spaceId, groupNo])
    return apiOk({ groupNo, topicId }, '小组选题已更新')
  }

  const title = String(body?.title ?? '').trim()
  if (!title || title.length > 200) return apiFail(event, 400, '选题标题需为 1-200 个字符', 'INVALID_TITLE')
  const rawMax = body?.maxGroups
  const maxGroups = rawMax === null || rawMax === undefined || rawMax === '' ? null : Number(rawMax)
  if (maxGroups !== null && (!Number.isInteger(maxGroups) || maxGroups < 1 || maxGroups > 9999)) {
    return apiFail(event, 400, '最多可选组数需为空或 1-9999 的整数', 'INVALID_MAX_GROUPS')
  }
  const result = await execute(
    'INSERT INTO space_topics (space_id, title, description, max_groups, created_at) VALUES (?, ?, ?, ?, NOW())',
    [spaceId, title, String(body?.description ?? '').trim().slice(0, 2000), maxGroups]
  )
  return apiOk({ topicId: Number(result.insertId), title, maxGroups }, '选题已添加')
})
