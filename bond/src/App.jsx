import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import CalculatorPage from './pages/CalculatorPage.jsx'
import DealsPage from './pages/DealsPage.jsx'

const App = () => {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<CalculatorPage section="cashflow" />} />
        <Route path="cashflow" element={<CalculatorPage section="cashflow" />} />
        <Route path="waterfall" element={<CalculatorPage section="waterfall" />} />
        <Route path="prepayment" element={<CalculatorPage section="prepayment" />} />
        <Route path="deals" element={<DealsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default App
