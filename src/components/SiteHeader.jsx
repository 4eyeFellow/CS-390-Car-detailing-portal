import { useAuth } from '../lib/useAuth'

// Top bar on the pages that use SiteLayout
function SiteHeader({ navigate }) {
  const { user, profile, signOut } = useAuth()

  return (
    <header className="site-header">
      <button className="site-brand" onClick={() => navigate('navigate_to')}>
        Evansville Mobile Car Detailing
      </button>
      {user
        ? <span className="site-user">
            {profile?.full_name || user.email}
            <button className="site-link" onClick={signOut}>Sign out</button>
          </span>
        : <button className="site-link" onClick={() => navigate('sign_in')}>Sign in</button>}
    </header>
  )
}

export default SiteHeader
