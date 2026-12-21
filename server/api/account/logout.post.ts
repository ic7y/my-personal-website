import { destroySession } from '../../utils/accounts'
import { apiOk } from '../../utils/response'

export default defineEventHandler(async (event) => {
  await destroySession(event)
  return apiOk({ loggedOut: true }, '已退出登录')
})
