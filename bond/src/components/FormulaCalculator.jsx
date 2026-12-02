import { useState } from 'react'
import { getApiErrorMessage, runFormula } from '../api.js'
import ResultPanel from './ResultPanel.jsx'

const initialValues = (formula, defaults) => {
  const values = Object.fromEntries(
    formula.fields.map((field) => [field.id, field.value ?? '']),
  )
  Object.entries(defaults).forEach(([key, value]) => {
    if (value !== undefined && value !== null && !Number.isNaN(value)) {
      values[key] = value
    }
  })
  return values
}

const CalculatorForm = ({ formula, defaults }) => {
  const [values, setValues] = useState(() => initialValues(formula, defaults))
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isCalculating, setIsCalculating] = useState(false)

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field.id]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const payload = Object.fromEntries(
      formula.fields.map((field) => {
        const value = values[field.id]
        if (field.type === 'checkbox') return [field.id, Boolean(value)]
        return [field.id, value === '' ? '' : Number(value)]
      }),
    )

    setIsCalculating(true)
    setError('')
    setResult(null)
    try {
      setResult(await runFormula(formula.path, payload))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setIsCalculating(false)
    }
  }

  return (
    <>
      <form className="formula-panel" onSubmit={submit}>
        <div className="form-grid form-grid-3">
          {formula.fields.map((field) => (
            <label
              className={field.type === 'checkbox' ? 'checkbox-label' : ''}
              key={field.id}
            >
              <span>{field.label}</span>
              {field.type === 'checkbox' ? (
                <input
                  type="checkbox"
                  checked={Boolean(values[field.id])}
                  onChange={(event) => updateField(field, event.target.checked)}
                />
              ) : (
                <input
                  type={field.type}
                  step={field.step || (field.type === 'number' ? 'any' : undefined)}
                  value={values[field.id]}
                  onChange={(event) => updateField(field, event.target.value)}
                />
              )}
            </label>
          ))}
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={isCalculating}>
            <span className="play-icon" aria-hidden="true">▶</span>
            {isCalculating ? 'Calculating…' : 'Calculate'}
          </button>
        </div>
      </form>
      <ResultPanel
        data={result}
        title={formula.label}
        error={error}
      />
    </>
  )
}

const FormulaCalculator = ({
  calculator,
  context,
  selectedFormulaId,
  onFormulaChange,
}) => {
  const formula =
    calculator.formulas.find((item) => item.id === selectedFormulaId) ||
    calculator.formulas[0]
  const defaults = formula.getDefaults?.(context) || {}
  const formKey = `${formula.id}:${JSON.stringify(defaults)}`

  return (
    <section className="control-card formula-card">
      <div className="card-heading">
        <div>
          <p className="section-label">Calculators</p>
          <h2>Select a formula and calculate</h2>
        </div>
        <span className="badge">{calculator.eyebrow}</span>
      </div>
      <div className="tabs" role="tablist" aria-label={`${calculator.eyebrow} formulas`}>
        {calculator.formulas.map((item) => (
          <button
            type="button"
            className={`tab${item.id === formula.id ? ' active' : ''}`}
            role="tab"
            aria-selected={item.id === formula.id}
            key={item.id}
            onClick={() => onFormulaChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={formula.label}>
        <CalculatorForm key={formKey} formula={formula} defaults={defaults} />
      </div>
    </section>
  )
}

export default FormulaCalculator
