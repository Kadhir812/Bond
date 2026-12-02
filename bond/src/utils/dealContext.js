const parseMoneyish = (value) => {
  if (value == null || value === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const parsed = Number(String(value).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(parsed) ? parsed : null
}

const parsePctish = (value) => {
  if (value == null || value === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const match = String(value).match(/-?\d+(?:\.\d+)?/)
  return match ? Number(match[0]) : null
}

const parseRateFormula = (formulaText) => {
  const text = String(formulaText || '')
  const margin =
    text.match(/(?:SOFR|LIBOR)[^\d+-]*([+-]\s*\d+(?:\.\d+)?)\s*%?/i) ||
    text.match(/([+-]\s*\d+(?:\.\d+)?)\s*(?:%|bps)?\s*(?:margin)?/i)
  let marginPct = margin ? Number(margin[1].replace(/\s/g, '')) : null
  if (marginPct != null && /bps/i.test(text) && Math.abs(marginPct) >= 1) {
    marginPct /= 100
  }
  return { marginPct }
}

const isNotionalClass = (tranche) => {
  const principalType = String(tranche?.prin_type || '').toUpperCase()
  const interestType = String(tranche?.int_type || '').toUpperCase()
  const name = String(tranche?.tranche_name || '').toUpperCase()
  return Boolean(tranche?.ntl) ||
    /NTL|IO/.test(principalType) ||
    interestType === 'IO' ||
    /IO$|NTL/.test(name)
}

const trancheBalance = (tranche) => {
  if (!tranche) return null
  const balance = Number(tranche.balance)
  if (Number.isFinite(balance) && balance > 0) return balance
  return parseMoneyish(tranche.orig_bal)
}

const normalizeTranche = (tranche) => {
  const balance = Number(tranche.balance)
  const coupon =
    tranche.coupon_pct != null
      ? Number(tranche.coupon_pct)
      : parsePctish(tranche.fixed_int_rate_pct) ??
        parsePctish(tranche.initial_rate_pct)
  return {
    ...tranche,
    balance:
      Number.isFinite(balance) && balance > 0
        ? balance
        : parseMoneyish(tranche.orig_bal),
    coupon_pct: coupon,
  }
}

const getEligibleTranches = (allTranches, groupNumber, rules) => {
  return allTranches.filter((tranche) => {
    if (String(tranche.group_number) !== String(groupNumber)) return false
    if (rules.classBalance) {
      const balance = trancheBalance(tranche)
      if (balance == null || balance <= 0) return false
    }
    return true
  })
}

const getEligibleGroups = ({
  groups,
  allTranches,
  rules,
  pools,
  selectedGroupNumber,
}) => {
  return groups.filter((group) => {
    const groupNumber = String(group.group_number)
    const groupTranches = allTranches.filter(
      (tranche) => String(tranche.group_number) === groupNumber,
    )

    if (
      rules.classBalance &&
      !groupTranches.some((tranche) => {
        const balance = trancheBalance(tranche)
        return balance != null && balance > 0
      })
    ) {
      return false
    }

    if (rules.collateral) {
      const hasCollateral =
        (parseMoneyish(group.group_collat_size) || 0) > 0 ||
        (parseMoneyish(group.group_deal_size) || 0) > 0 ||
        (String(selectedGroupNumber) === groupNumber &&
          pools.some((pool) => Number(pool.balance) > 0)) ||
        groupTranches.some(
          (tranche) =>
            (trancheBalance(tranche) || 0) > 0 &&
            !isNotionalClass(tranche),
        )
      if (!hasCollateral) return false
    }

    return true
  })
}

const getClassDefaults = (tranche) => {
  if (!tranche) return {}
  const balance = Number(tranche.balance)
  const coupon =
    tranche.coupon_pct != null
      ? Number(tranche.coupon_pct)
      : parsePctish(tranche.fixed_int_rate_pct)
  return {
    balance: Number.isFinite(balance) ? balance : null,
    coupon_pct: Number.isFinite(coupon) ? coupon : null,
    tranche_name: tranche.tranche_name,
    prin_type: tranche.prin_type,
    int_type: tranche.int_type,
  }
}

const getGroupCollateralBalance = ({ pools, group, tranches }) => {
  const poolBalance = pools.reduce((sum, pool) => {
    const balance = Number(pool.balance)
    return sum + (Number.isFinite(balance) ? balance : 0)
  }, 0)
  if (poolBalance > 0) return poolBalance
  const collateralSize = parseMoneyish(group?.group_collat_size)
  if (collateralSize > 0) return collateralSize
  return tranches.reduce((sum, tranche) => {
    if (isNotionalClass(tranche)) return sum
    const balance = Number(tranche.balance)
    return sum + (Number.isFinite(balance) ? balance : 0)
  }, 0)
}

const getScheduledAmortization = (balance, annualRatePct, remainingMonths) => {
  const startingBalance = Math.max(0, Number(balance) || 0)
  const months = Math.max(0, Math.trunc(Number(remainingMonths) || 0))
  if (startingBalance <= 0 || months <= 0) {
    return { interest: 0, scheduledPrincipal: 0, ending: 0 }
  }
  const monthlyRate = Number(annualRatePct) / 100 / 12
  const interest = startingBalance * (Number.isFinite(monthlyRate) ? monthlyRate : 0)
  const payment = monthlyRate
    ? (startingBalance * monthlyRate * (1 + monthlyRate) ** months) /
      ((1 + monthlyRate) ** months - 1)
    : startingBalance / months
  const scheduledPrincipal = Math.min(
    startingBalance,
    Math.max(0, payment - interest),
  )
  return {
    interest,
    scheduledPrincipal,
    ending: Math.max(0, startingBalance - scheduledPrincipal),
  }
}

const cprToSmm = (cpr) => {
  const raw = Number(cpr)
  if (!Number.isFinite(raw)) return 0
  const fraction = raw > 1 ? raw / 100 : raw
  return 1 - (1 - Math.max(0, Math.min(1, fraction))) ** (1 / 12)
}

export {
  cprToSmm,
  getClassDefaults,
  getEligibleGroups,
  getEligibleTranches,
  getGroupCollateralBalance,
  getScheduledAmortization,
  isNotionalClass,
  normalizeTranche,
  parseMoneyish,
  parsePctish,
  parseRateFormula,
  trancheBalance,
}
