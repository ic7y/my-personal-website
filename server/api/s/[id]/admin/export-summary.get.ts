import { query } from '../../../../utils/db'
import { apiFail } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getGroups, getSettings } from '../../../../utils/space-state'
import { buildXlsx } from '../../../../utils/excel'

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const settings = await getSettings(spaceId)
  const activityId = Number(getQuery(event).activityId || 0) || Number(settings.current_activity_id || 0)
  const [groups, evaluations] = await Promise.all([
    getGroups(spaceId),
    query(
      `SELECT rater_id AS raterId, ratee_id AS rateeId, score
         FROM evaluations WHERE space_id = ? AND activity_id = ?`,
      [spaceId, activityId]
    )
  ])

  const scoreMap = new Map(evaluations.map((e: any) => [`${e.raterId}|${e.rateeId}`, Number(e.score)]))
  const allRaters = groups.flatMap((g: any) => g.members).sort((a: any, b: any) => a.groupNo - b.groupNo || a.accountId.localeCompare(b.accountId))
  const nameCount = new Map<string, number>()
  for (const rater of allRaters) nameCount.set(rater.displayName, (nameCount.get(rater.displayName) || 0) + 1)
  const labelFor = (member: any) =>
    (nameCount.get(member.displayName) || 0) > 1
      ? `${member.displayName}(${member.accountId})`
      : String(member.displayName)

  const headers = ['被评价人账号标识', '被评价人显示名称', '组号', ...Array.from(new Map(allRaters.map((m: any) => [m.accountId, labelFor(m)])).values()), '平均分']
  const rows: Record<string, any>[] = []

  for (const group of groups) {
    for (const ratee of group.members) {
      const peers = group.members.filter((m: any) => m.accountId !== ratee.accountId)
      const row: Record<string, any> = {
        被评价人账号标识: ratee.accountId,
        被评价人显示名称: ratee.displayName,
        组号: group.groupNo
      }
      let average: string | number = ''
      if (peers.length === 0) {
        // 单人组免评，平均分按满分 100
        average = '100.00'
      } else {
        const scores: number[] = []
        for (const rater of peers) {
          const score = scoreMap.get(`${rater.accountId}|${ratee.accountId}`)
          if (score !== undefined) {
            row[labelFor(rater)] = score
            scores.push(score)
          }
        }
        if (scores.length) average = (scores.reduce((sum, n) => sum + n, 0) / scores.length).toFixed(2)
      }
      // 补齐列名，保证每行列顺序一致
      for (const label of headers) if (row[label] === undefined) row[label] = ''
      row['平均分'] = average
      rows.push(row)
    }
  }

  const buffer = buildXlsx(rows, '互评汇总')
  setHeader(event, 'Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  setHeader(event, 'Content-Disposition', `attachment; filename="space-${spaceId}-summary.xlsx"`)
  return buffer
})
