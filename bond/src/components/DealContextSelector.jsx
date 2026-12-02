const groupLabel = (group) => {
  const size = group.group_collat_size || group.group_deal_size
  return `Group ${group.group_number}${size ? ` · ${size}` : ''}`
}

const trancheLabel = (tranche) => {
  return [
    tranche.tranche_name,
    tranche.prin_type,
    tranche.coupon_pct == null ? null : `${tranche.coupon_pct}%`,
  ]
    .filter(Boolean)
    .join(' · ')
}

const DealContextSelector = ({ context }) => {
  const dealOptions = context.deals.map((deal) => {
    const id = deal.deal_id || deal.id
    const name = deal.series_name || deal.deal_name || id
    return {
      id,
      label: `${id}${name && name !== id ? ` — ${name}` : ''}${
        deal.group_count == null ? '' : ` · ${deal.group_count} groups`
      }`,
    }

  })

  return (
    <section className="control-card" aria-labelledby="deal-context-title">
      <div className="card-heading">
        <div>
          <p className="section-label">Deal context</p>
          <h2 id="deal-context-title">Choose a deal to auto-fill</h2>
        </div>
        <span className="badge">Live data</span>
      </div>

      <div className="form-grid form-grid-3">
        <label>
          <span>Deal</span>
          <select
            value={context.dealId}
            onChange={(event) => context.changeDeal(event.target.value)}
            disabled={context.loadingDeals || Boolean(context.dealsError)}
          >
            {context.loadingDeals ? (
              <option value="">Loading deals…</option>
            ) : dealOptions.length ? (
              dealOptions.map((deal) => (
                <option key={deal.id} value={deal.id}>
                  {deal.label}
                </option>
              ))
            ) : (
              <option value="">No deals available</option>
            )}
          </select>
        </label>

        <label>
          <span>Group</span>
          <select
            value={context.groupNumber}
            onChange={(event) => context.changeGroup(event.target.value)}
            disabled={context.loadingContext || !context.dealId}
          >
            {!context.groups.length ? (
              <option value="">
                {context.loadingContext ? 'Loading groups…' : 'No eligible groups'}
              </option>
            ) : (
              context.groups.map((group) => (
                <option key={group.group_number} value={group.group_number}>
                  {groupLabel(group)}
                </option>
              ))
            )}
          </select>
        </label>

        <label>
          <span>Class</span>
          <select
            value={context.trancheName}
            onChange={(event) => context.changeTranche(event.target.value)}
            disabled={context.loadingContext || !context.groupNumber}
          >
            {!context.tranches.length ? (
              <option value="">
                {context.loadingContext ? 'Loading classes…' : 'No eligible classes'}
              </option>
            ) : (
              context.tranches.map((tranche) => (
                <option key={tranche.tranche_name} value={tranche.tranche_name}>
                  {trancheLabel(tranche)}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {context.dealsError && (
        <p className="context-error" role="alert">
          Could not load deals: {context.dealsError}
        </p>
      )}
      {context.contextError && (
        <p className="context-error" role="alert">
          Could not load deal details: {context.contextError}
        </p>
      )}
      {context.contextNotice && (
        <p className="context-notice" role="status">
          {context.contextNotice}
        </p>
      )}
    </section>
  )
}

export default DealContextSelector
