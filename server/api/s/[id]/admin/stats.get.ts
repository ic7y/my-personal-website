import { query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getGroups, getSettings } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const settings = await getSettings(spaceId)
  const activityId = settings.current_activity_id || 0
  const [activities, members, groups, submitted] = await Promise.all([
    query(
      `SELECT a.id, a.name, a.active, a.created_by AS createdBy, a.created_at AS createdAt,
              (SELECT COUNT(*) FROM evaluations e WHERE e.activity_id = a.id AND e.space_id = a.space_id) AS evaluationCount,
              (SELECT COUNT(*) FROM activity_group_snapshot s WHERE s.activity_id = a.id) AS snapshotCount
         FROM evaluation_activities a WHERE a.space_id = ?
        ORDER BY a.created_at DESC`,
      [spaceId]
    ),
    query(
      `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName,
              m.group_no AS groupNo, m.role
         FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
        WHERE m.space_id = ? AND m.status = 'active'
        ORDER BY m.group_no, m.account_id`,
      [spaceId]
    ),
    getGroups(spaceId),
    query(
      'SELECT rater_id AS raterId, COUNT(*) AS n FROM evaluations WHERE space_id = ? AND activity_id = ? GROUP BY rater_id',
      [spaceId, activityId]
    )
  ])

  const groupSize = new Map(groups.map((g: any) => [Number(g.groupNo), Number(g.memberCount)]))
  const submittedMap = new Map(submitted.map((s: any) => [String(s.raterId), Number(s.n)]))
  const memberStats = members.map((m: any) => {
    const groupNo = m.groupNo === null || m.groupNo === undefined ? null : Number(m.groupNo)
    const peers = groupNo === null ? 0 : Math.max(0, (groupSize.get(groupNo) || 1) - 1)
    const count = submittedMap.get(String(m.accountId)) || 0
    const solo = peers === 0 && groupNo !== null
    return {
      ...m,
      groupNo,
      peers,
      submitted: count,
      solo,
      fullyUnsubmitted: !solo && groupNo !== null && count === 0,
      incomplete: !solo && groupNo !== null && count < peers
    }
  })

  const evaluations = await query(
    `SELECT e.rater_id AS raterId, r.display_name AS raterName, e.ratee_id AS rateeId,
            t.display_name AS rateeName, e.group_no AS groupNo, e.score, e.comment,
            e.modified_by AS modifiedBy, e.modified_at AS modifiedAt, e.updated_at AS updatedAt,
            CASE WHEN mr.group_no IS NOT NULL AND mr.group_no = mt.group_no THEN '是' ELSE '否' END AS currentSameGroup
       FROM evaluations e
       LEFT JOIN global_accounts r ON r.account_id = e.rater_id
       LEFT JOIN global_accounts t ON t.account_id = e.ratee_id
       LEFT JOIN space_members mr ON mr.space_id = e.space_id AND mr.account_id = e.rater_id
       LEFT JOIN space_members mt ON mt.space_id = e.space_id AND mt.account_id = e.ratee_id
      WHERE e.space_id = ? AND e.activity_id = ?
      ORDER BY e.group_no, e.rater_id, e.ratee_id`,
    [spaceId, activityId]
  )

  const logs = await query(
    `SELECT l.id, l.rater_id AS raterId, l.ratee_id AS rateeId, l.old_score AS oldScore,
            l.new_score AS newScore, l.operator_id AS operatorId, l.created_at AS createdAt
       FROM score_change_logs l
      WHERE l.space_id = ? AND l.activity_id = ?
      ORDER BY l.created_at DESC LIMIT 200`,
    [spaceId, activityId]
  )

  return apiOk({
    currentActivityId: activityId || null,
    activities,
    members: memberStats,
    groups,
    soloGroups: groups.filter((g: any) => g.solo),
    evaluations,
    logs,
    summary: {
      totalMembers: memberStats.length,
      fullyUnsubmitted: memberStats.filter((m: any) => m.fullyUnsubmitted),
      incomplete: memberStats.filter((m: any) => m.incomplete),
      soloCount: groups.filter((g: any) => g.solo).length
    }
  })
})
