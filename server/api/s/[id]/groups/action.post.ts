import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { getMembership, isSpaceAdmin } from '../../../../utils/accounts'
import { requireMember } from '../../../../utils/space-admin'
import { getSettings, nextFreeGroupNo, syncEmptyGroups } from '../../../../utils/space-state'

async function groupSize(spaceId: string, groupNo: number): Promise<number> {
  const rows = await query(
    "SELECT COUNT(*) AS n FROM space_members WHERE space_id = ? AND group_no = ? AND status = 'active'",
    [spaceId, groupNo]
  )
  return Number(rows[0]?.n || 0)
}

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const action = String(body?.action ?? '')
  const settings = await getSettings(spaceId)
  const membership = await getMembership(spaceId, session.accountId)
  // 最多换组次数只限制“退出”动作；已退出的成员仍可重新加入小组
  const candidateRows = await query('SELECT account_id FROM group_candidates WHERE space_id = ?', [spaceId])
  if (candidateRows.length && !candidateRows.some((r: any) => r.account_id === session.accountId)) {
    return apiFail(event, 403, '你不在本次自选分组名单中，请联系管理员', 'NOT_IN_CANDIDATES')
  }

  if (action === 'rename') {
    const groupNo = membership?.group_no
    if (groupNo === null || groupNo === undefined) return apiFail(event, 400, '你尚未加入小组', 'NO_GROUP')
    if (settings.group_rename_creator_only && !(await isSpaceAdmin(spaceId, session.accountId, session))) {
      const rows = await query('SELECT creator_account_id FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
      if (rows[0]?.creator_account_id !== session.accountId) {
        return apiFail(event, 403, '只有建组人或管理员可以修改组名', 'NOT_GROUP_CREATOR')
      }
    }
    const name = String(body?.groupName ?? '').trim().slice(0, 128)
    if (!name) return apiFail(event, 400, '组名不能为空', 'INVALID_GROUP_NAME')
    await execute('INSERT IGNORE INTO space_groups (space_id, group_no, group_name) VALUES (?, ?, ?)', [spaceId, groupNo, name])
    await execute('UPDATE space_groups SET group_name = ? WHERE space_id = ? AND group_no = ?', [name, spaceId, groupNo])
    return apiOk({ groupNo, groupName: name }, '组名已更新')
  }

  if (membership?.group_no !== null && membership?.group_no !== undefined) {
    return apiFail(event, 400, '请先退出当前组再选择新组', 'ALREADY_IN_GROUP')
  }

  if (action === 'create') {
    if (settings.max_groups) {
      const rows = await query('SELECT COUNT(*) AS n FROM space_groups WHERE space_id = ?', [spaceId])
      if (Number(rows[0]?.n || 0) >= settings.max_groups) {
        return apiFail(event, 400, `小组数量已达上限 ${settings.max_groups}`, 'MAX_GROUPS_REACHED')
      }
    }
    const groupNo = await nextFreeGroupNo(spaceId)
    const name = String(body?.groupName ?? '').trim().slice(0, 128) || `第 ${groupNo} 组`
    await execute(
      'INSERT INTO space_groups (space_id, group_no, group_name, creator_account_id) VALUES (?, ?, ?, ?)',
      [spaceId, groupNo, name, session.accountId]
    )
    await execute(
      'UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?',
      [groupNo, spaceId, session.accountId]
    )
    return apiOk({ groupNo, groupName: name }, `已创建并加入第 ${groupNo} 组`)
  }

  if (action === 'join') {
    const groupNo = Number(body?.groupNo)
    if (!Number.isInteger(groupNo) || groupNo < 1) return apiFail(event, 400, '无效的小组', 'INVALID_GROUP_NO')
    const groupRows = await query('SELECT group_no FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    if (!groupRows.length) return apiFail(event, 404, '小组不存在', 'GROUP_NOT_FOUND')
    if (settings.max_group_members && (await groupSize(spaceId, groupNo)) >= settings.max_group_members) {
      return apiFail(event, 400, `该组已满（最多 ${settings.max_group_members} 人）`, 'GROUP_FULL')
    }
    await execute(
      'UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?',
      [groupNo, spaceId, session.accountId]
    )
    return apiOk({ groupNo }, `已加入第 ${groupNo} 组`)
  }

  return apiFail(event, 400, '未知操作', 'INVALID_ACTION')
})
