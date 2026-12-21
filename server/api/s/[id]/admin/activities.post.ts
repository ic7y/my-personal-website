import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { hashPassword, isSuperAdmin, verifyPassword } from '../../../../utils/accounts'
import { requireSpaceAdmin } from '../../../../utils/space-admin'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const action = String(body?.action ?? 'create')
  const setCurrentActivity = async (activityId: number | null) => {
    await execute('INSERT IGNORE INTO space_settings (space_id) VALUES (?)', [spaceId])
    await execute('UPDATE space_settings SET current_activity_id = ? WHERE space_id = ?', [activityId, spaceId])
  }

  if (action === 'activate') {
    const activityId = Number(body?.activityId)
    const rows = await query('SELECT id FROM evaluation_activities WHERE id = ? AND space_id = ?', [activityId, spaceId])
    if (!rows.length) return apiFail(event, 404, '互评活动不存在', 'ACTIVITY_NOT_FOUND')
    await execute('UPDATE evaluation_activities SET active = 0 WHERE space_id = ?', [spaceId])
    await execute('UPDATE evaluation_activities SET active = 1 WHERE id = ? AND space_id = ?', [activityId, spaceId])
    await setCurrentActivity(activityId)
    return apiOk({ activityId }, '已切换当前互评活动')
  }

  if (action === 'delete') {
    const activityId = Number(body?.activityId)
    const rows = await query('SELECT id, password_hash AS passwordHash, active FROM evaluation_activities WHERE id = ? AND space_id = ?', [activityId, spaceId])
    if (!rows.length) return apiFail(event, 404, '互评活动不存在', 'ACTIVITY_NOT_FOUND')
    const superAdmin = await isSuperAdmin(session.accountId)
    if (!superAdmin && !verifyPassword(String(body?.adminPassword ?? ''), rows[0].passwordHash)) {
      return apiFail(event, 401, '互评活动管理密码错误', 'INVALID_ACTIVITY_PASSWORD')
    }
    await execute('DELETE FROM score_change_logs WHERE space_id = ? AND activity_id = ?', [spaceId, activityId])
    await execute('DELETE FROM evaluations WHERE space_id = ? AND activity_id = ?', [spaceId, activityId])
    await execute('DELETE FROM activity_group_snapshot WHERE space_id = ? AND activity_id = ?', [spaceId, activityId])
    await execute('DELETE FROM evaluation_activities WHERE id = ? AND space_id = ?', [activityId, spaceId])
    if (rows[0].active) {
      await setCurrentActivity(null)
    }
    return apiOk({ activityId, deleted: true }, '互评活动及其评分已删除')
  }

  const name = String(body?.name ?? '').trim()
  if (!name || name.length > 200) return apiFail(event, 400, '活动名称需为 1-200 个字符', 'INVALID_NAME')
  const password = String(body?.adminPassword ?? '')
  if (password.length < 4) return apiFail(event, 400, '活动管理密码至少 4 个字符', 'INVALID_PASSWORD')

  const members = await query(
    "SELECT account_id AS accountId, group_no AS groupNo FROM space_members WHERE space_id = ? AND status = 'active'",
    [spaceId]
  )
  const result = await execute(
    'INSERT INTO evaluation_activities (space_id, name, password_hash, created_by, active, created_at) VALUES (?, ?, ?, ?, 0, NOW())',
    [spaceId, name, hashPassword(password), session.accountId]
  )
  const activityId = Number(result.insertId)
  for (const member of members) {
    await execute(
      'INSERT INTO activity_group_snapshot (activity_id, space_id, account_id, group_no) VALUES (?, ?, ?, ?)',
      [activityId, spaceId, member.accountId, member.groupNo]
    )
  }
  if (!members.every((m: any) => m.groupNo === null || m.groupNo === undefined)) {
    await execute('UPDATE evaluation_activities SET active = 1 WHERE id = ?', [activityId])
    await execute('UPDATE evaluation_activities SET active = 0 WHERE space_id = ? AND id <> ?', [spaceId, activityId])
    await setCurrentActivity(activityId)
  }

  return apiOk(
    { activityId, name, snapshotCount: members.length, grouped: members.some((m: any) => m.groupNo !== null) },
    '互评活动已创建，当前分组结果已保存为快照'
  )
})
