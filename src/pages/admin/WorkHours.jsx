import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime } from '../../lib/format'
import { evansvilleInputToDate } from '../../lib/timeSlots'

// US 6 (part): the owner sets the days and hours he works, plus days off.
// Booking (book_appointment in the database) only allows times inside these hours
// and outside time off. Times are Evansville time (America/Chicago).

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// One row per weekday for the form: { open, start, end }
function emptyWeek() {
  return DAYS.map(() => ({ open: false, start: '08:00', end: '17:00' }))
}

// "08:00:00" from the database -> "08:00" for <input type="time">
const toInputTime = (t) => t.slice(0, 5)

function WorkHours() {
  const [week, setWeek] = useState(emptyWeek())
  const [timeOff, setTimeOff] = useState([])
  const [offStart, setOffStart] = useState('')
  const [offEnd, setOffEnd] = useState('')
  const [offReason, setOffReason] = useState('')
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // bump to reload

  useEffect(() => {
    let ignore = false
    Promise.all([
      supabase.from('availability_rules').select('weekday, start_time, end_time'),
      supabase.from('time_off').select('id, starts_at, ends_at, reason')
        .gte('ends_at', new Date().toISOString())
        .order('starts_at'),
    ]).then(([hours, off]) => {
      if (ignore) return
      if (hours.error || off.error) {
        setMessage('Could not load work hours: ' + (hours.error || off.error).message)
        return
      }
      const loaded = emptyWeek()
      for (const rule of hours.data) {
        loaded[rule.weekday] = { open: true, start: toInputTime(rule.start_time), end: toInputTime(rule.end_time) }
      }
      setWeek(loaded)
      setTimeOff(off.data)
    })
    return () => { ignore = true }
  }, [reloadKey])

  function updateDay(index, changes) {
    setWeek((current) => current.map((day, i) => (i === index ? { ...day, ...changes } : day)))
    setMessage('')
  }

  async function saveHours() {
    for (let i = 0; i < 7; i++) {
      if (week[i].open && (!week[i].start || !week[i].end)) {
        setMessage(`${DAYS[i]}: enter a start and an end time.`)
        return
      }
      if (week[i].open && week[i].end <= week[i].start) {
        setMessage(`${DAYS[i]}: the end time must be after the start time.`)
        return
      }
    }

    // Replace all weekly hours with what's on screen, in one all-or-nothing database call
    const hours = week
      .map((day, weekday) => ({ weekday, start_time: day.start, end_time: day.end, open: day.open }))
      .filter((day) => day.open)
      .map(({ weekday, start_time, end_time }) => ({ weekday, start_time, end_time }))

    const { error } = await supabase.rpc('set_work_hours', { p_hours: hours })
    if (error) {
      setMessage('Could not save: ' + error.message)
      return
    }
    setMessage('Work hours saved.')
    setReloadKey((k) => k + 1)
  }

  async function addTimeOff(event) {
    event.preventDefault()
    if (!offStart || !offEnd) {
      setMessage('Pick when the time off starts and ends.')
      return
    }
    // The form has no time zone, so read it as Evansville time like the rest of the site
    const startsAt = evansvilleInputToDate(offStart)
    const endsAt = evansvilleInputToDate(offEnd)
    if (endsAt <= startsAt) {
      setMessage('Time off must end after it starts.')
      return
    }
    const { error } = await supabase.from('time_off').insert({
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      reason: offReason.trim() || null,
    })
    if (error) {
      setMessage('Could not add time off: ' + error.message)
      return
    }
    setOffStart('')
    setOffEnd('')
    setOffReason('')
    setMessage('Time off added.')
    setReloadKey((k) => k + 1)
  }

  async function removeTimeOff(id) {
    const { error } = await supabase.from('time_off').delete().eq('id', id)
    if (error) {
      setMessage('Could not remove: ' + error.message)
      return
    }
    setReloadKey((k) => k + 1)
  }

  return (
    <section>
      <h2>Work Hours</h2>
      <p>Clients can only book inside these hours (travel time included).</p>

      {DAYS.map((name, i) => (
        <div key={name} className="hours-row">
          <label className="check">
            <input type="checkbox" checked={week[i].open}
              onChange={(e) => updateDay(i, { open: e.target.checked })} />
            {name}
          </label>
          {week[i].open ? (
            <div className="hours-times">
              <input type="time" aria-label={`${name} start`} value={week[i].start}
                onChange={(e) => updateDay(i, { start: e.target.value })} />
              to
              <input type="time" aria-label={`${name} end`} value={week[i].end}
                onChange={(e) => updateDay(i, { end: e.target.value })} />
            </div>
          ) : (
            <span className="muted">Closed</span>
          )}
        </div>
      ))}
      <div className="actions">
        <button className="primary" onClick={saveHours}>Save Work Hours</button>
      </div>

      <h3>Time Off</h3>
      {timeOff.length === 0 ? (
        <p className="muted">No upcoming time off.</p>
      ) : (
        <ul className="rows">
          {timeOff.map((t) => (
            <li key={t.id}>
              <span>
                {formatDateTime(t.starts_at)} to {formatDateTime(t.ends_at)}
                {t.reason && <><br /><small>{t.reason}</small></>}
              </span>
              <button className="small" onClick={() => removeTimeOff(t.id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addTimeOff}>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="off-start">From</label>
            <input id="off-start" type="datetime-local" value={offStart} onChange={(e) => setOffStart(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="off-end">to</label>
            <input id="off-end" type="datetime-local" value={offEnd} onChange={(e) => setOffEnd(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="off-reason">Reason (optional)</label>
            <input id="off-reason" type="text" value={offReason} onChange={(e) => setOffReason(e.target.value)} />
          </div>
        </div>
        <button type="submit">Add Time Off</button>
      </form>

      {message && <p role="status" className="notice">{message}</p>}
    </section>
  )
}

export default WorkHours
