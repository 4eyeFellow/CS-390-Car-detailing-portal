import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime, formatPrice } from '../../lib/format'

// US 14: which clients are "loyal", based on their completed appointments.
// Data comes from the get_client_loyalty() database function (staff only).

// A client with this many completed visits counts as loyal
const LOYAL_VISITS = 3

function LoyalClients() {
  const [clients, setClients] = useState([])
  const [loyalOnly, setLoyalOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    supabase.rpc('get_client_loyalty').then(({ data, error: loadError }) => {
      if (ignore) return
      setLoading(false)
      if (loadError) {
        setError('Could not load clients: ' + loadError.message)
        return
      }
      setClients(data)
    })
    return () => { ignore = true }
  }, [])

  const shown = loyalOnly ? clients.filter((c) => c.completed_visits >= LOYAL_VISITS) : clients

  return (
    <section>
      <h2>Clients</h2>
      <p>Clients with {LOYAL_VISITS} or more completed visits are marked as loyal.</p>
      <label className="check">
        <input type="checkbox" checked={loyalOnly} onChange={(e) => setLoyalOnly(e.target.checked)} />
        Show loyal clients only
      </label>

      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p className="muted">Loading...</p>
      ) : shown.length === 0 ? (
        <p className="muted">No clients to show.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Completed visits</th>
                <th>Last visit</th>
                <th>Total spent</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.client_id}>
                  <td>
                    {c.full_name || '(no name)'}
                    {c.completed_visits >= LOYAL_VISITS && <> <span className="tag accent">★ Loyal</span></>}
                  </td>
                  <td>{c.email}</td>
                  <td>{c.phone || '-'}</td>
                  <td>{c.completed_visits}</td>
                  <td>{formatDateTime(c.last_visit)}</td>
                  <td>{formatPrice(c.total_spent_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default LoyalClients
