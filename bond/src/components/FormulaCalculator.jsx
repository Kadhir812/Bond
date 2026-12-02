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
  const [fieldErrors, setFieldErrors] = useState({})
  const [validationMessage, setValidationMessage] = useState('')
  const [isCalculating, setIsCalculating] = useState(false)

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field.id]: value }))
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[field.id]
      return next
    })
    setValidationMessage('')
    setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    const nextFieldErrors = {}
    formula.fields.forEach((field) => {
      if (field.type === 'checkbox') return
      const value = values[field.id]
      if (value == null || String(value).trim() === '') {
        nextFieldErrors[field.id] = `Please enter ${field.label}.`
      } else if (
        field.type === 'number' &&
        !Number.isFinite(Number(value))
      ) {
        nextFieldErrors[field.id] = `Please enter a valid number for ${field.label}.`
      }
    })
    setFieldErrors(nextFieldErrors)
    if (Object.keys(nextFieldErrors).length) {
      setValidationMessage('Please correct the highlighted fields to continue.')
      setError('')
      setResult(null)
      return
    }

    setValidationMessage('')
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
    <div className="calculator-grid">
      <form className="formula-panel calculator-input-panel" noValidate onSubmit={submit}>
        <div className="workspace-panel-heading">
          <span className="workflow-step" aria-hidden="true">03</span>
          <div>
            <p className="section-label">Input values</p>
            <h3>{formula.label}</h3>
          </div>
        </div>
        <div className="form-grid form-grid-3 calculator-fields">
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
                  aria-describedby={
                    fieldErrors[field.id] ? `field-error-${field.id}` : undefined
                  }
                  aria-invalid={Boolean(fieldErrors[field.id])}
                  type={field.type}
                  step={field.step || (field.type === 'number' ? 'any' : undefined)}
                  value={values[field.id]}
                  onChange={(event) => updateField(field, event.target.value)}
                />
              )}
              {fieldErrors[field.id] && (
                <span
                  className="field-error"
                  id={`field-error-${field.id}`}
                  role="alert"
                >
                  {fieldErrors[field.id]}
                </span>
              )}
            </label>
          ))}
        </div>
        {validationMessage && (
          <p className="form-validation-message" role="alert">
            {validationMessage}
          </p>
        )}
        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={isCalculating}>
            <span className="play-icon" aria-hidden="true">▶</span>
            {isCalculating ? 'Calculating…' : 'Calculate'}
          </button>
        </div>
      </form>
      <section className="calculator-output-panel" aria-label="Calculation results">
        <div className="workspace-panel-heading">
          <span className="workflow-step output-step" aria-hidden="true">04</span>
          <div>
            <p className="section-label">Results</p>
            <h3>Calculation output</h3>
          </div>
          {isCalculating && (
            <span className="calculating-indicator" role="status">
              Calculating…
            </span>
          )}
        </div>
        <ResultPanel
          data={result}
          title={formula.label}
          error={error}
        />
      </section>
    </div>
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
    <section className="calculator-workspace">
      <div className="calculator-heading">
        <span className="workflow-step" aria-hidden="true">02</span>
        <div>
          <p className="section-label">{calculator.eyebrow} calculator</p>
          <h2>Choose a calculation</h2>
        </div>
        <p>
          Select one of the {calculator.formulas.length} calculations below.
          The selected calculation&apos;s inputs will appear underneath.
        </p>
      </div>
      <div
        className="tabs formula-tabs"
        role="tablist"
        aria-label={`${calculator.eyebrow} formulas`}
      >
        {calculator.formulas.map((item) => (
          <button
            type="button"
            className={`tab${item.id === formula.id ? ' active' : ''}`}
            role="tab"
            aria-selected={item.id === formula.id}
            key={item.id}
            onClick={() => onFormulaChange(item.id)}
          >
            <span className="formula-option-label">{item.label}</span>
            <span className="formula-option-hint">
              {item.id === formula.id ? 'Selected' : 'Click to select'}
            </span>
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
