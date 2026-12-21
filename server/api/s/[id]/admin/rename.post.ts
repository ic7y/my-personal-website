import { execute } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const name = String(body?.name ?? '').trim()
  if (!name || name.length > 128) return apiFail(event, 400, '空间名称需为 1-128 个字符', 'INVALID_NAME')

  await execute('UPDATE spaces SET name = ? WHERE id = ?', [name, spaceId])
  return apiOk({ id: spaceId, name }, '空间名称已更新')
})
