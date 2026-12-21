import {
  createAccount,
  createSession,
  findAccount,
  validateAccountId,
  validateDisplayName,
  validatePassword
} from '../../utils/accounts'
import { apiFail, apiOk } from '../../utils/response'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const idCheck = validateAccountId(body?.accountId)
  if (!idCheck.ok) return apiFail(event, 400, idCheck.message!, 'INVALID_ACCOUNT_ID')

  const nameCheck = validateDisplayName(body?.displayName)
  if (!nameCheck.ok) return apiFail(event, 400, nameCheck.message!, 'INVALID_DISPLAY_NAME')

  const passwordCheck = validatePassword(body?.password)
  if (!passwordCheck.ok) return apiFail(event, 400, passwordCheck.message!, 'INVALID_PASSWORD')
  if (body.password !== body.confirmPassword && body.confirmPassword !== undefined) {
    return apiFail(event, 400, '两次输入的密码不一致', 'PASSWORD_MISMATCH')
  }

  if (await findAccount(idCheck.id!)) {
    return apiFail(event, 409, '账号标识已存在，请直接登录或通过加入链接加入空间', 'ACCOUNT_EXISTS')
  }

  await createAccount(idCheck.id!, nameCheck.name!, passwordCheck.password!)
  await createSession(event, idCheck.id!, null)
  return apiOk({ accountId: idCheck.id, displayName: nameCheck.name }, '注册成功')
})
