import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

// Owner-editable business info. Used by the booking summary, emails and calendar:
// phone (shown in emails), cancellation terms, the buffer between jobs,
// and how far ahead clients can book.

function BusinessSettings() {
  const [form, setForm] = useState(null) // null while loading
  const [message, setMessage] = useState('')

  useEffect(() => {
    let ignore = false
    supabase.from('business_settings')
      .select('business_name, owner_phone, owner_email, cancellation_terms, buffer_minutes, booking_window_days')
      .eq('id', 1)
      .single()
      .then(({ data, error }) => {
        if (ignore) return
        if (error) {
          setMessage('Could not load settings: ' + error.message)
          return
        }
        setForm({
          ...data,
          owner_phone: data.owner_phone ?? '',
          owner_email: data.owner_email ?? '',
          booking_window_days: data.booking_window_days ?? 60,
        })
      })
    return () => { ignore = true }
  }, [])

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setMessage('')
  }

  async function save(event) {
    event.preventDefault()
    if (!form.business_name.trim()) {
      setMessage('Please enter the business name.')
      return
    }
    const buffer = form.buffer_minutes === '' ? NaN : Number(form.buffer_minutes)
    if (!Number.isInteger(buffer) || buffer < 0 || buffer > 480) {
      setMessage('Buffer must be a whole number of minutes between 0 and 480.')
      return
    }
    const windowDays = Number(form.booking_window_days)
    if (!Number.isInteger(windowDays) || windowDays < 7 || windowDays > 180) {
      setMessage('Booking window must be a whole number of days between 7 and 180.')
      return
    }
    if (!form.cancellation_terms.trim()) {
      setMessage('Please enter your cancellation terms.')
      return
    }

    const { error } = await supabase.from('business_settings').update({
      business_name: form.business_name.trim(),
      owner_phone: form.owner_phone.trim() || null,
      owner_email: form.owner_email.trim() || null,
      cancellation_terms: form.cancellation_terms.trim(),
      buffer_minutes: buffer,
      booking_window_days: windowDays,
      updated_at: new Date().toISOString(),
    }).eq('id', 1)

    setMessage(error ? 'Could not save: ' + error.message : 'Settings saved.')
  }

  if (!form) return <section><h2>Business Settings</h2><p>{message || 'Loading...'}</p></section>

  return (
    <section>
      <h2>Business Settings</h2>
      <form onSubmit={save}>
        <div className="field">
          <label htmlFor="biz-name">Business name</label>
          <input id="biz-name" type="text"
            value={form.business_name} onChange={(e) => change('business_name', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="biz-phone">Phone shown to clients</label>
          <input id="biz-phone" type="tel"
            value={form.owner_phone} onChange={(e) => change('owner_phone', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="biz-email">Email for alerts (failed backups, emails, calendar)</label>
          <input id="biz-email" type="email"
            value={form.owner_email} onChange={(e) => change('owner_email', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="biz-buffer">Buffer between jobs (minutes)</label>
          <input id="biz-buffer" type="number" min="0" max="480" step="15"
            value={form.buffer_minutes} onChange={(e) => change('buffer_minutes', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="biz-window">How far ahead clients can book (days)</label>
          <input id="biz-window" type="number" min="7" max="180" step="1"
            value={form.booking_window_days} onChange={(e) => change('booking_window_days', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="biz-terms">Cancellation terms (shown on the booking summary and in emails)</label>
          <textarea id="biz-terms" rows="4"
            value={form.cancellation_terms} onChange={(e) => change('cancellation_terms', e.target.value)} />
        </div>
        <button type="submit" className="primary">Save Settings</button>
        {message && <p role="status" className="notice">{message}</p>}
      </form>
    </section>
  )
}

export default BusinessSettings
