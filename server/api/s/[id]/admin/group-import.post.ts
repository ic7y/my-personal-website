import { execute, query } from '../../../../utils/db'
import { ensureAccountForImport, findAccount, validateAccountId, validateDisplayName } from '../../../../utils/accounts'
import { apiFail, apiOk } from '../../../../utils/response'
import { requireSpaceAdmin } from '../../../../utils/space-admin'
import { optionFlag, pickColumn, readTableRows } from '../../../../utils/excel'
import { syncEmptyGroups } from '../../../../utils/space-state'

const ID_KEYS = ['账号标识', '学号', '工号', '账号', 'accountId', 'account_id', 'id']
const GROUP_KEYS = ['小组号', '组号', '分组号', 'groupNo', 'group', 'groupNumber']
const NAME_KEYS = ['显示名称', '姓名', '名称', 'displayName', 'name']
const GROUP_NAME_KEYS = ['组名', 'groupName']
const TOPIC_KEYS = ['选题', '已选选题', '题目', 'topic', 'topicTitle']

/** 「选题1:电动汽车充电行为…」→「电动汽车充电行为…」 */
function normalizeTopicTitle(value: string): string {
  const text = String(value ?? '').trim()
  if (!text) return ''
  const matched = text.match(/^(?:选题|题目)\s*\d*\s*[:：]\s*(.+)$/)
  return (matched ? matched[1] : text).trim()
}

export default defineEventHandler(async (event) => {
  const spaceId = String(getRouterParam(event, 'id') || '')
  const session = await requireSpaceAdmin(event, spaceId)
  if (!session) return apiFail(event, 401, '请先登录管理员账号', 'NOT_AUTHORIZED')

  let parsed: Awaited<ReturnType<typeof readTableRows>>
  try {
    parsed = await readTableRows(event)
  } catch (err: any) {
    return apiFail(event, 400, err?.message || 'Excel 解析失败', 'INVALID_FILE')
  }
  const rows = parsed.rows
  if (!rows.length) return apiFail(event, 400, '导入列表为空', 'EMPTY_ROWS')

  // 默认自动补建缺失成员：分组表通常自带姓名，可直接作为成员名单使用。
  // 传 autoBind=false 时保持严格校验：不在空间成员表的账号标为异常。
  const autoBind = optionFlag(parsed.options.autoBind, true)

  const memberRows = await query(
    `SELECT m.account_id AS accountId, m.group_no AS groupNo,
            COALESCE(a.display_name, m.account_id) AS displayName
       FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
      WHERE m.space_id = ? AND m.status = 'active'`,
    [spaceId]
  )
  const memberMap = new Map<string, any>(memberRows.map((m: any) => [String(m.accountId), m]))

  const topicRows = await query('SELECT id, title, max_groups AS maxGroups FROM space_topics WHERE space_id = ?', [spaceId])
  const topicMap = new Map<string, any>(topicRows.map((t: any) => [String(t.title).trim(), t]))

  const changed: any[] = []
  const unchanged: any[] = []
  const invalid: any[] = []
  const warnings: any[] = []
  const autoBound: any[] = []
  const topicsCreated: any[] = []
  const topicBindings: any[] = []
  const seen = new Set<string>()
  const boundGroups = new Set<number>()

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]
    const accountId = pickColumn(row, ID_KEYS)
    const rawGroup = pickColumn(row, GROUP_KEYS)
    const displayName = pickColumn(row, NAME_KEYS)
    const groupName = pickColumn(row, GROUP_NAME_KEYS)
    const topicTitle = normalizeTopicTitle(pickColumn(row, TOPIC_KEYS))
    const line = index + 2
    let member = memberMap.get(accountId)

    if (!member) {
      if (!autoBind) {
        invalid.push({ row: line, accountId, reason: '账号标识不存在于当前空间成员表' })
        continue
      }
      const check = validateAccountId(accountId)
      if (!check.ok) {
        invalid.push({ row: line, accountId, reason: check.message || '账号标识格式不正确' })
        continue
      }
      const nameCheck = validateDisplayName(displayName)
      const fallbackName = nameCheck.ok ? nameCheck.name! : accountId
      const result = await ensureAccountForImport(accountId, fallbackName)
      await execute(
        `INSERT INTO space_members (space_id, account_id, role, group_no, status, joined_at)
         VALUES (?, ?, 'member', NULL, 'active', NOW())
         ON DUPLICATE KEY UPDATE status = 'active'`,
        [spaceId, accountId]
      )
      const account = await findAccount(accountId)
      const actualName = account?.display_name || fallbackName
      member = { accountId, groupNo: null, displayName: actualName }
      memberMap.set(accountId, member)
      autoBound.push({
        row: line,
        accountId,
        displayName: actualName,
        createdGlobalAccount: result.created,
        initialPassword: result.created ? accountId : null
      })
      if (!nameCheck.ok && displayName) warnings.push({ row: line, accountId, reason: `显示名称「${displayName}」无效，已使用账号标识` })
    }

    if (seen.has(accountId)) {
      invalid.push({ row: line, accountId, reason: '账号标识在表中重复' })
      continue
    }
    seen.add(accountId)

    const groupNo = Number(rawGroup)
    if (!Number.isInteger(groupNo) || groupNo < 1 || groupNo > 999) {
      invalid.push({ row: line, accountId, reason: '小组号需为 1-999 的整数' })
      continue
    }
    if (displayName && displayName !== member.displayName) {
      warnings.push({ row: line, accountId, reason: `显示名称不一致：表内「${displayName}」，当前「${member.displayName}」` })
    }

    const from = member.groupNo === null || member.groupNo === undefined ? null : Number(member.groupNo)
    if (from === groupNo) {
      unchanged.push({ accountId, displayName: member.displayName, groupNo })
    } else {
      changed.push({ accountId, displayName: member.displayName, from, to: groupNo })
      await execute('UPDATE space_members SET group_no = ? WHERE space_id = ? AND account_id = ?', [groupNo, spaceId, accountId])
    }

    const before = await query(
      'SELECT group_name, creator_account_id, topic_id FROM space_groups WHERE space_id = ? AND group_no = ?',
      [spaceId, groupNo]
    )
    if (!before.length) {
      await execute(
        'INSERT INTO space_groups (space_id, group_no, group_name, creator_account_id) VALUES (?, ?, ?, NULL)',
        [spaceId, groupNo, groupName || `第 ${groupNo} 组`]
      )
    } else if (groupName && before[0].group_name && groupName !== before[0].group_name) {
      warnings.push({ row: line, accountId, reason: `组名不一致：表内「${groupName}」，当前「${before[0].group_name}」` })
    }

    if (!topicTitle) continue
    if (topicTitle.length > 200) {
      warnings.push({ row: line, accountId, reason: `选题标题超过 200 字符，已跳过：${topicTitle.slice(0, 40)}…` })
      continue
    }

    let topic = topicMap.get(topicTitle)
    if (!topic) {
      const inserted = await execute(
        'INSERT INTO space_topics (space_id, title, description, max_groups, created_at) VALUES (?, ?, ?, NULL, NOW())',
        [spaceId, topicTitle, '']
      )
      topic = { id: Number(inserted.insertId), title: topicTitle, maxGroups: null }
      topicMap.set(topicTitle, topic)
      topicsCreated.push({ topicId: topic.id, title: topicTitle })
    }

    if (boundGroups.has(groupNo)) continue
    boundGroups.add(groupNo)

    const currentRows = await query('SELECT topic_id FROM space_groups WHERE space_id = ? AND group_no = ?', [spaceId, groupNo])
    const currentId = currentRows[0]?.topic_id ? Number(currentRows[0].topic_id) : null
    if (currentId === Number(topic.id)) continue

    if (topic.maxGroups !== null && topic.maxGroups !== undefined) {
      const used = await query('SELECT COUNT(*) AS n FROM space_groups WHERE space_id = ? AND topic_id = ?', [spaceId, topic.id])
      if (Number(used[0]?.n || 0) >= Number(topic.maxGroups)) {
        warnings.push({ row: line, accountId, reason: `选题「${topicTitle}」最多可选 ${topic.maxGroups} 组，第 ${groupNo} 组未绑定` })
        continue
      }
    }
    await execute('UPDATE space_groups SET topic_id = ? WHERE space_id = ? AND group_no = ?', [topic.id, spaceId, groupNo])
    topicBindings.push({ groupNo, topicId: topic.id, topicTitle })
  }

  await syncEmptyGroups(spaceId)
  return apiOk(
    {
      totalRows: rows.length,
      validRows: seen.size,
      autoBind,
      autoBound,
      changed,
      unchanged,
      invalid,
      warnings,
      topicsCreated,
      topicBindings
    },
    `分组导入完成：换组 ${changed.length} 人，异常 ${invalid.length} 条，新绑定成员 ${autoBound.length} 人，新建选题 ${topicsCreated.length} 个`
  )
})
