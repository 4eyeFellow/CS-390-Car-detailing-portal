// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import DatePicker from '../src/components/DatePicker'
import { findOpenSlots } from '../src/lib/timeSlots'

// The picker never talks to the database; this just stops the client from starting up
vi.mock('../src/lib/supabaseClient', () => ({ supabase: {} }))

// Owner works Monday-Friday 8 AM - 5 PM, nothing booked.
// findOpenSlots turns that into real open days.
const schedule = {
  rules: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: '08:00:00', end_time: '17:00:00' })),
  busy: [],
}
const openDays = findOpenSlots(schedule, 60, 10, 14)
const twoMonths = findOpenSlots(schedule, 60, 10, 60)

// 'Wednesday, December 16, 2026' for a day's first slot, as the picker shows it
const longDate = (day) => day.slots[0].toLocaleDateString('en-US', {
  timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
})
// 'December 2026' for a day's first slot
const monthTitle = (day) => day.slots[0].toLocaleDateString('en-US', {
  timeZone: 'America/Chicago', month: 'long', year: 'numeric'
})

// A day that has times both before and after noon (any full weekday)
const fullDay = openDays.find((d) => d.slots.length >= 10)
const dayButton = (day) => screen.getByLabelText(new RegExp(`^${day.date},`))

afterEach(cleanup)

describe('Date picker (US 6)', () => {
  test('Open days can be clicked, days without times cannot', () => {
    render(<DatePicker openDays={openDays} chosenSlot={null} onPickSlot={() => {}} daysAhead={14} />)
    expect(dayButton(openDays[0])).toBeEnabled()
    // Every enabled day on the calendar is one of the open days
    const enabled = screen.getAllByRole('gridcell').filter((b) => !b.disabled)
    expect(enabled.length).toBeGreaterThan(0)
    enabled.forEach((b) => expect(openDays.some((d) => b.getAttribute('aria-label').startsWith(d.date))).toBe(true))
  })

  test('Clicking a day shows its times split into Morning and Afternoon', () => {
    render(<DatePicker openDays={openDays} chosenSlot={null} onPickSlot={() => {}} daysAhead={14} />)
    // The day may be in next month's page
    if (!screen.queryByLabelText(new RegExp(`^${fullDay.date},`))) fireEvent.click(screen.getByLabelText('Next month'))
    fireEvent.click(dayButton(fullDay))
    expect(screen.getByRole('heading', { name: longDate(fullDay) })).toBeInTheDocument()
    expect(screen.getByText('Morning')).toBeInTheDocument()
    expect(screen.getByText('Afternoon')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { pressed: false }).length).toBe(fullDay.slots.length)
  })

  test('Clicking a time sends it to the booking form', () => {
    const onPickSlot = vi.fn()
    render(<DatePicker openDays={openDays} chosenSlot={null} onPickSlot={onPickSlot} daysAhead={14} />)
    fireEvent.click(screen.getAllByRole('button', { pressed: false })[0])
    expect(onPickSlot).toHaveBeenCalledWith(openDays[0].slots[0].toISOString())
  })

  test('Coming back to the page shows the day and time picked before', () => {
    const lastDay = openDays[openDays.length - 1]
    const saved = lastDay.slots[1].toISOString()
    render(<DatePicker openDays={openDays} chosenSlot={saved} onPickSlot={() => {}} daysAhead={14} />)
    expect(screen.getByRole('heading', { name: longDate(lastDay) })).toBeInTheDocument()
    expect(screen.getByRole('button', { pressed: true })).toBeInTheDocument()
    // The calendar opens on that day's month
    expect(screen.getByText(monthTitle(lastDay))).toBeInTheDocument()
  })

  test('Shows the month and year, and a summary of the picked appointment', () => {
    const day = openDays[0]
    render(<DatePicker openDays={openDays} chosenSlot={day.slots[0].toISOString()} onPickSlot={() => {}} daysAhead={14} jobMinutes={90} />)
    expect(screen.getByText(monthTitle(day))).toBeInTheDocument()
    const summary = screen.getByRole('status')
    expect(summary).toHaveTextContent(longDate(day))
    expect(summary).toHaveTextContent('done by about')
  })

  test('Arrows move between months but not past the booking window', () => {
    render(<DatePicker openDays={twoMonths} chosenSlot={null} onPickSlot={() => {}} daysAhead={60} />)
    // Can't go back before this month
    expect(screen.getByLabelText('Previous month')).toBeDisabled()
    const firstTitle = monthTitle(twoMonths[0])
    fireEvent.click(screen.getByLabelText('Next month'))
    expect(screen.queryByText(firstTitle)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Previous month')).toBeEnabled()
    // 60 days covers at most 3 calendar months, so the forward arrow runs out
    fireEvent.click(screen.getByLabelText('Next month'))
    fireEvent.click(screen.getByLabelText('Next month'))
    expect(screen.getByLabelText('Next month')).toBeDisabled()
    expect(screen.getByText(/Book up to 60 days ahead/)).toBeInTheDocument()
  })
})
