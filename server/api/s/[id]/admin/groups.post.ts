import { randomBytes } from 'node:crypto'
import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getSettings, nextFreeGroupNo, syncEmptyGroups } from '../../../../utils/space-state'

async function groupSize(spaceId: string, groupNo: number): Promise<number> {
  const rows = await query(
    "SELECT COUNT(*) AS n FROM space_members WHERE space_id = ? AND group_no = ? AND status = 'active'",
    [spaceId, groupNo]
  )
  return Number(rows[0]?.n || 0)
}

async function ensureGroup(spaceId: string, groupNo: number, name = ''): Promise<void> {
  await execute(
    'INSERT IGNORE INTO space_groups (space_id, group_no, group_name, creator_account_id) VALUES (?, ?, ?, NULL)',
    [spaceId, groupNo, name || `第 ${groupNo} 组`]
  )
}

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const action = String(body?.action ?? 'auto')
  const settings = await getSettings(spaceId)

  if (action === 'clear') {
    await execute('UPDATE space_members SET group_no = NULL WHERE space_id = ?', [spaceId])
    await execute('DELETE FROM space_groups WHERE space_id = ?', [spaceId])
    return apiOk({ cleared: true }, '已清空所有成员分组')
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
    await ensureGroup(spaceId, groupNo, name)
    await execute('UPDATE space_groups SET creator_account_id = ? WHERE space_id = ? AND group_no = ?', [session.accountId, spaceId, groupNo])
    return apiOk({ groupNo, groupName: name }, `已创建第 ${groupNo} 组`)
  }

  if (action === 'rename') {
    const groupNo = Number(body?.groupNo)
    const name = String(body?.groupName ?? '').trim().slice(0, 128)
    if (!Number.isInteger(groupNo) || groupNo < 1) return apiFail(event, 400, '无效的组号', 'INVALID_GROUP_NO')
    if (!name) return apiFail(event, 400, '组名不能为空', 'INVALID_GROUP_NAME')
    const rows = await query('SELECT group_no FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    if (!rows.length) return apiFail(event, 404, '小组不存在', 'GROUP_NOT_FOUND')
    await execute('UPDATE space_groups SET group_name = ? WHERE space_id = ? AND group_no = ?', [name, spaceId, groupNo])
    return apiOk({ groupNo, groupName: name }, '组名已更新')
  }

  if (action === 'delete') {
    const groupNo = Number(body?.groupNo)
    await execute('UPDATE space_members SET group_no = NULL WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    await execute('DELETE FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    return apiOk({ groupNo, deleted: true }, '小组已删除，组号可被后续新建组复用')
  }

  if (action === 'remove-member') {
    const accountId = String(body?.accountId ?? '')
    if (!accountId) return apiFail(event, 400, '缺少账号标识', 'MISSING_ACCOUNT_ID')
    await execute('UPDATE space_members SET group_no = NULL WHERE space_id = ? AND account_id = ?', [spaceId, accountId])
    await syncEmptyGroups(spaceId)
    return apiOk({ accountId, groupNo: null }, '已将成员移出小组')
  }

  if (action === 'swap') {
    const first = String(body?.accountId ?? '')
    const second = String(body?.secondAccountId ?? '')
    if (!first || !second || first === second) return apiFail(event, 400, '请选择两名不同成员', 'INVALID_SWAP')
    const rows = await query(
      'SELECT account_id AS accountId, group_no AS groupNo FROM space_members WHERE space_id = ? AND account_id IN (?, ?)',
      [spaceId, first, second]
    )
    if (rows.length !== 2) return apiFail(event, 404, '成员不存在', 'MEMBER_NOT_FOUND')
    const a = rows.find((r: any) => r.accountId === first)!
    const b = rows.find((r: any) => r.accountId === second)!
    await execute('UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?', [b.groupNo, spaceId, first])
    await execute('UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?', [a.groupNo, spaceId, second])
    await syncEmptyGroups(spaceId)
    return apiOk({ first, second, firstGroupNo: b.groupNo, secondGroupNo: a.groupNo }, '两名成员已交换小组')
  }

  if (action === 'manual') {
    const accountId = String(body?.accountId ?? '')
    const raw = body?.groupNo
    const groupNo = raw === null || raw === undefined || raw === '' ? null : Number(raw)
    if (!accountId) return apiFail(event, 400, '缺少账号标识', 'MISSING_ACCOUNT_ID')
    if (groupNo !== null && (!Number.isInteger(groupNo) || groupNo < 1 || groupNo > 999)) {
      return apiFail(event, 400, '组号需为 1-999 的整数', 'INVALID_GROUP_NO')
    }
    if (groupNo !== null) {
      const current = await query('SELECT group_no AS groupNo FROM space_members WHERE space_id = ? AND account_id = ?', [spaceId, accountId])
      if (Number(current[0]?.groupNo) !== groupNo && settings.max_group_members) {
        if ((await groupSize(spaceId, groupNo)) >= settings.max_group_members) {
          return apiFail(event, 400, `该组已满（最多 ${settings.max_group_members} 人）`, 'GROUP_FULL')
        }
      }
      await ensureGroup(spaceId, groupNo)
    }
    await execute('UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?', [groupNo, spaceId, accountId])
    await syncEmptyGroups(spaceId)
    return apiOk({ accountId, groupNo }, '分组已更新')
  }

  const groupCount = Number(body?.groupCount)
  if (!Number.isInteger(groupCount) || groupCount < 1 || groupCount > 999) {
    return apiFail(event, 400, '组数需为 1-999 的整数', 'INVALID_GROUP_COUNT')
  }
  const members = await query(
    "SELECT account_id AS accountId FROM space_members WHERE space_id = ? AND status = 'active' ORDER BY account_id",
    [spaceId]
  )
  if (!members.length) return apiFail(event, 400, '当前空间没有可分组的成员', 'NO_MEMBERS')

  const ids = members.map((m: any) => String(m.accountId))
  if (settings.max_groups && groupCount > settings.max_groups) {
    return apiFail(event, 400, `最多只能创建 ${settings.max_groups} 组`, 'MAX_GROUPS_REACHED')
  }
  if (settings.max_group_members && Math.ceil(ids.length / groupCount) > settings.max_group_members) {
    return apiFail(event, 400, `每组最多 ${settings.max_group_members} 人，请增加组数`, 'GROUP_CAPACITY_EXCEEDED')
  }

  for (let i = ids.length - 1; i > 0; i--) {
    const j = randomBytes(4).readUInt32BE(0) % (i + 1)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }

  await execute('UPDATE space_members SET group_no = NULL WHERE space_id = ?', [spaceId])
  await execute('DELETE FROM space_groups WHERE space_id = ?', [spaceId])
  const effectiveGroups = Math.min(groupCount, ids.length)
  for (let i = 1; i <= effectiveGroups; i++) await ensureGroup(spaceId, i)
  for (let i = 0; i < ids.length; i++) {
    const groupNo = (i % effectiveGroups) + 1
    await execute('UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?', [groupNo, spaceId, ids[i]])
  }

  return apiOk(
    { groupCount: effectiveGroups, memberCount: ids.length },
    `已将 ${ids.length} 人随机分为 ${effectiveGroups} 组`
  )
})
