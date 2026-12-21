import { getSession, getMySpaces } from '../../utils/accounts'
import { apiFail, apiOk } from '../../utils/response'

export default defineEventHandler(async (event) => {
  const session = await getSession(event)
  if (!session) return apiFail(event, 401, '请先登录', 'NOT_LOGGED_IN')
  return apiOk(await getMySpaces(session.accountId))
})
