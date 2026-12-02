import { Link, NavLink, Outlet } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Cashflow', icon: '◇', end: true },
  { to: '/waterfall', label: 'Waterfall', icon: '▣' },
  { to: '/prepayment', label: 'Prepayment', icon: '↗' },
  { to: '/deals', label: 'Deals', icon: '≡' },
]

const AppLayout = () => {
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Link className="brand" to="/" aria-label="Bond Trader home">
          <span className="brand-mark">BT</span>
          <span className="brand-copy">
            <strong>Bond Trader</strong>
            <span>Desk formulas</span>
          </span>
        </Link>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink
              className={({ isActive }) =>
                `nav-item${isActive ? ' active' : ''}`
              }

              end={item.end}
              key={item.to}
              to={item.to}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <p className="sidebar-footer">LIVE DEAL DATA</p>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
