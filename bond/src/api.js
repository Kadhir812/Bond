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
  const detail = error?.response?.data?.detail || error?.response?.data?.message
  if (typeof detail === 'string') return detail
  if (detail != null) return JSON.stringify(detail)
  return error?.message || 'The API request failed.'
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
