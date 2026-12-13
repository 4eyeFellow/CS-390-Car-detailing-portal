import { useAuth } from '../lib/useAuth'

// Links in the top bar: [page, text]
const CLIENT_LINKS = [['form_getclientdetails', 'Book a detail'], ['my_profile', 'My profile']]
const STAFF_LINKS = [['admin_dashboard', 'Dashboard'], ['appointment_list', 'Appointments']]

// Top bar on every page (part of SiteLayout)
function SiteHeader({ navigate }) {
  const { user, profile, isStaff, signOut } = useAuth()
  const links = !user ? [] : isStaff ? STAFF_LINKS : CLIENT_LINKS
  const currentPage = window.location.hash.slice(1)

  return (
    <header className="site-header">
      <div className="wrap">
        <button className="site-brand" onClick={() => navigate('navigate_to')}>
          {/* Logo: a windshield wiper clearing the glass */}
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M4 22a15 15 0 0 1 24 0" fill="none" stroke="#dfeae6" strokeWidth="5" strokeLinecap="round" />
            <path d="M16 26 25 10.5" stroke="#f0592f" strokeWidth="3.4" strokeLinecap="round" />
          </svg>
          Evansville Mobile Car Detailing
        </button>

        <nav className="site-nav" aria-label="Main">
          {links.map(([page, text]) => (
            <button
              key={page}
              className="site-link"
              aria-current={currentPage === page ? 'page' : undefined}
              onClick={() => navigate(page)}
            >
              {text}
            </button>
          ))}
          {user ? (
            <>
              <span className="site-user">{profile?.full_name || user.email}</span>
              <button className="site-link" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <button className="site-link" onClick={() => navigate('sign_in')}>Sign in</button>
          )}
        </nav>
      </div>
    </header>
  )
}

export default SiteHeader
