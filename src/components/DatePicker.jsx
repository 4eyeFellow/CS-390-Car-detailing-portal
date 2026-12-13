import { useState } from 'react'
import { formatSlotTime } from '../lib/timeSlots'
import './DatePicker.css'

// US 6 (#7): calendar-style date picker for the booking form.
// Shows one month at a time with arrows to move between months, limited to the
// booking window the owner sets (Business Settings). Days with open times can be
// clicked; the times for the picked day show next to the calendar, split into
// Morning and Afternoon, with a summary of the picked appointment underneath.
//
// Props:
//   openDays   - from findOpenSlots(): [{ date: 'Mon, Dec 1', slots: [Date, ...] }]
//   chosenSlot - ISO string of the picked start time, or null
//   onPickSlot - called with the ISO string when a time is clicked
//   daysAhead  - how many days ahead clients can book (default 14)
//   jobMinutes - optional; when given, the summary shows when the job should be done

const TIME_ZONE = 'America/Chicago'
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY = 24 * 60 * 60 * 1000

// '2026-12-14' for a moment, as seen on an Evansville clock
function dayKey(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date)
}

// '2026-12-14' -> a UTC date at midnight (so the math is just about days)
function keyToDate(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

// Hour 0-23 on an Evansville clock
function evansvilleHour(date) {
  return Number(new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23'
  }).format(date))
}

// 'Wednesday, December 16, 2026' for a '2026-12-16' key
function longDate(key) {
  return keyToDate(key).toLocaleDateString('en-US', {
    timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  })
}

// 'December 2026' for a '2026-12' month key
function monthTitle(monthKey) {
  return keyToDate(`${monthKey}-01`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' })
}

// '2026-12' -> '2027-01' (step = 1) or '2026-11' (step = -1)
function addMonths(monthKey, step) {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + step, 1)).toISOString().slice(0, 7)
}

// The weeks of one month, with empty cells before the 1st so it starts on the right weekday
function monthWeeks(monthKey) {
  const first = keyToDate(`${monthKey}-01`)
  const cells = Array.from({ length: first.getUTCDay() }, (_, i) => ({ key: `blank-${i}`, blank: true }))
  for (let d = first; d.toISOString().slice(0, 7) === monthKey; d = new Date(d.getTime() + DAY)) {
    cells.push({ key: d.toISOString().slice(0, 10), dayNumber: d.getUTCDate() })
  }
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

function DatePicker({ openDays, chosenSlot, onPickSlot, daysAhead = 14, jobMinutes }) {
  const [pickedDay, setPickedDay] = useState(null)
  const [viewMonth, setViewMonth] = useState(null) // null = the month of the shown day

  // The booking window: today through today + daysAhead (Evansville dates)
  const todayKey = dayKey(new Date())
  const lastKey = new Date(keyToDate(todayKey).getTime() + daysAhead * DAY).toISOString().slice(0, 10)

  // Open days by '2026-12-14' key
  const daysByKey = new Map(openDays.map((d) => [dayKey(d.slots[0]), d]))
  const chosenKey = chosenSlot ? dayKey(new Date(chosenSlot)) : null
  // The day the client clicked, else the day of their saved time, else the first open day
  const shownKey = [pickedDay, chosenKey, openDays[0] && dayKey(openDays[0].slots[0])]
    .find((key) => key && daysByKey.has(key))
  const shownDay = daysByKey.get(shownKey)

  // Which month the calendar shows, and whether the arrows can move
  const month = viewMonth ?? (shownKey ?? todayKey).slice(0, 7)
  const canGoBack = month > todayKey.slice(0, 7)
  const canGoForward = month < lastKey.slice(0, 7)

  const morning = shownDay ? shownDay.slots.filter((s) => evansvilleHour(s) < 12) : []
  const afternoon = shownDay ? shownDay.slots.filter((s) => evansvilleHour(s) >= 12) : []

  // Summary of the picked appointment
  const chosenDate = chosenSlot ? new Date(chosenSlot) : null
  const doneBy = chosenDate && jobMinutes ? new Date(chosenDate.getTime() + jobMinutes * 60000) : null

  function renderSlots(label, slots) {
    if (slots.length === 0) return null
    return (
      <div className="date-picker-group">
        <p className="date-picker-group-label">{label}</p>
        <div className="date-picker-slots">
          {slots.map((slot) => {
            const value = slot.toISOString()
            const isChosen = value === chosenSlot
            return (
              <button
                key={value}
                type="button"
                className={isChosen ? 'date-picker-slot chosen' : 'date-picker-slot'}
                aria-pressed={isChosen}
                onClick={() => onPickSlot(value)}
              >
                {formatSlotTime(slot)}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="date-picker">
      <div className="date-picker-calendar">
        <div className="date-picker-header">
          <button
            type="button"
            className="date-picker-arrow"
            aria-label="Previous month"
            disabled={!canGoBack}
            onClick={() => setViewMonth(addMonths(month, -1))}
          >
            ‹
          </button>
          <p className="date-picker-heading" aria-live="polite">{monthTitle(month)}</p>
          <button
            type="button"
            className="date-picker-arrow"
            aria-label="Next month"
            disabled={!canGoForward}
            onClick={() => setViewMonth(addMonths(month, 1))}
          >
            ›
          </button>
        </div>

        <div className="date-picker-grid" role="grid" aria-label={`Choose a day in ${monthTitle(month)}`}>
          <div role="row" className="date-picker-row">
            {WEEKDAYS.map((w) => (
              <div key={w} className="date-picker-weekday" role="columnheader">{w}</div>
            ))}
          </div>
          {monthWeeks(month).map((week) => (
            <div key={week[0].key} role="row" className="date-picker-row">
              {week.map((cell) => {
                if (cell.blank) return <div key={cell.key} aria-hidden="true" />

                const open = daysByKey.get(cell.key)
                const inWindow = cell.key >= todayKey && cell.key <= lastKey
                let className = 'date-picker-day'
                if (!inWindow) className += ' outside'
                else if (!open) className += ' closed'
                if (cell.key === shownKey) className += ' picked'
                if (cell.key === chosenKey) className += ' has-chosen'
                if (cell.key === todayKey) className += ' today'

                return (
                  <button
                    key={cell.key}
                    type="button"
                    role="gridcell"
                    className={className}
                    disabled={!open}
                    aria-selected={cell.key === shownKey}
                    aria-label={open ? `${open.date}, ${open.slots.length} open times` : undefined}
                    onClick={() => setPickedDay(cell.key)}
                  >
                    <span className="date-picker-number">{cell.dayNumber}</span>
                    {open && <span className="date-picker-dot" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <p className="date-picker-legend">
          <span className="date-picker-dot" aria-hidden="true" /> Open times
          <span className="date-picker-legend-closed" aria-hidden="true" /> Closed or fully booked
        </p>
        <p className="date-picker-note">
          Book up to {daysAhead} days ahead, through {longDate(lastKey)}.
        </p>
      </div>

      {shownDay && (
        <div className="date-picker-times">
          <h3>{longDate(shownKey)}</h3>
          <p className="date-picker-note">
            {shownDay.slots.length} open {shownDay.slots.length === 1 ? 'time' : 'times'} · Evansville (Central) time
          </p>
          {renderSlots('Morning', morning)}
          {renderSlots('Afternoon', afternoon)}
        </div>
      )}

      {chosenDate && (
        <div className="date-picker-summary" role="status">
          <strong>Your appointment:</strong>{' '}
          {longDate(chosenKey)} at {formatSlotTime(chosenDate)}
          {doneBy && <> · done by about {formatSlotTime(doneBy)}</>}
        </div>
      )}
    </div>
  )
}

export default DatePicker
