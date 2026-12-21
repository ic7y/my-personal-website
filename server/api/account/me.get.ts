import { getAccountOverview } from '../../utils/accounts'
import { apiOk } from '../../utils/response'

export default defineEventHandler(async (event) => {
  const overview = await getAccountOverview(event)
  return apiOk(overview)
})
