import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/useAuth'
import { formatDateTime, formatPhone, formatPrice, vehicleLabel } from '../lib/format'
import SiteLayout from '../components/SiteLayout'
import StatusTag from '../components/StatusTag'

// US 13: a signed-in client's saved info, saved vehicles and appointment history.
// App.jsx only shows this page to signed-in users.
// The database (row level security) only returns this client's own rows.

const CANCEL_DAYS_NOTICE = 7

// Loads everything this page shows. The database only returns this client's rows.
async function fetchMyData(userId) {
  const [profileResult, vehicleResult, appointmentResult] = await Promise.all([
    supabase.from('profiles').select('full_name, phone').eq('id', userId).single(),
    supabase.from('vehicles')
      .select('id, make, model, year, color, condition, damage_notes, repainted')
      .eq('owner_id', userId),
    supabase.from('appointments')
      .select('id, status, starts_at, service_address, total_price_cents, packages(name), vehicles(make, model, year)')
      .eq('client_id', userId)
      .order('starts_at', { ascending: false }),
  ])

  if (profileResult.error || vehicleResult.error || appointmentResult.error) {
    return { error: true }
  }

  // Split into upcoming vs. history, and mark which ones can still be cancelled
  const now = Date.now()
  const cancelDeadline = now + CANCEL_DAYS_NOTICE * 24 * 60 * 60 * 1000
  const upcoming = []
  const history = []
  for (const a of appointmentResult.data) {
    const start = new Date(a.starts_at).getTime()
    const active = ['pending', 'confirmed'].includes(a.status)
    if (active && start >= now) {
      upcoming.push({ ...a, cancellable: start > cancelDeadline })
    } else {
      history.push(a)
    }
  }
  upcoming.reverse() // soonest first

  return { profile: profileResult.data, vehicles: vehicleResult.data, upcoming, history }
}

function MyProfile({ navigate }) {
  const { user, refreshProfile } = useAuth()

  // Saved info form, filled in from the profile when the page loads
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [infoError, setInfoError] = useState('')

  const [vehicles, setVehicles] = useState([])
  const [upcoming, setUpcoming] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // bump to reload the data

  useEffect(() => {
    let ignore = false
    fetchMyData(user.id).then((result) => {
      if (ignore) return
      setLoading(false)
      if (result.error) {
        setLoadError('Could not load your saved info. Please refresh the page.')
        return
      }
      setFullName(result.profile.full_name ?? '')
      setPhone(formatPhone(result.profile.phone ?? ''))
      setVehicles(result.vehicles)
      setUpcoming(result.upcoming)
      setHistory(result.history)
    })
    return () => { ignore = true }
  }, [user.id, reloadKey])

  async function saveInfo(event) {
    event.preventDefault()
    setInfoMessage('')
    if (!fullName.trim()) {
      setInfoError('Please enter your name.')
      return
    }
    if (phone && phone.length !== 12) {
      setInfoError('Please enter a 10 digit phone number, like 812-555-0101.')
      return
    }
    setInfoError('')
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone.trim() })
      .eq('id', user.id)

    if (error) {
      setInfoError('Could not save. Please try again.')
      return
    }
    setInfoMessage('Saved!')
    refreshProfile()
  }

  async function cancelAppointment(id) {
    if (!window.confirm('Cancel this appointment?')) return
    const { error } = await supabase.rpc('cancel_appointment', { p_appointment_id: id })
    if (error) {
      window.alert(error.message)
      return
    }
    setReloadKey((k) => k + 1)
  }

  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <div className="page-top">
          <div>
            <h1>My Profile</h1>
            <p className="muted">Signed in as {user.email}</p>
          </div>
          <button className="primary" onClick={() => navigate('form_getclientdetails')}>Book a Detail</button>
        </div>

        {loadError && <p role="alert">{loadError}</p>}

        <div className="profile">
          <div>
            <section className="panel">
              <h2>Upcoming Appointments</h2>
              {loading ? (
                <p className="muted">Loading...</p>
              ) : upcoming.length === 0 ? (
                <p className="muted">No upcoming appointments.</p>
              ) : (
                <ul className="rows">
                  {upcoming.map((a) => (
                    <li key={a.id}>
                      <div>
                        <h3>{formatDateTime(a.starts_at)}</h3>
                        <p>
                          {a.packages?.name ?? 'Detail'} for {vehicleLabel(a.vehicles)}, {formatPrice(a.total_price_cents)}
                          <br />
                          {a.service_address}
                        </p>
                        {!a.cancellable && (
                          <small>Can't be cancelled online within {CANCEL_DAYS_NOTICE} days. Please call to change it.</small>
                        )}
                      </div>
                      <div className="row-end">
                        <StatusTag status={a.status} />
                        {a.cancellable && (
                          <button className="small" onClick={() => cancelAppointment(a.id)}>Cancel</button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel">
              <h2>Appointment History</h2>
              {loading ? (
                <p className="muted">Loading...</p>
              ) : history.length === 0 ? (
                <p className="muted">No past appointments yet.</p>
              ) : (
                <ul className="rows">
                  {history.map((a) => (
                    <li key={a.id}>
                      <span>
                        {formatDateTime(a.starts_at)}
                        <br />
                        <small>{a.packages?.name ?? 'Detail'}, {formatPrice(a.total_price_cents)}</small>
                      </span>
                      <StatusTag status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div>
            <section className="panel">
              <h2>My Info</h2>
              <p className="muted">This is filled in for you automatically when you book.</p>
              <form onSubmit={saveInfo}>
                <div className="field">
                  <label htmlFor="profile-name">Full name</label>
                  <input id="profile-name" type="text" autoComplete="name"
                    value={fullName} onChange={(e) => { setFullName(e.target.value); setInfoMessage('') }} />
                </div>
                <div className="field">
                  <label htmlFor="profile-phone">Phone</label>
                  <input id="profile-phone" type="tel" autoComplete="tel" placeholder="812-555-0101"
                    value={phone} onChange={(e) => { setPhone(formatPhone(e.target.value)); setInfoMessage('') }} />
                </div>
                <button type="submit">Save</button>
                {infoError && <p role="alert">{infoError}</p>}
                {infoMessage && <p role="status" className="notice">{infoMessage}</p>}
              </form>
            </section>

            <section className="panel">
              <h2>My Vehicles</h2>
              {loading ? (
                <p className="muted">Loading...</p>
              ) : vehicles.length === 0 ? (
                <p className="muted">No saved vehicles yet. They're saved when you book.</p>
              ) : (
                <ul className="rows">
                  {vehicles.map((v) => (
                    <li key={v.id}>
                      <span>
                        {vehicleLabel(v)}
                        {v.color && <><br /><small>{v.color}</small></>}
                      </span>
                      {v.condition && <span className="tag">{v.condition} condition</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </SiteLayout>
  )
}

export default MyProfile
