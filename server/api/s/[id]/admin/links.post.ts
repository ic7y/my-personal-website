import { randomBytes } from 'node:crypto'
import { execute } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const action = String(body?.action ?? 'create')

  if (action === 'deactivate') {
    const token = String(body?.token ?? '')
    if (!token) return apiFail(event, 400, '缺少链接 token', 'MISSING_TOKEN')
    await execute('UPDATE join_links SET active = 0 WHERE token = ? AND space_id = ?', [token, spaceId])
    return apiOk({ token, active: false }, '链接已停用')
  }

  const token = randomBytes(24).toString('hex')
  const requireApproval = body?.requireApproval === true ? 1 : 0
  await execute(
    'INSERT INTO join_links (token, space_id, require_approval, active, created_by, created_at) VALUES (?, ?, ?, 1, ?, NOW())',
    [token, spaceId, requireApproval, session.accountId]
  )
  return apiOk(
    { token, requireApproval: !!requireApproval, joinUrl: `/s/${spaceId}/join?token=${token}` },
    '加入链接已生成'
  )
})
