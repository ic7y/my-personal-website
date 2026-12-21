import { execute, query } from '../../../utils/db'
import {
  createAccount,
  createSession,
  findAccount,
  getMembership,
  getSession,
  validateAccountId,
  validateDisplayName,
  verifyPassword
} from '../../../utils/accounts'
import { apiFail, apiOk } from '../../../utils/response'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const token = String(body?.token || getQuery(event).token || '')

  const linkRows = await query(
    'SELECT space_id, require_approval, active FROM join_links WHERE token = ?',
    [token]
  )
  const link = linkRows[0] as any
  if (!link || link.active !== 1 || link.space_id !== spaceId) {
    return apiFail(event, 400, '加入链接无效或已停用', 'INVALID_JOIN_LINK')
  }

  const session = await getSession(event)
  const idCheck = validateAccountId(body?.accountId || session?.accountId)
  if (!idCheck.ok) return apiFail(event, 400, idCheck.message!, 'INVALID_ACCOUNT_ID')
  const accountId = idCheck.id!

  let account = await findAccount(accountId)
  const verifiedBySession = !!session && session.accountId === accountId

  if (account) {
    // 账号已存在：登录会话可直接加入，否则必须验证密码
    const password = String(body?.password ?? '')
    if (!verifiedBySession && !verifyPassword(password, account.password_hash)) {
      return apiFail(
        event,
        401,
        '该账号标识已存在，请直接登录或输入该账号密码验证后加入',
        'ACCOUNT_EXISTS'
      )
    }
  } else {
    const nameCheck = validateDisplayName(body?.displayName)
    if (!nameCheck.ok) return apiFail(event, 400, nameCheck.message!, 'INVALID_DISPLAY_NAME')
    const useIdAsPassword = body?.passwordMode === 'same' || !body?.password
    const password = useIdAsPassword ? accountId : String(body.password)
    if (!useIdAsPassword && password.length < 4) {
      return apiFail(event, 400, '密码至少 4 个字符', 'INVALID_PASSWORD')
    }
    account = await createAccount(accountId, nameCheck.name!, password)
  }

  const existingMember = await getMembership(spaceId, accountId)
  if (existingMember && existingMember.status === 'active') {
    await createSession(event, accountId, spaceId)
    return apiOk({ accountId, spaceId, status: 'active', alreadyJoined: true }, '你已加入该空间，已自动登录')
  }
  if (existingMember && existingMember.status === 'pending') {
    await createSession(event, accountId, spaceId)
    return apiOk({ accountId, spaceId, status: 'pending' }, '你的加入申请仍在等待管理员审批')
  }

  const status = link.require_approval === 1 ? 'pending' : 'active'
  await execute(
    "INSERT INTO space_members (space_id, account_id, role, group_no, status, joined_at) VALUES (?, ?, 'member', NULL, ?, NOW())",
    [spaceId, accountId, status]
  )
  await createSession(event, accountId, spaceId)

  return apiOk(
    { accountId, spaceId, status },
    status === 'pending' ? '申请已提交，请等待管理员审批' : '加入成功，已自动登录'
  )
})
