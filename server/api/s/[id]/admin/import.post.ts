import { readMultipartFormData } from 'h3'
import * as XLSX from 'xlsx/xlsx.mjs'
import { execute, query } from '../../../../utils/db'
import { ensureAccountForImport, validateAccountId } from '../../../../utils/accounts'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'

const ID_KEYS = ['账号标识', '学号', '工号', '账号', 'accountId', 'account_id', 'id', 'userId', 'username']
const NAME_KEYS = ['显示名称', '姓名', '名称', 'displayName', 'display_name', 'name', 'nickname']

function pick(row: Record<string, any>, keys: string[]): string {
  const normalized: Record<string, any> = {}
  for (const [key, value] of Object.entries(row || {})) {
    normalized[String(key).replace(/\s|_/g, '').toLowerCase()] = value
  }
  for (const key of keys) {
    const value = normalized[key.replace(/\s|_/g, '').toLowerCase()]
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  let rows: Record<string, any>[] = []
  let mode = 'append'
  const form = await readMultipartFormData(event).catch(() => null)
  if (form?.length) {
    mode = String(form.find((part) => part.name === 'mode')?.data?.toString() || 'append')
    const filePart = form.find((part) => part.name === 'file' && part.data?.length)
    if (!filePart) return apiFail(event, 400, '请选择 Excel 文件', 'MISSING_FILE')

    const workbook = XLSX.read(filePart.data, { type: 'buffer' })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    if (!sheet) return apiFail(event, 400, 'Excel 中没有可读取的工作表', 'EMPTY_FILE')
    rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' })
  } else {
    const body = await readBody(event).catch(() => ({})) as Record<string, any>
    mode = String(body?.mode || 'append')
    rows = Array.isArray(body?.rows) ? body.rows : []
  }

  if (!rows.length) return apiFail(event, 400, '导入列表为空', 'EMPTY_ROWS')
  if (!['append', 'replace'].includes(mode)) return apiFail(event, 400, '无效的导入模式', 'INVALID_MODE')

  const seen = new Set<string>()
  const parsed: Array<{ accountId: string; displayName: string; row: number }> = []
  const invalid: Array<{ row: number; accountId: string; reason: string }> = []
  rows.forEach((row, index) => {
    const rawId = pick(row, ID_KEYS)
    const rawName = pick(row, NAME_KEYS)
    const check = validateAccountId(rawId)
    if (!check.ok) {
      invalid.push({ row: index + 2, accountId: rawId, reason: check.message! })
      return
    }
    if (seen.has(check.id!)) {
      invalid.push({ row: index + 2, accountId: check.id!, reason: '账号标识在本表中重复' })
      return
    }
    seen.add(check.id!)
    parsed.push({ accountId: check.id!, displayName: rawName || check.id!, row: index + 2 })
  })

  if (!parsed.length) return apiFail(event, 400, '没有有效的账号记录', 'NO_VALID_ROWS')

  // 覆盖导入：只删当前空间成员记录，不删全局账号，不动历史分组与评价数据
  const removedMembers: Array<{ accountId: string; displayName: string }> = []
  if (mode === 'replace') {
    const existingRows = await query(
      `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName
         FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
        WHERE m.space_id = ?`,
      [spaceId]
    )
    for (const member of existingRows) {
      if (!seen.has(String(member.accountId))) {
        removedMembers.push({ accountId: String(member.accountId), displayName: String(member.displayName) })
      }
    }
    if (removedMembers.length) {
      const placeholders = removedMembers.map(() => '?').join(',')
      await execute(
        `DELETE FROM space_members WHERE space_id = ? AND account_id IN (${placeholders})`,
        [spaceId, ...removedMembers.map((m) => m.accountId)]
      )
    }
    await execute('DELETE FROM import_roster WHERE space_id = ?', [spaceId])
  }

  const addedMembers: Array<{ accountId: string; displayName: string }> = []
  const renamed: Array<{ accountId: string; from: string; to: string }> = []
  let accountsCreated = 0

  for (const item of parsed) {
    const result = await ensureAccountForImport(item.accountId, item.displayName, { syncDisplayName: true })
    if (result.created) accountsCreated += 1
    if (result.renamed) {
      renamed.push({ accountId: item.accountId, from: result.oldName || '', to: item.displayName })
    }

    await execute(
      `INSERT INTO import_roster (space_id, account_id, display_name) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)`,
      [spaceId, item.accountId, item.displayName]
    )

    const memberRows = await query(
      'SELECT account_id FROM space_members WHERE space_id = ? AND account_id = ?',
      [spaceId, item.accountId]
    )
    if (!memberRows.length) {
      await execute(
        "INSERT INTO space_members (space_id, account_id, role, group_no, status, joined_at) VALUES (?, ?, 'member', NULL, 'active', NOW())",
        [spaceId, item.accountId]
      )
      addedMembers.push({ accountId: item.accountId, displayName: item.displayName })
    }
  }

  return apiOk(
    {
      mode,
      totalRows: rows.length,
      validRows: parsed.length,
      accountsCreated,
      addedMembers,
      removedMembers,
      renamed,
      invalidRows: invalid
    },
    `导入完成：新增成员 ${addedMembers.length} 人，移除 ${removedMembers.length} 人，改名 ${renamed.length} 人`
  )
})
