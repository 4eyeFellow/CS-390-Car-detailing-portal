import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

// Owner-editable business info. Used by the booking summary, emails and calendar:
// phone (shown in emails), cancellation terms, and the buffer between jobs.

function BusinessSettings() {
  const [form, setForm] = useState(null) // null while loading
  const [message, setMessage] = useState('')

  useEffect(() => {
    let ignore = false
    supabase.from('business_settings')
      .select('business_name, owner_phone, owner_email, cancellation_terms, buffer_minutes')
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
    const buffer = Number(form.buffer_minutes)
    if (!Number.isInteger(buffer) || buffer < 0 || buffer > 480) {
      setMessage('Buffer must be a whole number of minutes between 0 and 480.')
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
      updated_at: new Date().toISOString(),
    }).eq('id', 1)

    setMessage(error ? 'Could not save: ' + error.message : 'Settings saved.')
  }

  if (!form) return <section><h2>Business Settings</h2><p>{message || 'Loading...'}</p></section>

  const field = { width: '100%', maxWidth: '420px' }

  return (
    <section>
      <h2>Business Settings</h2>
      <form onSubmit={save}>
        <label htmlFor="biz-name">Business name</label><br />
        <input id="biz-name" type="text" style={field}
          value={form.business_name} onChange={(e) => change('business_name', e.target.value)} />
        <br /><br />

        <label htmlFor="biz-phone">Phone shown to clients</label><br />
        <input id="biz-phone" type="tel" style={field}
          value={form.owner_phone} onChange={(e) => change('owner_phone', e.target.value)} />
        <br /><br />

        <label htmlFor="biz-email">Email for alerts (failed backups, emails, calendar)</label><br />
        <input id="biz-email" type="email" style={field}
          value={form.owner_email} onChange={(e) => change('owner_email', e.target.value)} />
        <br /><br />

        <label htmlFor="biz-buffer">Buffer between jobs (minutes)</label><br />
        <input id="biz-buffer" type="number" min="0" max="480" step="15"
          value={form.buffer_minutes} onChange={(e) => change('buffer_minutes', e.target.value)} />
        <br /><br />

        <label htmlFor="biz-terms">Cancellation terms (shown on the booking summary and in emails)</label><br />
        <textarea id="biz-terms" rows="4" style={field}
          value={form.cancellation_terms} onChange={(e) => change('cancellation_terms', e.target.value)} />
        <br /><br />

        <button type="submit">Save Settings</button>
        {message && <span role="status"> {message}</span>}
      </form>
    </section>
  )
}

export default BusinessSettings
