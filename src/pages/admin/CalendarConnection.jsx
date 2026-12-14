import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime } from '../../lib/format'

// #13: the owner connects his Google Calendar once. After that, every booking,
// change and cancellation updates the calendar automatically (process-jobs function).

// Google sends the owner back with ?calendar=connected / denied / error
const RESULT_MESSAGES = {
  connected: 'Google Calendar connected. Upcoming appointments will appear within a minute.',
  denied: 'Google Calendar was not connected (access was not allowed).',
  error: 'Something went wrong connecting Google Calendar. Please try again.',
}

function readResultFromUrl() {
  const result = new URLSearchParams(window.location.search).get('calendar')
  return RESULT_MESSAGES[result] ?? ''
}

function CalendarConnection() {
  const [status, setStatus] = useState(null) // null while loading
  const [message, setMessage] = useState(readResultFromUrl)
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Remove ?calendar=... from the address bar so a refresh doesn't repeat the message
    if (new URLSearchParams(window.location.search).has('calendar')) {
      window.history.replaceState(null, '', window.location.pathname + '#admin_dashboard')
    }
  }, [])

  useEffect(() => {
    let ignore = false
    supabase.rpc('calendar_status').then(({ data, error }) => {
      if (ignore) return
      if (error) {
        setMessage('Could not load calendar status: ' + error.message)
        return
      }
      setStatus(data)
    })
    return () => { ignore = true }
  }, [reloadKey])

  async function connect() {
    setBusy(true)
    setMessage('')
    const { data, error } = await supabase.functions.invoke('google-oauth', {
      body: { return_to: window.location.origin },
    })
    if (error || !data?.url) {
      setBusy(false)
      setMessage('Could not start connecting: ' + (data?.error || error?.message || 'no response'))
      return
    }
    window.location.assign(data.url) // off to Google's sign-in page
  }

  async function disconnect() {
    if (!window.confirm('Disconnect Google Calendar? New bookings will stop appearing on it.')) return
    const { error } = await supabase.rpc('disconnect_google_calendar')
    setMessage(error ? 'Could not disconnect: ' + error.message : 'Google Calendar disconnected.')
    setReloadKey((k) => k + 1)
  }

  return (
    <section>
      <h2>Google Calendar</h2>
      {status === null ? (
        <p>Loading...</p>
      ) : status.connected ? (
        <>
          <p>
            Connected to <strong>{status.account_email || 'Google Calendar'}</strong>
            {' '}since {formatDateTime(status.connected_at)}.
          </p>
          <p><small>Each appointment shows up with its travel time and buffer as separate blocks.</small></p>
          <button onClick={disconnect}>Disconnect</button>
        </>
      ) : (
        <>
          <p>Not connected. Connect once and every booking is added to the calendar automatically.</p>
          <button onClick={connect} disabled={busy}>
            {busy ? 'Opening Google...' : 'Connect Google Calendar'}
          </button>
        </>
      )}
      {message && <p role="status" className="notice">{message}</p>}
    </section>
  )
}

export default CalendarConnection
