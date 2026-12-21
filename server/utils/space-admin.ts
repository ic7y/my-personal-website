import { setResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import type { Session } from './accounts'
import { getMembership, getSession, isSpaceAdmin } from './accounts'

/** 校验当前会话是否为该空间管理员；失败时直接设置响应状态码。 */
export async function requireSpaceAdmin(event: H3Event, spaceId: string): Promise<Session | null> {
  const session = await getSession(event)
  if (!session) {
    setResponseStatus(event, 401)
    return null
  }
  if (!(await isSpaceAdmin(spaceId, session.accountId, session))) {
    setResponseStatus(event, 403)
    return null
  }
  return session
}

/** 校验当前会话是否为该空间的有效成员；失败时直接设置响应状态码。 */
export async function requireMember(event: H3Event, spaceId: string): Promise<Session | null> {
  const session = await getSession(event)
  if (!session) {
    setResponseStatus(event, 401)
    return null
  }
  const membership = await getMembership(spaceId, session.accountId)
  if (!membership || membership.status !== 'active') {
    setResponseStatus(event, 403)
    return null
  }
  return session
}
