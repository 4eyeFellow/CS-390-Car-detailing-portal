// US 6 (#7): open time slots that fit the job and the drive to it.
//
// A slot is shown only when:
//   - travel + job fit inside the owner's working hours for that day
//   - it doesn't overlap a booked appointment (or its travel) or the owner's time off
//   - it starts in the future, and not later than the booking window the owner set
// The database checks all of this again when the booking is saved.

import { supabase } from './supabaseClient'

const TIME_ZONE = 'America/Chicago' // the business works in Evansville time
const SLOT_STEP_MINUTES = 30        // offer a start time every 30 minutes
export const DAYS_AHEAD = 14        // default booking window when the owner hasn't set one

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

// Year, month, day, hour, minute of a moment, as seen on an Evansville clock
function evansvilleParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
  }).formatToParts(date)
  const get = (type) => Number(parts.find((p) => p.type === type).value)
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute') }
}

// Evansville clock time -> real moment (handles daylight saving time)
function evansvilleTime(year, month, day, hour, minute) {
  const wanted = Date.UTC(year, month - 1, day, hour, minute)
  let guess = wanted
  for (let i = 0; i < 2; i++) {
    const seen = evansvilleParts(new Date(guess))
    const seenAsUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute)
    guess += wanted - seenAsUtc
  }
  return new Date(guess)
}

// Value of an <input type="datetime-local"> ("2026-12-24T10:00"), read as Evansville time
export function evansvilleInputToDate(value) {
  const [year, month, day, hour, minute] = value.split(/\D/).map(Number)
  return evansvilleTime(year, month, day, hour, minute)
}

// "08:00:00" -> 480
function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// How many days ahead clients can book, set by the owner in Business Settings.
// Falls back to DAYS_AHEAD if it can't be read.
export async function loadBookingWindow() {
  const { data, error } = await supabase
    .from('business_settings')
    .select('booking_window_days')
    .eq('id', 1)
    .single()
  if (error || !data?.booking_window_days) return DAYS_AHEAD
  return data.booking_window_days
}

// Load the owner's working hours and the busy times for the next daysAhead days
export async function loadSchedule(daysAhead = DAYS_AHEAD) {
  const from = new Date()
  const to = new Date(from.getTime() + (daysAhead + 1) * DAY)

  const [rulesResult, busyResult] = await Promise.all([
    supabase.from('availability_rules').select('weekday, start_time, end_time'),
    supabase.rpc('get_busy_times', { p_from: from.toISOString(), p_to: to.toISOString() })
  ])
  if (rulesResult.error || busyResult.error) {
    throw new Error('Schedule could not be loaded')
  }

  return {
    rules: rulesResult.data,
    busy: busyResult.data.map((b) => ({ from: new Date(b.busy_from), to: new Date(b.busy_to) }))
  }
}

// Returns [{ date: 'Mon, Dec 1', slots: [Date, Date, ...] }, ...] for days that have open slots
export function findOpenSlots(schedule, jobMinutes, travelMinutes, daysAhead = DAYS_AHEAD) {
  const now = new Date()
  const lastStart = new Date(now.getTime() + daysAhead * DAY) // same limit as the database
  const today = evansvilleParts(now)
  const days = []

  for (let offset = 0; offset <= daysAhead; offset++) {
    // The calendar day "offset" days from today (UTC math so it's just the date)
    const calendarDay = new Date(Date.UTC(today.year, today.month - 1, today.day + offset))
    const year = calendarDay.getUTCFullYear()
    const month = calendarDay.getUTCMonth() + 1
    const day = calendarDay.getUTCDate()
    const weekday = calendarDay.getUTCDay() // 0 = Sunday, same as the database

    const slots = []
    for (const rule of schedule.rules.filter((r) => r.weekday === weekday)) {
      const dayStart = toMinutes(rule.start_time)
      const dayEnd = toMinutes(rule.end_time)

      // The drive happens before the start time, so the first start is after the drive,
      // rounded up to a whole slot (8:00 + 6 min drive -> first start 8:30)
      const firstStart = Math.ceil((dayStart + travelMinutes) / SLOT_STEP_MINUTES) * SLOT_STEP_MINUTES
      for (let start = firstStart; start + jobMinutes <= dayEnd; start += SLOT_STEP_MINUTES) {
        const startsAt = evansvilleTime(year, month, day, Math.floor(start / 60), start % 60)
        const blockedFrom = new Date(startsAt.getTime() - travelMinutes * MINUTE)
        const endsAt = new Date(startsAt.getTime() + jobMinutes * MINUTE)

        const isFuture = blockedFrom > now
        const isFree = !schedule.busy.some((b) => blockedFrom < b.to && b.from < endsAt)
        const isInWindow = startsAt <= lastStart
        if (isFuture && isInWindow && isFree) slots.push(startsAt)
      }
    }

    if (slots.length > 0) {
      slots.sort((a, b) => a - b)
      days.push({
        date: calendarDay.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }),
        slots
      })
    }
  }

  return days
}

// Date -> "9:30 AM" in Evansville time
export function formatSlotTime(date) {
  return date.toLocaleTimeString('en-US', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' })
}
