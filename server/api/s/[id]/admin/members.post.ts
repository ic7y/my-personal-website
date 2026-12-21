import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const accountId = String(body?.accountId ?? '').trim()
  const action = String(body?.action ?? '')
  if (!accountId) return apiFail(event, 400, '缺少账号标识', 'MISSING_ACCOUNT_ID')

  const memberRows = await query(
    'SELECT account_id, role, status, group_no FROM space_members WHERE space_id = ? AND account_id = ?',
    [spaceId, accountId]
  )
  if (!memberRows.length) return apiFail(event, 404, '该账号不是本空间成员', 'MEMBER_NOT_FOUND')

  const spaceRows = await query('SELECT creator_account_id FROM spaces WHERE id = ?', [spaceId])
  const creatorId = String(spaceRows[0]?.creator_account_id ?? '')

  if (action === 'approve') {
    await execute("UPDATE space_members SET status = 'active' WHERE space_id = ? AND account_id = ?", [spaceId, accountId])
    return apiOk({ accountId, status: 'active' }, '已通过该成员的加入申请')
  }
  if (action === 'set-admin' || action === 'unset-admin') {
    if (accountId === creatorId && action === 'unset-admin') {
      return apiFail(event, 400, '不能取消空间创建者的管理员身份', 'CREATOR_CANNOT_DEMOTE')
    }
    const role = action === 'set-admin' ? 'admin' : 'member'
    await execute('UPDATE space_members SET role = ? WHERE space_id = ? AND account_id = ?', [role, spaceId, accountId])
    return apiOk({ accountId, role }, '角色已更新')
  }
  if (action === 'remove') {
    if (accountId === creatorId) return apiFail(event, 400, '不能移除空间创建者', 'CREATOR_CANNOT_REMOVE')
    // 只删空间成员绑定，全局账号和历史数据保留
    await execute('DELETE FROM space_members WHERE space_id = ? AND account_id = ?', [spaceId, accountId])
    return apiOk({ accountId, removed: true }, '已从当前空间移除成员')
  }
  if (action === 'set-group') {
    const raw = body?.groupNo
    const groupNo = raw === null || raw === undefined || raw === '' ? null : Number(raw)
    if (groupNo !== null && (!Number.isInteger(groupNo) || groupNo < 1 || groupNo > 999)) {
      return apiFail(event, 400, '组号需为 1-999 的整数', 'INVALID_GROUP_NO')
    }
    await execute('UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?', [groupNo, spaceId, accountId])
    if (groupNo !== null) {
      await execute(
        'INSERT IGNORE INTO space_groups (space_id, group_no) VALUES (?, ?)',
        [spaceId, groupNo]
      )
    }
    return apiOk({ accountId, groupNo }, '分组已更新')
  }

  return apiFail(event, 400, '未知操作', 'INVALID_ACTION')
})
