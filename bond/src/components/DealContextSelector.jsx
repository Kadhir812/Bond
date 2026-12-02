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
  const selectedDeal = context.deals.find(
    (deal) => String(deal.deal_id || deal.id) === String(context.dealId),
  )
  const dealSummary = selectedDeal
    ? [
        selectedDeal.issuer_name,
        selectedDeal.group_count == null
          ? null
          : `${selectedDeal.group_count} groups`,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  return (
    <section className="deal-selection" aria-labelledby="deal-context-title">
      <div className="deal-selection-heading">
        <span className="workflow-step" aria-hidden="true">01</span>
        <div>
          <p className="section-label">Deal context</p>
          <h2 id="deal-context-title">Select a deal and structure</h2>
        </div>
      </div>

      <div className="form-grid form-grid-3 deal-context-fields">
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
                {context.loadingContext ? 'Loading groups…' : 'No compatible groups'}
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
                {context.loadingContext ? 'Loading classes…' : 'No compatible classes'}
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

      {selectedDeal && (
        <p className="deal-summary">
          <strong>
            {selectedDeal.series_name ||
              selectedDeal.deal_name ||
              selectedDeal.deal_id}
          </strong>
          {dealSummary && <span>{dealSummary}</span>}
        </p>
      )}

      {context.dealsError && (
        <p className="context-error" role="alert">
          We couldn’t load deals. {context.dealsError}
        </p>
      )}
      {context.contextError && (
        <p className="context-error" role="alert">
          We couldn’t load this deal’s details. {context.contextError}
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
