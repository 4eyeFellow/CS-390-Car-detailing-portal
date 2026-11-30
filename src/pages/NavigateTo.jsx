import SiteLayout from '../components/SiteLayout'
import { useAuth } from '../lib/useAuth'
import './NavigateTo.css'

function NavigateTo({ navigate }) {
  const { user, isStaff } = useAuth()

  return (
    <SiteLayout navigate={navigate}>
      <div className="home">
        <header className="home-hero">

          {/* Photo: Luay Barani on Unsplash (free Unsplash license) */}
          <img className="home-photo" src="/hero-detailing.jpg" alt="" />

          <div className="home-hero-text">
            <h1>Professional detailing,<br />at your door.</h1>

            <p>Pick a package, choose a time, and we come to you.</p>

            {!user ? (
              <button
                className="primary"
                onClick={() => navigate('sign_in')}
              >
                Sign In / Create Account
              </button>
            ) : isStaff ? (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className="primary"
                  onClick={() => navigate('admin_dashboard')}
                >
                  Admin Dashboard
                </button>

                <button
                  onClick={() => navigate('appointment_list')}
                >
                  View Appointments
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className="primary"
                  onClick={() => navigate('form_getclientdetails')}
                >
                  Book a Detail
                </button>

                <button
                  onClick={() => navigate('my_profile')}
                >
                  My Appointments
                </button>
              </div>
            )}

          </div>
        </header>
      </div>
    </SiteLayout>
  )
}

export default NavigateTo