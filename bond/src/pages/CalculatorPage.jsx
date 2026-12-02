import { useState } from 'react'
import DealContextSelector from '../components/DealContextSelector.jsx'
import FormulaCalculator from '../components/FormulaCalculator.jsx'
import { getCalculator } from '../calculators.js'
import { useDealContext } from '../hooks/useDealContext.js'

const noRules = Object.freeze({})

const CalculatorPage = ({ section }) => {
  const calculator = getCalculator(section)
  const [formulaId, setFormulaId] = useState(calculator.formulas[0].id)
  const formula =
    calculator.formulas.find((item) => item.id === formulaId) ||
    calculator.formulas[0]
  const context = useDealContext(formula.requires || noRules)

  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">{calculator.eyebrow}</p>
          <h1>{calculator.title}</h1>
        </div>
        <span className="connection-pill">
          <span className={`connection-dot${context.dealsError ? ' offline' : ''}`} />
          {context.dealsError ? 'API unavailable' : 'Backend connected'}
        </span>
      </header>

      <div className="content">
        <section className="workspace">
          <DealContextSelector context={context} />
          <FormulaCalculator
            calculator={calculator}
            context={context}
            selectedFormulaId={formula.id}
            onFormulaChange={setFormulaId}
          />
        </section>
      </div>
    </>
  )
}

export default CalculatorPage
