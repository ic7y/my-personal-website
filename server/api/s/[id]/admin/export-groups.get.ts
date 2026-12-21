import { apiFail } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { buildXlsx } from '../../../../utils/excel'
import { getGroups } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const groups = await getGroups(spaceId)
  const rows: Record<string, any>[] = []
  for (const group of groups) {
    for (const member of group.members) {
      rows.push({
        组号: group.groupNo,
        账号标识: member.accountId,
        姓名: member.displayName,
        组名: group.groupName,
        选题: group.topicTitle || ''
      })
    }
  }

  setHeader(event, 'Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  setHeader(event, 'Content-Disposition', `attachment; filename="space-${spaceId}-groups.xlsx"`)
  return buildXlsx(rows, '分组结果')
})
