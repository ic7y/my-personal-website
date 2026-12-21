import { query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { getMembership } from '../../../../utils/accounts'
import { requireMember } from '../../../../utils/space-admin'
import { getCurrentActivity, getGroups, getSettings, getUnassigned } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const [membership, settings, groups, unassigned, candidates, activity] = await Promise.all([
    getMembership(spaceId, session.accountId),
    getSettings(spaceId),
    getGroups(spaceId),
    getUnassigned(spaceId),
    query('SELECT account_id AS accountId, display_name AS displayName FROM group_candidates WHERE space_id = ? ORDER BY account_id', [spaceId]),
    getCurrentActivity(spaceId)
  ])

  const groupNo = membership?.group_no ?? null
  const myGroup = groups.find((g: any) => g.groupNo === groupNo) || null
  const changeCount = Number((membership as any)?.group_change_count || 0)
  const maxChanges = settings.max_group_changes

  return apiOk({
    groupNo,
    groupName: myGroup?.groupName || null,
    peers: myGroup?.members || [],
    topic: myGroup?.topicId ? { id: myGroup.topicId, title: myGroup.topicTitle } : null,
    solo: myGroup?.solo ?? false,
    groups,
    unassigned,
    candidates,
    changeCount,
    maxChanges,
    canLeave: maxChanges === null || changeCount < maxChanges,
    canRenameGroup: !settings.group_rename_creator_only || myGroup?.creatorAccountId === session.accountId || membership?.role === 'admin',
    topicSelectCreatorOnly: !!settings.topic_select_creator_only,
    activity,
    settings: {
      maxGroupMembers: settings.max_group_members,
      maxGroups: settings.max_groups,
      maxGroupChanges: settings.max_group_changes
    }
  })
})
