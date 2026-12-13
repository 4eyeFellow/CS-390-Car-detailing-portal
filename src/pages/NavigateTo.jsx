import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/useAuth'
import { formatPrice } from '../lib/format'
import { formatDuration } from '../lib/jobTime'
import SiteLayout from '../components/SiteLayout'
import './NavigateTo.css'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const STEPS = [
  ['Tell us about your car', 'What you drive, how it looks today, and anything we should know.'],
  ['Pick a package and a time', 'You only see times when we can really be there.'],
  ['We come to you', 'Home or work. Leave the car where it is and we do the rest.']
]

// "17:30:00" -> "5:30 PM"
function formatHour(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
}

function NavigateTo({ navigate }) {
  const { user, isStaff } = useAuth()

  // Menu, hours and contact info the owner set in the dashboard. Visitors can read these too.
  const [packages, setPackages] = useState([])
  const [addOns, setAddOns] = useState([])
  const [hours, setHours] = useState([])
  const [settings, setSettings] = useState(null)

  useEffect(() => {
    let ignore = false
    Promise.all([
      supabase.from('packages').select('id, name, price_cents, duration_minutes').eq('is_active', true).order('price_cents'),
      supabase.from('add_ons').select('id, name, price_cents').eq('is_active', true).order('price_cents'),
      supabase.from('availability_rules').select('weekday, start_time, end_time').order('start_time'),
      supabase.from('business_settings').select('owner_phone, cancellation_terms').eq('id', 1).single()
    ]).then(([packageResult, addOnResult, hoursResult, settingsResult]) => {
      if (ignore) return
      // Parts that can't be loaded are simply left out of the page
      setPackages(packageResult.data ?? [])
      setAddOns(addOnResult.data ?? [])
      setHours(hoursResult.data ?? [])
      setSettings(settingsResult.data ?? null)
    })
    return () => { ignore = true }
  }, [])

  return (
    <SiteLayout navigate={navigate}>
      <div className="home">

        {/* Photo: Luay Barani on Unsplash (free Unsplash license).
            The same photo twice: a dull one, and the real one that gets "wiped" over it. */}
        <section className="hero">
          <img className="hero-photo hero-dull" src="/hero-detailing.jpg" alt="" />
          <img className="hero-photo hero-clean" src="/hero-detailing.jpg" alt="" />
          <div className="wrap hero-text">
            <h1>Professional detailing,<br />at your door.</h1>
            <p>Pick a package, choose a time, and we come to you.</p>

            <div className="actions">
              {!user ? (
                <button className="primary" onClick={() => navigate('sign_in')}>Sign In / Create Account</button>
              ) : isStaff ? (
                <>
                  <button className="primary" onClick={() => navigate('admin_dashboard')}>Admin Dashboard</button>
                  <button className="on-photo" onClick={() => navigate('appointment_list')}>View Appointments</button>
                </>
              ) : (
                <>
                  <button className="primary" onClick={() => navigate('form_getclientdetails')}>Book a Detail</button>
                  <button className="on-photo" onClick={() => navigate('my_profile')}>My Appointments</button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Price board */}
        {packages.length > 0 && (
          <section className="wrap board">
            <div>
              <h2>Packages</h2>
              <ul className="board-packages">
                {packages.map((item) => (
                  <li key={item.id}>
                    <span className="board-name">{item.name}</span>
                    <span className="board-time">about {formatDuration(item.duration_minutes)}</span>
                    <span className="board-price">{formatPrice(item.price_cents).replace('.00', '')}</span>
                  </li>
                ))}
              </ul>
            </div>
            {addOns.length > 0 && (
              <div className="board-extras">
                <h3>Add to any package</h3>
                <ul>
                  {addOns.map((item) => (
                    <li key={item.id}>
                      <span>{item.name}</span>
                      <span>+{formatPrice(item.price_cents).replace('.00', '')}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section className="how">
          <div className="wrap">
            <h2>How it works</h2>
            <ol>
              {STEPS.map(([title, text]) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {(hours.length > 0 || settings) && (
          <section className="wrap visit">
            {hours.length > 0 && (
              <div>
                <h2>When we work</h2>
                <dl className="visit-hours">
                  {DAYS.map((day, weekday) => {
                    const shifts = hours.filter((rule) => rule.weekday === weekday)
                    return (
                      <div key={day}>
                        <dt>{day}</dt>
                        <dd>
                          {shifts.length === 0
                            ? <span className="muted">Closed</span>
                            : shifts.map((s) => `${formatHour(s.start_time)} to ${formatHour(s.end_time)}`).join(', ')}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            )}
            {settings && (
              <div>
                <h2>Need to change something?</h2>
                <p>{settings.cancellation_terms}</p>
                {settings.owner_phone && (
                  <p>
                    Call us at{' '}
                    <a className="visit-phone" href={`tel:${settings.owner_phone.replace(/[^\d+]/g, '')}`}>
                      {settings.owner_phone}
                    </a>
                  </p>
                )}
              </div>
            )}
          </section>
        )}

      </div>
    </SiteLayout>
  )
}

export default NavigateTo
