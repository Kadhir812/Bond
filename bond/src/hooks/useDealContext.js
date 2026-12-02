import { useEffect, useState } from 'react'
import {
  getApiErrorMessage,
  getDealGroups,
  getDealTranches,
  getDeals,
  getGroupPools,
  getSchedulePreview,
} from '../api.js'
import {
  getEligibleGroups,
  getEligibleTranches,
  normalizeTranche,
  parsePctish,
} from '../utils/dealContext.js'

const emptyGroupData = { groupNumber: '', pools: [], schedule: [] }

const useDealContext = (rules = {}) => {
  const [deals, setDeals] = useState([])
  const [dealId, setDealId] = useState('')
  const [groups, setGroups] = useState([])
  const [allTranches, setAllTranches] = useState([])
  const [groupData, setGroupData] = useState(emptyGroupData)
  const [contextDealId, setContextDealId] = useState('')
  const [preferredGroup, setPreferredGroup] = useState('')
  const [preferredTranche, setPreferredTranche] = useState('')
  const [loadingDeals, setLoadingDeals] = useState(true)
  const [dealsError, setDealsError] = useState('')
  const [contextError, setContextError] = useState('')
  const [contextNotice, setContextNotice] = useState('')

  useEffect(() => {
    let active = true
    getDeals()
      .then((list) => {
        if (!active) return
        setDeals(list)
        const preferred = list.find((deal) => deal.deal_id === '5502OC')
        setDealId(preferred?.deal_id || list[0]?.deal_id || '')
      })
      .catch((error) => {
        if (active) setDealsError(getApiErrorMessage(error))
      })
      .finally(() => {
        if (active) setLoadingDeals(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!dealId) return undefined

    let active = true
    Promise.all([getDealGroups(dealId), getDealTranches(dealId)])
      .then(([dealGroups, tranches]) => {
        if (!active) return
        setGroups(dealGroups)
        setAllTranches(tranches.map(normalizeTranche))
        setContextDealId(dealId)
      })
      .catch((error) => {
        if (!active) return
        setGroups([])
        setAllTranches([])
        setContextDealId(dealId)
        setContextError(getApiErrorMessage(error))
      })

    return () => {
      active = false
    }
  }, [dealId])

  const activePools =
    String(groupData.groupNumber) === String(preferredGroup)
      ? groupData.pools
      : []
  const eligibleGroups =
    contextDealId === dealId
      ? getEligibleGroups({
          groups,
          allTranches,
          rules,
          pools: activePools,
          selectedGroupNumber: preferredGroup,
        })
      : []
  const groupNumber = String(
    eligibleGroups.some(
      (group) => String(group.group_number) === String(preferredGroup),
    )
      ? preferredGroup
      : eligibleGroups[0]?.group_number ?? '',
  )
  const eligibleTranches =
    contextDealId === dealId
      ? getEligibleTranches(allTranches, groupNumber, rules)
      : []
  const trancheName = String(
    eligibleTranches.some(
      (tranche) => String(tranche.tranche_name) === String(preferredTranche),
    )
      ? preferredTranche
      : eligibleTranches[0]?.tranche_name ?? '',
  )

  useEffect(() => {
    if (!dealId || !groupNumber || contextDealId !== dealId) return undefined

    let active = true
    const group = groups.find(
      (item) => String(item.group_number) === String(groupNumber),
    )
    const psa = parsePctish(group?.pricing_prepay_speed) || 100

    Promise.allSettled([
      getGroupPools(dealId, groupNumber),
      getSchedulePreview(dealId, groupNumber, psa),
    ]).then((results) => {
      if (!active) return
      const [poolResult, scheduleResult] = results
      setGroupData({
        groupNumber,
        pools: poolResult.status === 'fulfilled' ? poolResult.value : [],
        schedule: scheduleResult.status === 'fulfilled' ? scheduleResult.value : [],
      })
      const errors = results
        .filter((result) => result.status === 'rejected')
        .map((result) => getApiErrorMessage(result.reason))
      if (errors.length) {
        setContextNotice(
          `Some deal details couldn’t be loaded, so a few fields may use standard defaults. ${errors.join('; ')}`,
        )
      }
    })

    return () => {
      active = false
    }
  }, [contextDealId, dealId, groupNumber, groups])

  const selectedGroup =
    groups.find((group) => String(group.group_number) === groupNumber) || null
  const selectedTranche =
    eligibleTranches.find(
      (tranche) => String(tranche.tranche_name) === trancheName,
    ) || null
  const loadingContext =
    Boolean(dealId) && contextDealId !== dealId && !contextError

  const changeDeal = (nextDealId) => {
    setDealId(nextDealId)
    setGroups([])
    setAllTranches([])
    setGroupData(emptyGroupData)
    setContextDealId('')
    setPreferredGroup('')
    setPreferredTranche('')
    setContextError('')
    setContextNotice('')
  }

  const changeGroup = (nextGroupNumber) => {
    setPreferredGroup(nextGroupNumber)
    setPreferredTranche('')
    setGroupData(emptyGroupData)
    setContextNotice('')
  }

  const changeTranche = (nextTrancheName) => {
    setPreferredTranche(nextTrancheName)
  }

  return {
    deals,
    dealId,
    groups: eligibleGroups,
    tranches: eligibleTranches,
    selectedGroup,
    selectedTranche,
    groupNumber,
    trancheName,
    pools:
      String(groupData.groupNumber) === groupNumber ? groupData.pools : [],
    schedule:
      String(groupData.groupNumber) === groupNumber ? groupData.schedule : [],
    loadingDeals,
    loadingContext,
    dealsError,
    contextError,
    contextNotice,
    changeDeal,
    changeGroup,
    changeTranche,
  }
}

export { useDealContext }
