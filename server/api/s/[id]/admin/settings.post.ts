import { execute } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getSettings } from '../../../../utils/space-state'

function optionalPositive(value: any, label: string, allowZero = false): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  const min = allowZero ? 0 : 1
  if (!Number.isInteger(number) || number < min || number > 9999) {
    throw new Error(`${label}需为 ${min}-9999 的整数`)
  }
  return number
}

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  let maxGroupMembers: number | null
  let maxGroups: number | null
  let maxGroupChanges: number | null
  try {
    maxGroupMembers = optionalPositive(body?.maxGroupMembers, '每组最大人数')
    maxGroups = optionalPositive(body?.maxGroups, '最多组数')
    maxGroupChanges = optionalPositive(body?.maxGroupChanges, '最多换组次数', true)
  } catch (err: any) {
    return apiFail(event, 400, err.message, 'INVALID_SETTING')
  }

  await execute(
    `INSERT INTO space_settings
        (space_id, max_group_members, max_groups, max_group_changes, group_rename_creator_only, topic_select_creator_only)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
        max_group_members = VALUES(max_group_members),
        max_groups = VALUES(max_groups),
        max_group_changes = VALUES(max_group_changes),
        group_rename_creator_only = VALUES(group_rename_creator_only),
        topic_select_creator_only = VALUES(topic_select_creator_only)`,
    [
      spaceId,
      maxGroupMembers,
      maxGroups,
      maxGroupChanges,
      body?.groupRenameCreatorOnly === true ? 1 : 0,
      body?.topicSelectCreatorOnly === true ? 1 : 0
    ]
  )
  return apiOk(await getSettings(spaceId), '分组设置已保存')
})
