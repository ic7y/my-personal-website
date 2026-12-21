import { randomBytes } from 'node:crypto'
import { execute, query } from '../../utils/db'
import { getSession, hashPassword } from '../../utils/accounts'
import { apiFail, apiOk } from '../../utils/response'

const SPACE_ID_LENGTH = 10

async function newSpaceId(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const id = randomBytes(5).toString('hex').toUpperCase()
    const rows = await query('SELECT id FROM spaces WHERE id = ?', [id])
    if (rows.length === 0) return id
  }
  throw new Error('无法生成唯一空间 ID')
}

export default defineEventHandler(async (event) => {
  const session = await getSession(event)
  if (!session) return apiFail(event, 401, '请先登录后再创建空间', 'NOT_LOGGED_IN')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const name = String(body?.name ?? '').trim()
  if (!name || name.length > 128) return apiFail(event, 400, '空间名称需为 1-128 个字符', 'INVALID_NAME')

  const adminPassword = String(body?.adminPassword ?? '')
  if (adminPassword.length < 4 || adminPassword.length > 128) {
    return apiFail(event, 400, '管理密码需为 4-128 个字符', 'INVALID_ADMIN_PASSWORD')
  }

  const spaceId = await newSpaceId()
  await execute(
    'INSERT INTO spaces (id, name, admin_password_hash, creator_account_id, created_at) VALUES (?, ?, ?, ?, NOW())',
    [spaceId, name, hashPassword(adminPassword), session.accountId]
  )
  // 空间创建者自动成为该空间管理员
  await execute(
    "INSERT INTO space_members (space_id, account_id, role, group_no, status, joined_at) VALUES (?, ?, 'admin', NULL, 'active', NOW())",
    [spaceId, session.accountId]
  )
  await execute('INSERT IGNORE INTO space_settings (space_id) VALUES (?)', [spaceId])

  const linkToken = randomBytes(24).toString('hex')
  const requireApproval = body?.requireApproval === true ? 1 : 0
  await execute(
    'INSERT INTO join_links (token, space_id, require_approval, active, created_by, created_at) VALUES (?, ?, ?, 1, ?, NOW())',
    [linkToken, spaceId, requireApproval, session.accountId]
  )

  return apiOk(
    {
      id: spaceId,
      name,
      joinUrl: `/s/${spaceId}/join?token=${linkToken}`,
      requireApproval: !!requireApproval
    },
    '空间创建成功'
  )
})
