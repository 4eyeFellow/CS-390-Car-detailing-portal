// Tests for US 6 (#7): open time slots
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Fake database so the tests don't need Supabase or a login
const db = vi.hoisted(() => ({ rules: null, busy: null }))
vi.mock('./supabaseClient', () => ({
  supabase: {
    from: () => ({ select: () => Promise.resolve(db.rules) }),
    rpc: () => Promise.resolve(db.busy)
  }
}))

import { loadSchedule, findOpenSlots, formatSlotTime } from './timeSlots'

// Mondays 8 AM - 3 PM and Saturdays 9 AM - 1 PM, nothing on other days
const rules = [
  { weekday: 1, start_time: '08:00:00', end_time: '15:00:00' },
  { weekday: 6, start_time: '09:00:00', end_time: '13:00:00' }
]
const emptySchedule = { rules, busy: [] }

// Times shown for one day, e.g. ['8:30 AM', '9:00 AM']
function timesOn(days, date) {
  const day = days.find((d) => d.date === date)
  return day ? day.slots.map(formatSlotTime) : []
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  // Monday, Nov 30 2026, 6:00 AM in Evansville (CST, UTC-6)
  vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('findOpenSlots', () => {
  it('starts after the drive, on the half hour, and ends before closing', () => {
    // 6 min drive, 2 hr job: 8:00 + 6 min -> first start 8:30; last start 1:00 (ends at 3:00)
    const days = findOpenSlots(emptySchedule, 120, 6)
    expect(timesOn(days, 'Mon, Nov 30')).toEqual([
      '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM',
      '11:30 AM', '12:00 PM', '12:30 PM', '1:00 PM'
    ])
  })

  it('only offers start times on :00 or :30', () => {
    const days = findOpenSlots(emptySchedule, 75, 17)
    const times = days.flatMap((d) => d.slots.map(formatSlotTime))
    expect(times.length).toBeGreaterThan(0)
    for (const time of times) {
      expect(time).toMatch(/:(00|30) (AM|PM)$/)
    }
  })

  it('only shows days the owner works, for the next 14 days', () => {
    const days = findOpenSlots(emptySchedule, 60, 10)
    expect(days.map((d) => d.date)).toEqual([
      'Mon, Nov 30', 'Sat, Dec 5', 'Mon, Dec 7', 'Sat, Dec 12'
    ])
  })

  it('does not offer times the database would refuse as too far ahead', () => {
    // It is 6:00 AM, so the 14 days end on Mon, Dec 14 at 6:00 AM, before work starts
    expect(findOpenSlots(emptySchedule, 60, 10, 14).some((d) => d.date === 'Mon, Dec 14')).toBe(false)
    // At 10:00 AM the first times of that day are inside the 14 days
    vi.setSystemTime(new Date('2026-11-30T16:00:00Z'))
    expect(timesOn(findOpenSlots(emptySchedule, 60, 10, 14), 'Mon, Dec 14')).toEqual([
      '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM'
    ])
  })

  it('hides a day when the job does not fit in its working hours', () => {
    // Saturday is only 4 hours long
    const days = findOpenSlots(emptySchedule, 300, 10)
    expect(days.some((d) => d.date.startsWith('Sat'))).toBe(false)
    expect(days.some((d) => d.date.startsWith('Mon'))).toBe(true)
  })

  it('does not overlap a booked appointment, counting the drive', () => {
    // Booked Monday 10 AM - 2 PM (Evansville time)
    const schedule = {
      rules,
      busy: [{ from: new Date('2026-11-30T16:00:00Z'), to: new Date('2026-11-30T20:00:00Z') }]
    }
    // 30 min job, 6 min drive: 9:30 still ends at 10:00, but 2:00 would need to leave at 1:54
    const days = findOpenSlots(schedule, 30, 6)
    expect(timesOn(days, 'Mon, Nov 30')).toEqual(['8:30 AM', '9:00 AM', '9:30 AM', '2:30 PM'])
    // Other Mondays are not affected
    expect(timesOn(days, 'Mon, Dec 7')).toContain('10:00 AM')
  })

  it('does not offer times that have already passed', () => {
    // Monday 11:00 AM in Evansville
    vi.setSystemTime(new Date('2026-11-30T17:00:00Z'))
    const days = findOpenSlots(emptySchedule, 30, 6)
    expect(timesOn(days, 'Mon, Nov 30')[0]).toBe('11:30 AM')
  })

  it('returns no days when everything is booked', () => {
    const schedule = {
      rules,
      busy: [{ from: new Date('2026-11-01T00:00:00Z'), to: new Date('2027-01-01T00:00:00Z') }]
    }
    expect(findOpenSlots(schedule, 60, 10)).toEqual([])
  })

  it('keeps Evansville times right when daylight saving time ends', () => {
    // Friday, Oct 30 2026, 6:00 AM CDT. Clocks go back on Sunday, Nov 1.
    vi.setSystemTime(new Date('2026-10-30T11:00:00Z'))
    const days = findOpenSlots(emptySchedule, 60, 6)
    const saturdayBefore = days.find((d) => d.date === 'Sat, Oct 31').slots[0]
    const mondayAfter = days.find((d) => d.date === 'Mon, Nov 2').slots[0]

    expect(formatSlotTime(saturdayBefore)).toBe('9:30 AM')
    expect(saturdayBefore.toISOString()).toBe('2026-10-31T14:30:00.000Z') // UTC-5
    expect(formatSlotTime(mondayAfter)).toBe('8:30 AM')
    expect(mondayAfter.toISOString()).toBe('2026-11-02T14:30:00.000Z') // UTC-6
  })
})

describe('loadSchedule', () => {
  it('returns the working hours and busy times as dates', async () => {
    db.rules = { data: rules, error: null }
    db.busy = {
      data: [{ busy_from: '2026-11-30T16:00:00Z', busy_to: '2026-11-30T20:00:00Z' }],
      error: null
    }
    const schedule = await loadSchedule()
    expect(schedule.rules).toEqual(rules)
    expect(schedule.busy).toEqual([
      { from: new Date('2026-11-30T16:00:00Z'), to: new Date('2026-11-30T20:00:00Z') }
    ])
  })

  it('throws when the database returns an error', async () => {
    db.rules = { data: null, error: { message: 'permission denied' } }
    db.busy = { data: [], error: null }
    await expect(loadSchedule()).rejects.toThrow()
  })
})
