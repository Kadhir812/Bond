import {
  cprToSmm,
  getClassDefaults,
  getGroupCollateralBalance,
  getScheduledAmortization,
  parseMoneyish,
  parsePctish,
  parseRateFormula,
} from './dealContext.js'

const classDefaults = (context) => getClassDefaults(context.selectedTranche)
const firstScheduleRow = (context) => context.schedule[0] || null

const collateralScheduledPrincipal = (context) => {
  const pool = context.pools[0]
  const row = firstScheduleRow(context)
  const balance = pool?.balance ?? row?.beginning_bal
  const wac = pool?.wac_pct ?? pool?.net_rate_pct
  if (
    balance == null ||
    !Number.isFinite(Number(balance)) ||
    wac == null ||
    !Number.isFinite(Number(wac))
  ) {
    return null
  }
  const term = pool.remaining_term ?? 360
  return getScheduledAmortization(balance, wac, term).scheduledPrincipal
}

const collateralPrepayment = (context) => {
  const pool = context.pools[0]
  const row = firstScheduleRow(context)
  const beginningBalance = pool?.balance ?? row?.beginning_bal
  const scheduledPrincipal = collateralScheduledPrincipal(context)
  if (beginningBalance == null || scheduledPrincipal == null) return null
  const smm =
    row?.smm != null && Number.isFinite(Number(row.smm))
      ? Number(row.smm)
      : cprToSmm(0.06)
  return Math.round(
    Math.max(0, Number(beginningBalance) - scheduledPrincipal) * smm * 100,
  ) / 100
}

const collateralAssetPrincipal = (context) => {
  const scheduled = collateralScheduledPrincipal(context)
  const prepayment = collateralPrepayment(context)
  if (scheduled == null && prepayment == null) return null
  return Math.round(((scheduled || 0) + (prepayment || 0)) * 100) / 100
}

const cashflow = {
  title: 'Cashflow formulas',
  eyebrow: 'CASHFLOW',
  path: '/cashflow',
  formulas: [
    {
      id: 'monthly-interest-universal',
      label: 'Monthly Interest',
      path: '/api/cashflow/formulas/monthly-interest-universal',
      fields: [
        { id: 'balance_prior', label: 'Balance Prior', type: 'number', value: 1000000 },
        { id: 'coupon_pct', label: 'Coupon %', type: 'number', value: 5.5 },
      ],
      getDefaults: (context) => {
        const defaults = classDefaults(context)
        if (!defaults.balance) return {}
        return { balance_prior: defaults.balance, coupon_pct: defaults.coupon_pct }
      },
    },
    {
      id: 'floating-rate-coupon-reset',
      label: 'Floater Reset',
      path: '/api/cashflow/formulas/floating-rate-coupon-reset',
      fields: [
        { id: 'sofr_pct', label: 'SOFR %', type: 'number', value: 4.5, step: '0.001' },
        { id: 'spread_pct', label: 'Spread %', type: 'number', value: 0.45, step: '0.001' },
        { id: 'floor_pct', label: 'Floor %', type: 'number', value: 0 },
        { id: 'cap_pct', label: 'Cap %', type: 'number', value: 10 },
      ],
      getDefaults: (context) => {
        const tranche = context.selectedTranche
        if (!tranche) return {}
        const rate = parseRateFormula(tranche.int_rate_formula)
        return {
          sofr_pct: 4.3,
          spread_pct: rate.marginPct ?? tranche.coupon_pct ?? 0.45,
          floor_pct: parsePctish(tranche.min_rate_pct) ?? 0,
          cap_pct: parsePctish(tranche.max_rate_pct) ?? 10,
        }
      },
    },
    {
      id: 'accrued-interest',
      label: 'Accrued Interest',
      path: '/api/cashflow/formulas/accrued-interest',
      fields: [
        { id: 'coupon', label: 'Coupon', type: 'number', value: 5.5, step: '0.001' },
        { id: 'days', label: 'Days (d)', type: 'number', value: 15 },
      ],
      getDefaults: (context) => {
        return { coupon: classDefaults(context).coupon_pct ?? 5.5, days: 15 }
      },
    },
  ],
}

const waterfall = {
  title: 'Waterfall formulas',
  eyebrow: 'WATERFALL',
  path: '/waterfall',
  formulas: [
    {
      id: 'pass-through-strip',
      label: 'Pass-Through Strip',
      path: '/api/waterfall/formulas/pass-through-strip',
      requires: { collateral: true, classBalance: true },
      fields: [
        { id: 'asset_principal', label: 'Asset principal', type: 'number', value: 1000000 },
        { id: 'share_pct', label: 'Share %', type: 'number', value: 40 },
      ],
      getDefaults: (context) => {
        const classBalance = classDefaults(context).balance
        const collateralBalance = getGroupCollateralBalance({
          pools: context.pools,
          group: context.selectedGroup,
          tranches: context.tranches,
        })
        let sharePct = 40
        if (classBalance && collateralBalance) {
          sharePct = Math.round((Number(classBalance) / collateralBalance) * 10000) / 100
        }
        return {
          asset_principal: collateralAssetPrincipal(context) ?? classBalance,
          share_pct: sharePct,
        }
      },
    },
    {
      id: 'sequential-block',
      label: 'Sequential Block',
      path: '/api/waterfall/formulas/sequential-block',
      requires: { collateral: true },
      fields: [
        { id: 'asset_principal', label: 'Asset principal', type: 'number', value: 1000000 },
        { id: 'block_share_pct', label: 'Block share %', type: 'number', value: 100 },
      ],
      getDefaults: (context) => {
        return {
          asset_principal: collateralAssetPrincipal(context) ?? 0,
          block_share_pct: 100,
        }
      },
    },
    {
      id: 'balance-factor',
      label: 'Balance Factor',
      path: '/api/waterfall/formulas/balance-factor',
      requires: { classBalance: true },
      fields: [
        { id: 'original_balance', label: 'Original balance', type: 'number', value: 1000000 },
        { id: 'factor', label: 'Factor', type: 'number', value: 0.95, step: '0.0001' },
      ],
      getDefaults: (context) => {
        const tranche = context.selectedTranche
        const classBalance = classDefaults(context).balance
        const originalBalance = Number(parseMoneyish(tranche?.orig_bal)) || classBalance || 1000000
        const currentBalance = Number(classBalance) || originalBalance
        const factor =
          originalBalance > 0
            ? Math.round((currentBalance / originalBalance) * 1e8) / 1e8
            : 1
        return {
          original_balance: originalBalance,
          factor: Number.isFinite(factor) ? factor : 1,
        }
      },
    },
  ],
}

const prepayment = {
  title: 'Prepayment formulas',
  eyebrow: 'PREPAYMENT',
  path: '/prepayment',
  formulas: [
    {
      id: 'cpr-to-smm',
      label: 'CPR → SMM',
      path: '/api/prepayment/formulas/cpr-to-smm',
      fields: [
        { id: 'cpr', label: 'CPR (fraction)', type: 'number', value: 0.06, step: '0.001' },
        { id: 'as_percent', label: 'CPR is percent points?', type: 'checkbox', value: false },
      ],
      getDefaults: () => {
        return { cpr: 0.06, as_percent: false }
      },
    },
    {
      id: 'scheduled-principal-collateral',
      label: 'Scheduled Principal',
      path: '/api/prepayment/formulas/scheduled-principal-collateral',
      requires: { collateral: true },
      fields: [
        { id: 'balance', label: 'Balance (t−1)', type: 'number', value: 1000000 },
        { id: 'wac_pct', label: 'WAC %', type: 'number', value: 6 },
        { id: 'remaining_term_months', label: 'Remaining term n', type: 'number', value: 360 },
      ],
      getDefaults: (context) => {
        const pool = context.pools[0]
        if (!pool) return { remaining_term_months: 360 }
        return {
          balance: pool.balance,
          wac_pct: pool.wac_pct ?? pool.net_rate_pct ?? 6,
          remaining_term_months: pool.remaining_term ?? 360,
        }
      },
    },
    {
      id: 'asset-principal-with-smm',
      label: 'Asset Principal',
      path: '/api/prepayment/formulas/asset-principal-with-smm',
      requires: { collateral: true },
      fields: [
        { id: 'beginning_balance', label: 'Beginning Balance', type: 'number', value: 1000000 },
        { id: 'scheduled_principal', label: 'Scheduled Principal', type: 'number', value: 1000 },
        { id: 'smm', label: 'SMM (fraction)', type: 'number', value: 0.005, step: '0.0001' },
      ],
      getDefaults: (context) => {
        const pool = context.pools[0]
        const row = firstScheduleRow(context)
        return {
          beginning_balance: pool?.balance ?? row?.beginning_bal,
          scheduled_principal: collateralScheduledPrincipal(context) ?? 1000,
          smm: row?.smm ?? 0.005143,
        }
      },
    },
  ],
}

const calculators = { cashflow, waterfall, prepayment }

const getCalculator = (section) => {
  return calculators[section] || cashflow
}

export { calculators, getCalculator }
