import { query } from '../../../../utils/db'
import { apiFail } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getSettings } from '../../../../utils/space-state'

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const settings = await getSettings(spaceId)
  const queryActivity = Number(getQuery(event).activityId || 0)
  const activityId = queryActivity || Number(settings.current_activity_id || 0)

  // LEFT JOIN 保证被移出空间的成员历史评价仍能导出
  const rows = await query(
    `SELECT COALESCE(r.display_name, e.rater_id) AS raterName, e.rater_id AS raterId,
            COALESCE(t.display_name, e.ratee_id) AS rateeName, e.ratee_id AS rateeId,
            e.score,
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

  const lines = [['评价人显示名称', '评价人账号标识', '被评价人显示名称', '被评价人账号标识', '分数', '当前是否同组'].map(csvCell).join(',')]
  for (const row of rows as any[]) {
    lines.push([row.raterName, row.raterId, row.rateeName, row.rateeId, row.score, row.currentSameGroup].map(csvCell).join(','))
  }

  setHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setHeader(event, 'Content-Disposition', `attachment; filename="space-${spaceId}-evaluations.csv"`)
  return '\uFEFF' + lines.join('\r\n')
})
