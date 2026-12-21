import { execute, query } from '../../../utils/db'
import {
  getMembership,
  getSession,
  updateSessionSpace,
  verifyPassword
} from '../../../utils/accounts'
import { apiFail, apiOk } from '../../../utils/response'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await getSession(event)
  if (!session) return apiFail(event, 401, '请先用账号登录', 'NOT_LOGGED_IN')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const rows = await query('SELECT admin_password_hash FROM spaces WHERE id = ?', [spaceId])
  const space = rows[0] as any
  if (!space) return apiFail(event, 404, '空间不存在', 'SPACE_NOT_FOUND')

  const membership = await getMembership(spaceId, session.accountId)
  if (!membership || membership.status !== 'active') {
    return apiFail(event, 403, '你不是该空间成员', 'NOT_A_MEMBER')
  }
  if (!verifyPassword(String(body?.adminPassword ?? ''), space.admin_password_hash)) {
    return apiFail(event, 401, '空间管理密码错误', 'INVALID_ADMIN_PASSWORD')
  }

  await updateSessionSpace(session.token, spaceId, true)
  return apiOk({ spaceId, isAdmin: true }, '已进入空间管理页')
})
