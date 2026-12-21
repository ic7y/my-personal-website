import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { readTableRows, pickColumn } from '../../../../utils/excel'

const ID_KEYS = ['账号标识', '学号', '工号', '账号', 'accountId', 'account_id', 'id']
const NAME_KEYS = ['显示名称', '姓名', '名称', 'displayName', 'name']

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const isMultipart = String(getHeader(event, 'content-type') || '').includes('multipart/form-data')
  const queryAction = String(getQuery(event).action || '')
  const body = isMultipart ? {} : await readBody(event).catch(() => ({})) as Record<string, any>
  const action = queryAction || (isMultipart ? 'upload' : String(body?.action ?? 'all'))
  const members = await query(
    `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName,
            m.group_no AS groupNo
       FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
      WHERE m.space_id = ? AND m.status = 'active'`,
    [spaceId]
  )
  const memberMap = new Map(members.map((m: any) => [String(m.accountId), m]))

  let candidates: Array<{ accountId: string; displayName: string }> = []
  const invalid: any[] = []

  if (action === 'all' || action === 'unassigned') {
    candidates = members
      .filter((m: any) => action === 'all' || m.groupNo === null || m.groupNo === undefined)
      .map((m: any) => ({ accountId: String(m.accountId), displayName: String(m.displayName) }))
  } else {
    let rows: Record<string, any>[]
    try {
      rows = (await readTableRows(event)).rows
    } catch (err: any) {
      return apiFail(event, 400, err?.message || 'Excel 解析失败', 'INVALID_FILE')
    }
    if (!rows.length) return apiFail(event, 400, '名单为空', 'EMPTY_ROWS')
    const seen = new Set<string>()
    rows.forEach((row, index) => {
      const accountId = pickColumn(row, ID_KEYS)
      const displayName = pickColumn(row, NAME_KEYS)
      const member = memberMap.get(accountId)
      if (!member) {
        invalid.push({ row: index + 2, accountId, reason: '账号标识不存在于当前空间成员表' })
        return
      }
      if (seen.has(accountId)) {
        invalid.push({ row: index + 2, accountId, reason: '账号标识重复' })
        return
      }
      seen.add(accountId)
      candidates.push({ accountId, displayName: displayName || String(member.displayName) })
    })
  }

  await execute('DELETE FROM group_candidates WHERE space_id = ?', [spaceId])
  for (const item of candidates) {
    await execute(
      'INSERT INTO group_candidates (space_id, account_id, display_name) VALUES (?, ?, ?)',
      [spaceId, item.accountId, item.displayName]
    )
  }

  return apiOk(
    { count: candidates.length, candidates, invalid },
    `自选分组名单已更新，共 ${candidates.length} 人${invalid.length ? `，异常 ${invalid.length} 条` : ''}`
  )
})
