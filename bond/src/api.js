import axios from 'axios'

const apiClient = axios.create({
  baseURL: '/REMIC/api',
  headers: {
    Accept: 'application/json',
  },
  timeout: 20000,
})

const apiPath = (path) => `/api${path}`
const encoded = (value) => encodeURIComponent(value)

const requireArray = (data, resource) => {
  if (!Array.isArray(data)) {
    throw new Error(`The ${resource} API returned an unexpected response.`)
  }
  return data
}

const getDeals = async () => {
  const { data } = await apiClient.get(apiPath('/deals'))
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.deals)) return data.deals
  throw new Error('The deals API returned an unexpected response.')
}

const getDealGroups = async (dealId) => {
  const { data } = await apiClient.get(
    apiPath(`/deal/${encoded(dealId)}/groups`),
  )
  return requireArray(data, 'groups')
}

const getDealTranches = async (dealId) => {
  const { data } = await apiClient.get(
    apiPath(`/db/deals/${encoded(dealId)}/tranches`),
  )
  return requireArray(data, 'classes')
}

const getGroupPools = async (dealId, groupNumber) => {
  const { data } = await apiClient.get(
    apiPath(
      `/deal/${encoded(dealId)}/group/${encoded(groupNumber)}/pools`,
    ),
  )
  return requireArray(data, 'collateral pools')
}

const getSchedulePreview = async (dealId, group, psa = 100) => {
  const payload = {
    deal: dealId,
    group: group || null,
    psa,
    mode: 'pricing',
    months: 1,
  }

  try {
    const { data } = await apiClient.post(apiPath('/cashflow/run'), payload)
    return Array.isArray(data?.schedule) ? data.schedule : []
  } catch (cashflowError) {
    try {
      const { data } = await apiClient.post(apiPath('/schedule'), payload)
      return Array.isArray(data?.schedule) ? data.schedule : []
    } catch {
      throw cashflowError
    }
  }
}

const runFormula = async (path, payload) => {
  const { data } = await apiClient.post(path, payload)
  return data
}

const getApiErrorMessage = (error) => {
  const detail =
    error?.response?.data?.detail ?? error?.response?.data?.message
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => item?.msg || item?.message || item)
      .filter((message) => typeof message === 'string' && message.trim())
    if (messages.length) return messages.join(' ')
  }
  if (typeof detail?.message === 'string') return detail.message

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return 'The request took too long. Please try again.'
  }

  const status = error?.response?.status
  if (status === 400 || status === 422) {
    return 'Some values were not accepted. Please review your entries and try again.'
  }
  if (status === 401 || status === 403) {
    return 'You do not have permission to complete this request.'
  }
  if (status === 404) {
    return 'The requested deal or calculation could not be found. Please try another one.'
  }
  if (status === 429) {
    return 'There are too many requests right now. Please wait a moment and try again.'
  }
  if (status >= 500) {
    return 'The server could not complete this request. Please try again shortly.'
  }
  if (typeof error?.message === 'string' && error.message.includes('unexpected response')) {
    return 'The server returned data in an unexpected format. Please try again later.'
  }
  if (!error?.response) {
    return 'We could not reach the server. Check your connection and try again.'
  }
  return 'Something went wrong. Please try again.'
}

export {
  getApiErrorMessage,
  getDealGroups,
  getDealTranches,
  getDeals,
  getGroupPools,
  getSchedulePreview,
  runFormula,
}
