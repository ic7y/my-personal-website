import { query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getGroups, getSettings, getTopicUsage, getUnassigned } from '../../../../utils/space-state'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const settings = await getSettings(spaceId)
  const activityId = Number(settings.current_activity_id || 0)

  // 每个查询独立兜底：任一统计查询异常都不应让整个管理页 500。
  const settled = await Promise.allSettled([
    query('SELECT id, name, created_at FROM spaces WHERE id = ?', [spaceId]),
    query(
      `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName,
              m.role, m.group_no AS groupNo, m.group_change_count AS changeCount,
              m.status, m.joined_at AS joinedAt
         FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
        WHERE m.space_id = ?
        ORDER BY m.group_no, m.account_id`,
      [spaceId]
    ),
    query('SELECT account_id AS accountId, display_name AS displayName FROM import_roster WHERE space_id = ? ORDER BY account_id', [spaceId]),
    query('SELECT token, require_approval AS requireApproval, active, created_at AS createdAt FROM join_links WHERE space_id = ? ORDER BY created_at DESC', [spaceId]),
    getTopicUsage(spaceId),
    getGroups(spaceId),
    getUnassigned(spaceId),
    query('SELECT account_id AS accountId, display_name AS displayName FROM group_candidates WHERE space_id = ? ORDER BY account_id', [spaceId]),
    query(
      `SELECT a.id, a.name, a.active, a.created_at AS createdAt,
              (SELECT COUNT(*) FROM evaluations e WHERE e.activity_id = a.id AND e.space_id = a.space_id) AS evaluationCount
         FROM evaluation_activities a WHERE a.space_id = ? ORDER BY a.created_at DESC`,
      [spaceId]
    ),
    query('SELECT score FROM evaluations WHERE space_id = ? AND activity_id = ?', [spaceId, activityId])
  ])
  const emptyRow = (label: string) => (reason: any) => {
    console.error(`[admin overview] ${label} failed`, reason?.reason || reason)
    return [] as any[]
  }
  const [spaceRows, memberRows, rosterRows, linkRows, topics, groups, unassigned, candidates, activityRows, evalRows] =
    settled.map((item, i) => item.status === 'fulfilled' ? item.value : emptyRow(['spaces', 'members', 'roster', 'links', 'topics', 'groups', 'unassigned', 'candidates', 'activities', 'evaluations'][i])(item))

  if (!spaceRows.length) return apiFail(event, 404, '空间不存在', 'SPACE_NOT_FOUND')

  const memberIds = new Set(memberRows.map((m: any) => String(m.accountId)))
  const unjoined = rosterRows.filter((r: any) => !memberIds.has(String(r.accountId)))
  const scores = evalRows.map((r: any) => Number(r.score)).filter((n) => Number.isFinite(n))
  const avgScore = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100 : null

  return apiOk({
    space: { id: spaceRows[0].id, name: spaceRows[0].name },
    settings,
    members: memberRows,
    roster: rosterRows,
    unjoined,
    links: linkRows,
    topics,
    groups,
    unassigned,
    candidates,
    activities: activityRows,
    currentActivityId: activityId || null,
    stats: {
      memberCount: memberRows.filter((m: any) => m.status === 'active').length,
      pendingCount: memberRows.filter((m: any) => m.status === 'pending').length,
      groupCount: groups.length,
      soloGroupCount: groups.filter((g: any) => g.solo).length,
      topicCount: topics.length,
      evaluationCount: evalRows.length,
      avgScore
    }
  })
})
