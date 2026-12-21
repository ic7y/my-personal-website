import { execute } from '../../../utils/db'
import { getAccountOverview, getMembership, getSession } from '../../../utils/accounts'
import { apiFail, apiOk } from '../../../utils/response'

export default defineEventHandler(async (event) => {
  const session = await getSession(event)
  if (!session) return apiFail(event, 401, '请先登录', 'NOT_LOGGED_IN')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const spaceId = String(body?.spaceId ?? '')
  if (!spaceId) return apiFail(event, 400, '缺少空间 ID', 'MISSING_SPACE_ID')

  const membership = await getMembership(spaceId, session.accountId)
  if (!membership || membership.status !== 'active') {
    return apiFail(event, 403, '你不是该空间成员或申请尚未通过审批', 'NOT_A_MEMBER')
  }

  // 切换空间只需改变会话中的空间 ID，无需重新登录
  await execute(
    'UPDATE account_sessions SET space_id = ?, space_admin_granted = 0 WHERE token = ?',
    [spaceId, session.token]
  )
  return apiOk(await getAccountOverview(event), '已切换空间')
})
