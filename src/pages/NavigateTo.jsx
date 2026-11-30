

// THIS IS A TEMPORARY PAGE FOR NAVIGATION PURPOSES ONLY.

import SiteLayout from '../components/SiteLayout'
import './NavigateTo.css'

const accountPages = [
  { key: 'sign_in', label: 'Sign In' },
  { key: 'my_profile', label: 'My Profile' },
  { key: 'admin_dashboard', label: 'Admin Dashboard' }
]

// In the order a client goes through them
const bookingPages = [
  { key: 'form_getclientdetails', label: 'Client Details' },
  { key: 'form_getcardetails', label: 'Car Details' },
  { key: 'form_selectpackage', label: 'Select Package' },
  { key: 'form_selectdate', label: 'Select Date' },
  { key: 'form_reviewsubmit', label: 'Review & Submit' },
  { key: 'form_confirmation', label: 'Confirmation' }
]

// SiteLayout adds the clean design and the top bar with the business name and sign in/out
function NavigateTo({ navigate }) {
  return (
    <SiteLayout navigate={navigate}>
      <div className="home">
        <header className="home-hero">
          {/* Photo: Luay Barani on Unsplash (free Unsplash license) */}
          <img className="home-photo" src="/hero-detailing.jpg" alt="" />
          <div className="home-hero-text">
            <h1>Professional detailing,<br />at your door.</h1>
            <p>Pick a package, choose a time, and we come to you.</p>
            <button className="primary" onClick={() => navigate('form_getclientdetails')}>
              Book a detail
            </button>
          </div>
        </header>

        <div className="home-columns">
          <section>
            <h2>Booking</h2>
            <ul className="home-list">
              {bookingPages.map((p) => (
                <li key={p.key}>
                  <button onClick={() => navigate(p.key)}>{p.label}<span aria-hidden="true">→</span></button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2>Account</h2>
            <ul className="home-list">
              {accountPages.map((p) => (
                <li key={p.key}>
                  <button onClick={() => navigate(p.key)}>{p.label}<span aria-hidden="true">→</span></button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <p className="home-note">Temporary page for navigation purposes only.</p>
      </div>
    </SiteLayout>
  )
}

export default NavigateTo
