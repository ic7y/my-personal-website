import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { getCookie, setCookie, deleteCookie } from 'h3'
import type { H3Event } from 'h3'
import { query, execute } from './db'

export const SESSION_COOKIE = 'amigo_sid'
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

export type Session = {
  token: string
  accountId: string
  spaceId: string | null
  spaceAdminGranted: boolean
}

export type Account = {
  account_id: string
  display_name: string
  password_hash: string
  created_at: Date | string
}

export function normalizeAccountId(value: unknown): string {
  return String(value ?? '').trim()
}

export function validateAccountId(value: unknown): { ok: boolean; message?: string; id?: string } {
  const id = normalizeAccountId(value)
  if (!id) return { ok: false, message: '账号标识不能为空' }
  if (id.length < 2 || id.length > 64) return { ok: false, message: '账号标识长度需为 2-64 个字符' }
  if (!/^[\w\u4e00-\u9fa5.@-]+$/.test(id)) {
    return { ok: false, message: '账号标识只能包含字母、数字、汉字及 . _ @ - 字符' }
  }
  return { ok: true, id }
}

export function validateDisplayName(value: unknown): { ok: boolean; message?: string; name?: string } {
  const name = String(value ?? '').trim()
  if (!name) return { ok: false, message: '显示名称不能为空' }
  if (name.length > 128) return { ok: false, message: '显示名称不能超过 128 个字符' }
  return { ok: true, name }
}

export function validatePassword(value: unknown): { ok: boolean; message?: string; password?: string } {
  const password = String(value ?? '')
  if (!password) return { ok: false, message: '密码不能为空' }
  if (password.length > 128) return { ok: false, message: '密码不能超过 128 个字符' }
  if (password.length < 4) return { ok: false, message: '密码至少 4 个字符' }
  return { ok: true, password }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const digest = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${digest}`
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, salt, digest] = String(stored).split('$')
    if (scheme !== 'scrypt' || !salt || !digest) return false
    const expected = Buffer.from(digest, 'hex')
    const actual = scryptSync(password, salt, expected.length)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

export async function findAccount(accountId: string): Promise<Account | null> {
  const rows = await query('SELECT * FROM global_accounts WHERE account_id = ?', [accountId])
  return (rows[0] as Account) ?? null
}

/** 创建全局账号。仅在没有同名账号时生效。 */
export async function createAccount(accountId: string, displayName: string, password: string): Promise<Account> {
  await execute(
    'INSERT INTO global_accounts (account_id, display_name, password_hash, created_at) VALUES (?, ?, ?, NOW())',
    [accountId, displayName, hashPassword(password)]
  )
  const account = await findAccount(accountId)
  if (!account) throw new Error('创建账号失败')
  return account
}

/** 批量导入用：账号已存在则复用（不重置密码），可按需同步显示名称。 */
export async function ensureAccountForImport(
  accountId: string,
  displayName: string,
  options: { syncDisplayName?: boolean } = {}
): Promise<{ created: boolean; renamed: boolean; oldName?: string }> {
  const existing = await findAccount(accountId)
  if (!existing) {
    // 初始密码 = 账号标识
    await createAccount(accountId, displayName, accountId)
    return { created: true, renamed: false }
  }
  if (options.syncDisplayName && existing.display_name !== displayName) {
    await execute('UPDATE global_accounts SET display_name = ? WHERE account_id = ?', [displayName, accountId])
    return { created: false, renamed: true, oldName: existing.display_name }
  }
  return { created: false, renamed: false }
}

export function setSessionCookie(event: H3Event, token: string): void {
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS
  })
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

export async function createSession(event: H3Event, accountId: string, spaceId: string | null = null): Promise<string> {
  const previous = getCookie(event, SESSION_COOKIE)
  if (previous) {
    await execute('DELETE FROM account_sessions WHERE token = ?', [previous])
  }
  const token = randomBytes(32).toString('hex')
  await execute(
    'INSERT INTO account_sessions (token, account_id, space_id, space_admin_granted, created_at, expires_at) VALUES (?, ?, ?, 0, NOW(), DATE_ADD(NOW(), INTERVAL ? SECOND))',
    [token, accountId, spaceId, SESSION_TTL_SECONDS]
  )
  setSessionCookie(event, token)
  return token
}

export async function getSession(event: H3Event): Promise<Session | null> {
  const token = getCookie(event, SESSION_COOKIE)
  if (!token) return null
  const rows = await query(
    'SELECT s.token, s.account_id, s.space_id, s.space_admin_granted, s.expires_at FROM account_sessions s INNER JOIN global_accounts a ON a.account_id = s.account_id WHERE s.token = ? AND s.expires_at > NOW()',
    [token]
  )
  const row = rows[0] as any
  if (!row) return null
  return {
    token: String(row.token),
    accountId: String(row.account_id),
    spaceId: row.space_id ? String(row.space_id) : null,
    spaceAdminGranted: Number(row.space_admin_granted) === 1
  }
}

export async function destroySession(event: H3Event): Promise<void> {
  const token = getCookie(event, SESSION_COOKIE)
  if (token) await execute('DELETE FROM account_sessions WHERE token = ?', [token])
  clearSessionCookie(event)
}

export async function updateSessionSpace(token: string, spaceId: string | null, grantAdmin = false): Promise<void> {
  if (grantAdmin) {
    await execute(
      'UPDATE account_sessions SET space_id = ?, space_admin_granted = 1 WHERE token = ?',
      [spaceId, token]
    )
  } else {
    await execute(
      'UPDATE account_sessions SET space_id = ?, space_admin_granted = 0 WHERE token = ?',
      [spaceId, token]
    )
  }
}

export async function isSuperAdmin(accountId: string): Promise<boolean> {
  if (!accountId) return false
  if (process.env.SUPER_ADMIN_IDS?.split(',').some((id) => id.trim() === accountId)) return true
  const rows = await query('SELECT account_id FROM super_admins WHERE account_id = ?', [accountId])
  return rows.length > 0
}

export type Membership = {
  space_id: string
  account_id: string
  role: 'admin' | 'member'
  group_no: number | null
  status: 'active' | 'pending'
  joined_at: Date | string
  display_name?: string
}

export async function getMembership(spaceId: string, accountId: string): Promise<Membership | null> {
  const rows = await query('SELECT * FROM space_members WHERE space_id = ? AND account_id = ?', [spaceId, accountId])
  return (rows[0] as Membership) ?? null
}

export async function isSpaceAdmin(spaceId: string, accountId: string, session?: Session | null): Promise<boolean> {
  if (await isSuperAdmin(accountId)) return true
  if (session?.spaceAdminGranted && session.spaceId === spaceId) return true
  const membership = await getMembership(spaceId, accountId)
  return !!membership && membership.role === 'admin' && membership.status === 'active'
}

export async function getMySpaces(accountId: string): Promise<Array<{ id: string; name: string; role: string; groupNo: number | null }>> {
  const rows = await query(
    `SELECT s.id, s.name, m.role, m.group_no AS groupNo
       FROM space_members m
       INNER JOIN spaces s ON s.id = m.space_id
      WHERE m.account_id = ? AND m.status = 'active'
      ORDER BY m.joined_at ASC`,
    [accountId]
  )
  return rows.map((row: any) => ({
    id: String(row.id),
    name: String(row.name),
    role: String(row.role),
    groupNo: row.group_no === null || row.group_no === undefined ? null : Number(row.group_no)
  }))
}

export async function getAccountOverview(event: H3Event) {
  const session = await getSession(event)
  if (!session) return null
  const account = await findAccount(session.accountId)
  if (!account) return null
  const spaces = await getMySpaces(session.accountId)
  const superAdmin = await isSuperAdmin(session.accountId)
  const activeSpaceId = session.spaceId && spaces.some((s) => s.id === session.spaceId) ? session.spaceId : null
  return {
    accountId: account.account_id,
    displayName: account.display_name,
    spaces,
    currentSpaceId: activeSpaceId,
    superAdmin,
    spaceAdmin: activeSpaceId ? await isSpaceAdmin(activeSpaceId, account.account_id, session) : false
  }
}
