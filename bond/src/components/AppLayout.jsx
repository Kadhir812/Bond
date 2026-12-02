import { Link, NavLink, Outlet } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Cashflow', end: true },
  { to: '/waterfall', label: 'Waterfall' },
  { to: '/prepayment', label: 'Prepayment' },
  { to: '/deals', label: 'Deals' },
]

const AppLayout = () => {
  return (
    <div className="app-layout">
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Bond Trader home">
            <span className="brand-copy">
              <strong>Bond Trader</strong>
              <span>REMIC workspace</span>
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
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
