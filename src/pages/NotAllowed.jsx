import SiteLayout from '../components/SiteLayout'

// Shown when a signed-in client tries to open a staff-only page (US 14).
function NotAllowed({ navigate }) {
  return (
    <SiteLayout navigate={navigate}>
      <div className="page narrow">
        <h1>Staff Only</h1>
        <p className="lead">This page is only for the business owner and employees.</p>
        <div className="actions">
          <button className="primary" onClick={() => navigate('my_profile')}>Go to My Profile</button>
          <button onClick={() => navigate('navigate_to')}>Back to Home</button>
        </div>
      </div>
    </SiteLayout>
  )
}

export default NotAllowed
