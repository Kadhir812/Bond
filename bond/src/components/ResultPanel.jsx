const skippedKeys = new Set([
  'formula',
  'inputs',
  'deal',
  'formulas',
  'cpr_to_smm',
])

const labelFor = (key) => {
  const labels = {
    month: 'Month',
    principal_payment: 'Principal Payment',
    month_vector: 'Month Vector',
    time_years: 'Time (Years)',
    principal_x_time: 'Principal × Time',
    wal_contribution: 'WAL Contribution',
    payment_date: 'Payment Date',
    target_principal: 'Target Principal',
    beginning_balance: 'Beginning Balance',
    ending_balance: 'Ending Balance',
    prior_balance: 'Prior Balance',
    coupon_pct: 'Coupon',
    monthly_rate_pct: 'Monthly Rate',
    accrual_amount: 'Accrual Amount',
    accrual: 'Accrual',
    cpr: 'CPR',
    smm: 'SMM',
    scheduled_principal: 'Scheduled Principal',
    prepayment: 'Prepayment',
    total_principal: 'Total Principal',
    date: 'Date',
    collateral_balance: 'Collateral Balance',
    interest: 'Interest',
  }
  return (
    labels[key] ||
    String(key)
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  )
}

const formatValue = (value) => {
  if (value == null || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '—'
    if (Math.abs(value) >= 1000) {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }).format(value)
    }
    return value.toLocaleString('en-US', { maximumFractionDigits: 6 })
  }
  return String(value)
}

const formatCell = (key, value) => {
  if (typeof value === 'number' && key === 'cpr') return `${value.toFixed(2)}%`
  if (typeof value === 'number' && key === 'smm') return `${value.toFixed(5)}%`
  if (
    typeof value === 'number' &&
    (key === 'coupon_pct' || key === 'monthly_rate_pct')
  ) {
    return `${value.toFixed(2)}%`
  }
  return formatValue(value)
}

const downloadRows = (rows, columns, fileName) => {
  const escapeXml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  const header = columns
    .map(
      (column) =>
        `<Cell><Data ss:Type="String">${escapeXml(labelFor(column))}</Data></Cell>`,
    )
    .join('')
  const body = rows
    .map((row) => {
      const cells = columns
        .map((column) => {
          const value = row[column]
          const numeric = typeof value === 'number' && Number.isFinite(value)
          return `<Cell><Data ss:Type="${numeric ? 'Number' : 'String'}">${escapeXml(
            numeric ? value : formatCell(column, value),
          )}</Data></Cell>`
        })
        .join('')
      return `<Row>${cells}</Row>`
    })
    .join('')
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Projection"><Table><Row>${header}</Row>${body}</Table></Worksheet>
</Workbook>`
  const url = URL.createObjectURL(
    new Blob([xml], { type: 'application/vnd.ms-excel' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileName}.xls`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

const ResultTable = ({ title, rows, columns, downloadable }) => {
  const fileName = title.toLowerCase().replace(/[^a-z0-9]+/g, '_')
  return (
    <section className="result-table-section">
      <div className="result-table-heading">
        <h4>{labelFor(title)}</h4>
        {downloadable && (
          <button
            type="button"
            className="download-button"
            onClick={() => downloadRows(rows, columns, fileName)}
          >
            Download Excel
          </button>
        )}
      </div>
      <div className="result-table-scroll">
        <table className="result-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{labelFor(column)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 60).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {columns.map((column) => (
                  <td key={column}>{formatCell(column, row[column])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const ResultRows = ({ object, prefix = '' }) => {
  return Object.entries(object).map(([key, value]) => {
    if (skippedKeys.has(key) || value == null || value === '') return null
    const label = prefix ? `${prefix} · ${labelFor(key)}` : labelFor(key)
    if (typeof value === 'object') {
      if (Array.isArray(value)) {
        if (!value.length) return null
        if (typeof value[0] !== 'object' || value[0] == null) {
          return (
            <div className="result-row" key={key}>
              <span>{label}</span>
              <strong>{value.map(formatValue).join(', ')}</strong>
            </div>
          )
        }
        const columns = [...new Set(value.flatMap((row) => Object.keys(row || {})))]
        return (
          <ResultTable
            key={key}
            title={key}
            rows={value}
            columns={columns}
            downloadable={key === 'months'}
          />
        )
      }

      const nestedValues = Object.values(value)
      const isFlat = nestedValues.every(
        (nested) => nested == null || typeof nested !== 'object',
      )
      if (isFlat) {
        return <ResultRows key={key} object={value} prefix={label} />
      }
      return (
        <div className="result-nested" key={key}>
          <h4>{label}</h4>
          <ResultRows object={value} />
        </div>
      )
    }

    return (
      <div className="result-row" key={key}>
        <span>{label}</span>
        {typeof value === 'string' && value.length > 80 ? (
          <p>{value}</p>
        ) : (
          <strong>{formatValue(value)}</strong>
        )}
      </div>
    )
  })
}

const ResultPanel = ({ data, title, error }) => {
  const formulaTitle = data?.formula?.name || title
  const purpose = data?.formula?.purpose
  const isScalar =
    data == null ||
    typeof data === 'string' ||
    typeof data === 'number' ||
    typeof data === 'boolean'
  const scalar = formatValue(data)

  return (
    <section className="readable-box" aria-live="polite">
      {error ? (
        <div className="result-error" role="alert">
          <strong>We couldn’t complete the calculation</strong>
          <p>{error}</p>
        </div>
      ) : data == null ? (
        <p className="empty-note">
          Add your inputs, then select Calculate to see the results here.
        </p>
      ) : isScalar ? (
        <div className="result-callout">
          {formulaTitle && <h3>{formulaTitle}</h3>}
          <strong>{scalar}</strong>
        </div>
      ) : (
        <>
          {formulaTitle && <h3 className="result-title">{formulaTitle}</h3>}
          {purpose && <p className="result-purpose">{purpose}</p>}
          <div className="readable-results">
            <ResultRows object={data} />
          </div>
        </>
      )}
    </section>
  )
}

export default ResultPanel
