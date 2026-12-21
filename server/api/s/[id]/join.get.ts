import { query } from '../../../utils/db'
import { apiFail, apiOk } from '../../../utils/response'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const token = String(getQuery(event).token || '')
  const rows = await query(
    'SELECT l.space_id, l.require_approval, l.active, s.name FROM join_links l INNER JOIN spaces s ON s.id = l.space_id WHERE l.token = ?',
    [token]
  )
  const link = rows[0] as any
  if (!link || link.active !== 1 || link.space_id !== spaceId) {
    return apiFail(event, 400, '加入链接无效、已停用或与当前空间不匹配', 'INVALID_JOIN_LINK')
  }
  return apiOk({
    spaceId: link.space_id,
    spaceName: link.name,
    requireApproval: link.require_approval === 1
  })
})
