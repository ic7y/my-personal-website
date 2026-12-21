import {
  createSession,
  findAccount,
  getMembership,
  getSession,
  validateAccountId,
  verifyPassword
} from '../../utils/accounts'
import { apiFail, apiOk } from '../../utils/response'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const idCheck = validateAccountId(body?.accountId)
  if (!idCheck.ok) return apiFail(event, 400, idCheck.message!, 'INVALID_ACCOUNT_ID')
  const password = String(body?.password ?? '')
  if (!password) return apiFail(event, 400, '请输入密码', 'MISSING_PASSWORD')

  const account = await findAccount(idCheck.id!)
  if (!account || !verifyPassword(password, account.password_hash)) {
    return apiFail(event, 401, '账号标识或密码错误', 'INVALID_CREDENTIALS')
  }

  // 登录时优先进入请求指定的空间，否则沿用旧会话中的空间
  const previous = await getSession(event)
  let spaceId = String(body?.spaceId || previous?.spaceId || '')
  if (spaceId) {
    const membership = await getMembership(spaceId, idCheck.id!)
    if (!membership || membership.status !== 'active') spaceId = ''
  }

  await createSession(event, idCheck.id!, spaceId || null)
  return apiOk(
    { accountId: account.account_id, displayName: account.display_name, currentSpaceId: spaceId || null },
    '登录成功'
  )
})
