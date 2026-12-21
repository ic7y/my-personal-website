import {
  createSession,
  findAccount,
  getMembership,
  validateAccountId,
  verifyPassword
} from '../../../utils/accounts'
import { apiFail, apiOk } from '../../../utils/response'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const idCheck = validateAccountId(body?.accountId)
  if (!idCheck.ok) return apiFail(event, 400, idCheck.message!, 'INVALID_ACCOUNT_ID')
  const password = String(body?.password ?? '')
  if (!password) return apiFail(event, 400, '请输入密码', 'MISSING_PASSWORD')

  const account = await findAccount(idCheck.id!)
  if (!account || !verifyPassword(password, account.password_hash)) {
    return apiFail(event, 401, '账号标识或密码错误', 'INVALID_CREDENTIALS')
  }

  const membership = await getMembership(spaceId, idCheck.id!)
  if (!membership) {
    return apiFail(
      event,
      403,
      '该账号不属于当前空间，请通过加入链接加入或联系空间管理员',
      'NOT_A_MEMBER'
    )
  }
  if (membership.status !== 'active') {
    return apiFail(event, 403, '你的加入申请正在等待管理员审批', 'PENDING_APPROVAL')
  }

  await createSession(event, idCheck.id!, spaceId)
  return apiOk({ accountId: idCheck.id, spaceId }, '登录成功')
})
