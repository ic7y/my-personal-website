import { execute } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { getMembership } from '../../../../utils/accounts'
import { requireMember } from '../../../../utils/space-admin'
import { getSettings, syncEmptyGroups } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const membership = await getMembership(spaceId, session.accountId)
  if (membership?.group_no === null || membership?.group_no === undefined) {
    return apiFail(event, 400, '你当前未在任何小组中', 'NO_GROUP')
  }
  const settings = await getSettings(spaceId)
  const changeCount = Number((membership as any)?.group_change_count || 0)
  if (settings.max_group_changes !== null && changeCount >= settings.max_group_changes) {
    return apiFail(event, 403, `换组次数已达上限 ${settings.max_group_changes}`, 'MAX_CHANGES_REACHED')
  }

  // 只清空分组号，历史评价记录（作为评价人或被评价人）全部保留
  await execute(
    'UPDATE space_members SET group_no = NULL, group_change_count = group_change_count + 1 WHERE space_id = ? AND account_id = ?',
    [spaceId, session.accountId]
  )
  // 单人组退出后原组消失，组号可被后续新建组复用
  await syncEmptyGroups(spaceId)
  return apiOk({ accountId: session.accountId, groupNo: null }, '已退出当前组，可以重新选择小组')
})
