import { execute, query } from './db'

export type SpaceSettings = {
  space_id: string
  max_group_members: number | null
  max_groups: number | null
  max_group_changes: number | null
  group_rename_creator_only: number
  topic_select_creator_only: number
  current_activity_id: number | null
}

const DEFAULT_SETTINGS: SpaceSettings = {
  space_id: '',
  max_group_members: null,
  max_groups: null,
  max_group_changes: null,
  group_rename_creator_only: 0,
  topic_select_creator_only: 0,
  current_activity_id: null
}

export async function getSettings(spaceId: string): Promise<SpaceSettings> {
  const rows = await query('SELECT * FROM space_settings WHERE space_id = ?', [spaceId])
  return { ...DEFAULT_SETTINGS, ...(rows[0] || {}), space_id: spaceId }
}

/** 按组号升序返回小组、成员和已选选题。 */
export async function getGroups(spaceId: string): Promise<any[]> {
  const [groups, members, topics] = await Promise.all([
    query(
      `SELECT g.group_no AS groupNo, g.group_name AS groupName, g.creator_account_id AS creatorAccountId,
              g.topic_id AS topicId, t.title AS topicTitle
         FROM space_groups g
         LEFT JOIN space_topics t ON t.id = g.topic_id AND t.space_id = g.space_id
        WHERE g.space_id = ?
        ORDER BY g.group_no ASC`,
      [spaceId]
    ),
    query(
      `SELECT m.account_id AS accountId, m.group_no AS groupNo,
              COALESCE(a.display_name, m.account_id) AS displayName, m.role
         FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
        WHERE m.space_id = ? AND m.status = 'active' AND m.group_no IS NOT NULL
        ORDER BY m.group_no, m.account_id`,
      [spaceId]
    ),
    query('SELECT id, title, max_groups AS maxGroups FROM space_topics WHERE space_id = ?', [spaceId])
  ])

  const topicMap = new Map(topics.map((t: any) => [Number(t.id), t]))
  return groups.map((g: any) => {
    const groupNo = Number(g.groupNo)
    const groupMembers = members.filter((m: any) => Number(m.groupNo) === groupNo)
    const topic = topicMap.get(Number(g.topicId))
    return {
      groupNo,
      groupName: g.groupName || `第 ${groupNo} 组`,
      creatorAccountId: g.creatorAccountId || null,
      topicId: g.topicId || null,
      topicTitle: topic?.title || null,
      topicMaxGroups: topic?.maxGroups ?? null,
      members: groupMembers,
      memberCount: groupMembers.length,
      solo: groupMembers.length === 1
    }
  })
}

export async function getTopicUsage(spaceId: string): Promise<any[]> {
  const rows = await query(
    `SELECT t.id, t.title, t.description, t.max_groups AS maxGroups, t.created_at AS createdAt,
            (SELECT COUNT(*) FROM space_groups g WHERE g.space_id = t.space_id AND g.topic_id = t.id) AS selectedGroups
       FROM space_topics t
      WHERE t.space_id = ?
      ORDER BY t.created_at DESC, t.id DESC`,
    [spaceId]
  )
  return rows.map((row: any) => ({
    ...row,
    selectedGroups: Number(row.selectedGroups || 0),
    remaining: row.maxGroups === null || row.maxGroups === undefined ? null : Math.max(0, Number(row.maxGroups) - Number(row.selectedGroups || 0))
  }))
}

export async function getUnassigned(spaceId: string): Promise<any[]> {
  return query(
    `SELECT m.account_id AS accountId, COALESCE(a.display_name, m.account_id) AS displayName, m.role
       FROM space_members m LEFT JOIN global_accounts a ON a.account_id = m.account_id
      WHERE m.space_id = ? AND m.status = 'active' AND m.group_no IS NULL
      ORDER BY m.account_id`,
    [spaceId]
  )
}

export async function getCurrentActivity(spaceId: string): Promise<any | null> {
  const settings = await getSettings(spaceId)
  if (!settings.current_activity_id) return null
  const rows = await query(
    'SELECT id, name, created_by AS createdBy, created_at AS createdAt FROM evaluation_activities WHERE id = ? AND space_id = ?',
    [settings.current_activity_id, spaceId]
  )
  return rows[0] || null
}

/** 删除没有成员的小组，使组号可被后续新建组复用。 */
export async function syncEmptyGroups(spaceId: string): Promise<void> {
  await execute(
    `DELETE g FROM space_groups g
      WHERE g.space_id = ?
        AND NOT EXISTS (
          SELECT 1 FROM space_members m
           WHERE m.space_id = g.space_id AND m.group_no = g.group_no AND m.status = 'active'
        )`,
    [spaceId]
  )
}

/** 找到从 1 开始的第一个空组号。 */
export async function nextFreeGroupNo(spaceId: string): Promise<number> {
  const rows = await query('SELECT group_no AS groupNo FROM space_groups WHERE space_id = ?', [spaceId])
  const used = new Set(rows.map((r: any) => Number(r.groupNo)))
  let no = 1
  while (used.has(no)) no += 1
  return no
}
