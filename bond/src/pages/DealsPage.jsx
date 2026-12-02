import { useEffect, useState } from 'react'
import { getApiErrorMessage, getDeals } from '../api.js'

const DealsPage = () => {
  const [deals, setDeals] = useState([])
  const [search, setSearch] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    getDeals()
      .then((list) => {
        if (active) setDeals(list)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [retryCount])

  const query = search.trim().toLowerCase()
  const filteredDeals = query
    ? deals.filter((deal) =>
        [deal.deal_id, deal.deal_name, deal.issuer_name]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query)),
      )
    : deals

  const retry = () => {
    setError('')
    setIsLoading(true)
    setRetryCount((count) => count + 1)
  }

  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">MORTGAGE-BACKED SECURITIES</p>
          <h1>Deal directory</h1>
        </div>
        <div className="deal-count">
          <strong>{isLoading ? '—' : filteredDeals.length}</strong>
          <span>{search ? 'matching deals' : 'deals available'}</span>
        </div>
      </header>

      <div className="content directory-content">
        <p className="directory-intro">
          Browse and search live deal records from the REMIC backend.
        </p>
        <div className="directory-toolbar">
          <label className="search-field">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.7" cy="8.7" r="5.7" />
              <path d="m13 13 4 4" />
            </svg>
            <span className="visually-hidden">Search deals</span>
            <input
              type="search"
              placeholder="Search by deal, issuer, or ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span className="result-label">{filteredDeals.length} results</span>
        </div>

        {error ? (
          <section className="message-panel error-panel" role="alert">
            <div>
              <h2>We couldn’t load the deals</h2>
              <p>{error}</p>
              <button type="button" className="retry-button" onClick={retry}>
                Try loading again
              </button>
            </div>
          </section>
        ) : isLoading ? (
          <section className="message-panel" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading deals…</p>
          </section>
        ) : filteredDeals.length === 0 ? (
          <section className="message-panel empty-panel">
            <h2>{deals.length ? 'No matching deals' : 'No deals available'}</h2>
            <p>
              {deals.length
                ? 'Try another search term.'
                : 'The deals API returned no records.'}
            </p>
          </section>
        ) : (
          <div className="directory-table-wrap">
            <table className="directory-table">
              <thead>
                <tr>
                  <th scope="col">Deal</th>
                  <th scope="col">Issuer</th>
                  <th scope="col">Deal size</th>
                  <th scope="col">Settlement date</th>
                  <th scope="col">Groups</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeals.map((deal) => (
                  <tr key={deal.deal_id}>
                    <td>
                      <strong>{deal.deal_name || 'Unnamed deal'}</strong>
                      <span className="deal-id">{deal.deal_id}</span>
                    </td>
                    <td>{deal.issuer_name || '—'}</td>
                    <td>{deal.deal_size || '—'}</td>
                    <td>{deal.settle_date || '—'}</td>
                    <td>{deal.group_count ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && !error && (
          <p className="updated-note">
            Showing {filteredDeals.length} of {deals.length} deals
          </p>
        )}
      </div>
    </>
  )
}

export default DealsPage
