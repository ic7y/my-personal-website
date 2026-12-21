import { apiFail, apiOk } from '../../../../utils/response'
import { requireMember } from '../../../../utils/space-admin'
import { getSettings, getTopicUsage } from '../../../../utils/space-state'
import { getMembership } from '../../../../utils/accounts'
import { query } from '../../../../utils/db'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const [topics, settings, membership, selected] = await Promise.all([
    getTopicUsage(spaceId),
    getSettings(spaceId),
    getMembership(spaceId, session.accountId),
    query('SELECT group_no AS groupNo, topic_id AS topicId FROM space_groups WHERE space_id = ?', [spaceId])
  ])

  const groupNo = membership?.group_no ?? null
  const myGroup = selected.find((g: any) => Number(g.groupNo) === Number(groupNo))
  const creatorRow = groupNo
    ? await query('SELECT creator_account_id AS creatorId FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    : []

  return apiOk({
    topics,
    groupNo,
    currentTopicId: myGroup?.topicId ?? null,
    canSelect: groupNo !== null,
    creatorOnly: !!settings.topic_select_creator_only,
    isGroupCreator: !!creatorRow[0]?.creatorId && creatorRow[0].creatorId === session.accountId
  })
})
