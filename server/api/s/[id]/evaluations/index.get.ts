import { query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { getMembership, isSpaceAdmin } from '../../../../utils/accounts'
import { requireMember } from '../../../../utils/space-admin'
import { getCurrentActivity } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const [activity, membership, admin] = await Promise.all([
    getCurrentActivity(spaceId),
    getMembership(spaceId, session.accountId),
    isSpaceAdmin(spaceId, session.accountId, session)
  ])
  const groupNo = membership?.group_no ?? null

  const peers = groupNo === null
    ? []
    : await query(
        `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName
           FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
          WHERE m.space_id = ? AND m.status = 'active' AND m.group_no = ? AND m.account_id <> ?
          ORDER BY m.account_id`,
        [spaceId, groupNo, session.accountId]
      )

  if (!activity) {
    return apiOk({
      activity: null,
      peers,
      solo: peers.length === 0 && groupNo !== null,
      evaluations: [],
      mySubmittedCount: 0,
      isAdmin: admin
    })
  }

  const where = admin ? '' : ' AND (e.rater_id = ? OR e.ratee_id = ?)'
  const params = admin
    ? [spaceId, activity.id]
    : [spaceId, activity.id, session.accountId, session.accountId]
  const rows = await query(
    `SELECT e.rater_id AS raterId, r.display_name AS raterName, e.ratee_id AS rateeId,
            t.display_name AS rateeName, e.group_no AS groupNo, e.score, e.comment,
            e.created_at AS createdAt, e.updated_at AS updatedAt,
            e.modified_by AS modifiedBy, e.modified_at AS modifiedAt,
            CASE WHEN mr.group_no IS NOT NULL AND mr.group_no = mt.group_no THEN '是' ELSE '否' END AS currentSameGroup
       FROM evaluations e
       LEFT JOIN global_accounts r ON r.account_id = e.rater_id
       LEFT JOIN global_accounts t ON t.account_id = e.ratee_id
       LEFT JOIN space_members mr ON mr.space_id = e.space_id AND mr.account_id = e.rater_id
       LEFT JOIN space_members mt ON mt.space_id = e.space_id AND mt.account_id = e.ratee_id
      WHERE e.space_id = ? AND e.activity_id = ?${where}
      ORDER BY e.group_no, e.rater_id, e.ratee_id`,
    params
  )

  const submitted = await query(
    'SELECT COUNT(*) AS n FROM evaluations WHERE space_id = ? AND activity_id = ? AND rater_id = ?',
    [spaceId, activity.id, session.accountId]
  )

  return apiOk({
    activity,
    peers,
    solo: peers.length === 0 && groupNo !== null,
    evaluations: rows,
    mySubmittedCount: Number(submitted[0]?.n || 0),
    isAdmin: admin
  })
})
