import { execute, query } from '../../../../utils/db'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { getSettings } from '../../../../utils/space-state'
import { pickColumn, readTableRows } from '../../../../utils/excel'

const RATER_KEYS = ['评价人账号标识', '评价人', 'raterId', 'rater_id', 'rater']
const RATEE_KEYS = ['被评价人账号标识', '被评价人', 'rateeId', 'ratee_id', 'ratee']
const SCORE_KEYS = ['分数', '评分', 'score']

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  const contentType = String(getHeader(event, 'content-type') || '')
  const isMultipart = contentType.includes('multipart/form-data')
  const queryAction = String(getQuery(event).action || '')
  const body = (isMultipart || queryAction === 'bulk-import')
    ? {}
    : await readBody(event).catch(() => ({})) as Record<string, any>
  const action = queryAction || (isMultipart ? 'bulk-import' : String(body?.action ?? 'update'))
  const settings = await getSettings(spaceId)
  const activityId = Number(body?.activityId || settings.current_activity_id || 0)

  const writeScore = async (raterId: string, rateeId: string, score: number, comment = '') => {
    const rows = await query(
      'SELECT score FROM evaluations WHERE space_id = ? AND activity_id = ? AND rater_id = ? AND ratee_id = ?',
      [spaceId, activityId, raterId, rateeId]
    )
    const oldScore = rows.length ? Number(rows[0].score) : null
    const groupRows = await query(
      'SELECT group_no AS groupNo FROM space_members WHERE space_id = ? AND account_id = ?',
      [spaceId, raterId]
    )
    const groupNo = Number(groupRows[0]?.groupNo || 0)
    await execute(
      `INSERT INTO evaluations (space_id, activity_id, rater_id, ratee_id, group_no, score, comment, created_at, updated_at, modified_by, modified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?, NOW())
       ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), modified_by = VALUES(modified_by), modified_at = NOW()`,
      [spaceId, activityId, raterId, rateeId, groupNo, score, comment, session.accountId]
    )
    if (oldScore !== null && oldScore !== score) {
      await execute(
        `INSERT INTO score_change_logs (space_id, activity_id, rater_id, ratee_id, old_score, new_score, operator_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [spaceId, activityId, raterId, rateeId, oldScore, score, session.accountId]
      )
    }
    return { raterId, rateeId, oldScore, newScore: score }
  }

  if (action === 'delete') {
    const raterId = String(body?.raterId ?? '')
    const rateeId = String(body?.rateeId ?? '')
    if (!raterId || !rateeId) return apiFail(event, 400, '缺少评价人或被评价人', 'MISSING_ACCOUNT')
    const result = await execute(
      'DELETE FROM evaluations WHERE space_id = ? AND activity_id = ? AND rater_id = ? AND ratee_id = ?',
      [spaceId, activityId, raterId, rateeId]
    )
    return apiOk({ deleted: result.affectedRows > 0 }, '评价记录已删除')
  }

  if (action === 'bulk-import') {
    let rows: Record<string, any>[]
    try {
      rows = (await readTableRows(event)).rows
    } catch (err: any) {
      return apiFail(event, 400, err?.message || 'Excel 解析失败', 'INVALID_FILE')
    }
    if (!rows.length) return apiFail(event, 400, '导入列表为空', 'EMPTY_ROWS')
    const changes: any[] = []
    const invalid: any[] = []
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]
      const raterId = pickColumn(row, RATER_KEYS)
      const rateeId = pickColumn(row, RATEE_KEYS)
      const score = Number(pickColumn(row, SCORE_KEYS))
      if (!raterId || !rateeId || !Number.isInteger(score) || score < 0 || score > 100) {
        invalid.push({ row: index + 2, raterId, rateeId, score, reason: '评价人、被评价人不能为空，分数需为 0-100 的整数' })
        continue
      }
      changes.push(await writeScore(raterId, rateeId, score))
    }
    return apiOk({ changes, invalid }, `批量更新 ${changes.length} 条，异常 ${invalid.length} 条`)
  }

  const raterId = String(body?.raterId ?? '')
  const rateeId = String(body?.rateeId ?? '')
  const score = Number(body?.score)
  if (!raterId || !rateeId) return apiFail(event, 400, '缺少评价人或被评价人', 'MISSING_ACCOUNT')
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    return apiFail(event, 400, '评分需为 0-100 的整数', 'INVALID_SCORE')
  }
  const change = await writeScore(raterId, rateeId, score, String(body?.comment ?? ''))
  return apiOk(change, '评分已更新并记录日志')
})
