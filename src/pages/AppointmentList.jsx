import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { formatDateTime, formatPrice, vehicleLabel } from '../lib/format'
import SiteLayout from '../components/SiteLayout'
import StatusTag from '../components/StatusTag'

// Staff only (see App.jsx): every appointment, with a filter. Read only.

const FILTERS = [['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']]

// Which list an appointment belongs to
function groupOf(appointment, now) {
  if (appointment.status === 'cancelled') return 'cancelled'
  const active = ['pending', 'confirmed'].includes(appointment.status)
  return active && new Date(appointment.ends_at) >= now ? 'upcoming' : 'past'
}

function AppointmentList({ navigate }) {
  const [groups, setGroups] = useState(null) // null while loading
  const [filter, setFilter] = useState('upcoming')
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    supabase.from('appointments')
      .select('id, status, starts_at, ends_at, service_address, total_price_cents, packages(name), vehicles(make, model, year), profiles(full_name, phone)')
      .order('starts_at', { ascending: false })
      .then(({ data, error: loadError }) => {
        if (ignore) return
        if (loadError) {
          setError('Appointments could not be loaded. Please refresh the page.')
          return
        }
        const loaded = { upcoming: [], past: [], cancelled: [] }
        const now = new Date()
        for (const appointment of data) loaded[groupOf(appointment, now)].push(appointment)
        loaded.upcoming.reverse() // soonest first
        setGroups(loaded)
      })
    return () => { ignore = true }
  }, [])

  const shown = groups?.[filter] ?? []

  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <h1>Appointments</h1>

        {error && <p role="alert">{error}</p>}
        {!groups && !error && <p className="muted">Loading appointments...</p>}

        {groups && (
          <>
            <div className="filters" role="group" aria-label="Show">
              {FILTERS.map(([key, text]) => (
                <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                  {text} ({groups[key].length})
                </button>
              ))}
            </div>

            <section className="panel">
              {shown.length === 0 ? (
                <p className="muted">No {filter} appointments.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>When</th><th>Client</th><th>Service</th><th>Address</th><th>Price</th><th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((a) => (
                        <tr key={a.id}>
                          <td className="nowrap"><strong>{formatDateTime(a.starts_at)}</strong></td>
                          <td>{a.profiles?.full_name || '(no name)'}<br /><small>{a.profiles?.phone || 'No phone'}</small></td>
                          <td>{a.packages?.name ?? 'Detail'}<br /><small>{vehicleLabel(a.vehicles)}</small></td>
                          <td>{a.service_address}</td>
                          <td>{formatPrice(a.total_price_cents)}</td>
                          <td><StatusTag status={a.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </SiteLayout>
  )
}

export default AppointmentList
