import { execute, query } from '../../../utils/db'
import {
  getMembership,
  getSession,
  isSpaceAdmin,
  isSuperAdmin
} from '../../../utils/accounts'
import { apiFail, apiOk } from '../../../utils/response'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const rows = await query('SELECT id, name, created_at FROM spaces WHERE id = ?', [spaceId])
  if (!rows.length) return apiFail(event, 404, '空间不存在', 'SPACE_NOT_FOUND')

  // 清理过期会话
  await execute('DELETE FROM account_sessions WHERE expires_at <= NOW()')

  const session = await getSession(event)
  const membership = session ? await getMembership(spaceId, session.accountId) : null
  const accountRows = session
    ? await query('SELECT display_name FROM global_accounts WHERE account_id = ?', [session.accountId])
    : []
  const admin = session ? await isSpaceAdmin(spaceId, session.accountId, session) : false

  return apiOk({
    space: { id: rows[0].id, name: rows[0].name, createdAt: rows[0].created_at },
    viewer: {
      loggedIn: !!session,
      accountId: session?.accountId ?? null,
      displayName: accountRows[0]?.display_name ?? null,
      role: membership?.role ?? null,
      status: membership?.status ?? null,
      groupNo: membership?.group_no ?? null,
      isMember: !!membership && membership.status === 'active',
      isAdmin: admin,
      isSuperAdmin: session ? await isSuperAdmin(session.accountId) : false
    }
  })
})
