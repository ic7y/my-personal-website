import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireMember } from '../../../../utils/space-admin'
import { getCurrentActivity } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireMember(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录空间成员账号', 'NOT_AUTHORIZED')

  const activity = await getCurrentActivity(spaceId)
  if (!activity) return apiFail(event, 400, '当前空间暂无进行中的互评活动', 'NO_ACTIVE_ACTIVITY')

  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  const rateeId = String(body?.rateeId ?? '').trim()
  const score = Number(body?.score)
  const comment = String(body?.comment ?? '').trim().slice(0, 1000)

  if (!rateeId) return apiFail(event, 400, '缺少被评价人', 'MISSING_RATEE')
  if (rateeId === session.accountId) return apiFail(event, 400, '不能评价自己', 'CANNOT_RATE_SELF')
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    return apiFail(event, 400, '评分需为 0-100 的整数', 'INVALID_SCORE')
  }

  const selfRows = await query(
    "SELECT group_no AS groupNo FROM space_members WHERE space_id = ? AND account_id = ? AND status = 'active'",
    [spaceId, session.accountId]
  )
  const myGroup = selfRows[0]?.groupNo
  if (myGroup === null || myGroup === undefined) {
    return apiFail(event, 400, '你需要先加入小组才能互评', 'NO_GROUP')
  }

  const peers = await query(
    `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName, m.group_no AS groupNo
       FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
      WHERE m.space_id = ? AND m.status = 'active' AND m.group_no = ? AND m.account_id <> ?`,
    [spaceId, myGroup, session.accountId]
  )
  // 单人组无互评对象，按满分处理，不要求提交
  if (!peers.length) return apiOk({ autoScore: 100, groupNo: myGroup }, '单人组免评，按满分 100 处理')
  if (!peers.some((p: any) => String(p.accountId) === rateeId)) {
    return apiFail(event, 403, '只能评价当前同组的成员', 'NOT_SAME_GROUP')
  }

  await execute(
    `INSERT INTO evaluations (space_id, activity_id, rater_id, ratee_id, group_no, score, comment, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
     ON DUPLICATE KEY UPDATE group_no = VALUES(group_no), score = VALUES(score), comment = VALUES(comment), updated_at = NOW()`,
    [spaceId, activity.id, session.accountId, rateeId, myGroup, score, comment]
  )
  return apiOk(
    {
      activityId: activity.id,
      raterId: session.accountId,
      rateeId,
      groupNo: myGroup,
      score,
      comment
    },
    '评价已保存'
  )
})
