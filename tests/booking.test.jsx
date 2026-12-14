// @vitest-environment jsdom

/*
Booking flow: car details (US 2), review and submit, confirmation (US 8)
Run tests with:   npx vitest run tests/booking.test.jsx
*/

import { test, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

import GetClientDetails from '../src/pages/form/GetClientDetails'
import GetCarDetails from '../src/pages/form/GetCarDetails'
import SelectDate from '../src/pages/form/SelectDate'
import ReviewSubmit from '../src/pages/form/ReviewSubmit'
import Confirmation from '../src/pages/form/Confirmation'
import { getBookingDraft, saveBookingDraft } from '../src/lib/bookingDraft'
import { formatPhone } from '../src/lib/format'

// ---- Fake Supabase: each table returns the data we set in the test ----
const fake = vi.hoisted(() => ({ tables: {}, rpc: null, writes: [] }))

vi.mock('../src/lib/supabaseClient', () => {
  function query(table) {
    let one = false // .single() returns one row instead of a list
    const write = (type) => (values) => {
      fake.writes.push({ type, table, values })
      return q
    }
    const q = {
      select: () => q, eq: () => q, in: () => q, order: () => q,
      single: () => { one = true; return q },
      insert: write('insert'),
      update: write('update'),
      then: (resolve) => {
        const rows = fake.tables[table] ?? []
        return Promise.resolve({ data: one ? rows[0] : rows, error: null }).then(resolve)
      },
    }
    return q
  }
  return { supabase: { from: (table) => query(table), rpc: (...args) => fake.rpc(...args) } }
})

const user = { id: 'user-1', email: 'client@example.com' }
vi.mock('../src/lib/useAuth', () => ({
  useAuth: () => ({ user, refreshProfile: vi.fn(), signOut: vi.fn() }),
}))

const civic = { id: 'car-1', make: 'Honda', model: 'Civic', year: 2016, color: 'Silver', condition: 'Good', damage_notes: null, repainted: false }
const fullDraft = {
  vehicleId: 'car-1', packageId: 'p1', addOnIds: ['a1'],
  serviceAddress: '200 Sample Ave, Evansville, IN', travelMinutes: 12, startsAt: '2026-12-16T15:00:00.000Z',
}

beforeEach(() => {
  sessionStorage.clear()
  fake.writes = []
  fake.rpc = vi.fn(() => Promise.resolve({ data: 'appt-1', error: null }))
  fake.tables = {
    profiles: [{ full_name: 'Test Client', phone: '(812) 555-0102', email: user.email }],
    vehicles: [civic],
    packages: [{ id: 'p1', name: 'Full Detail', price_cents: 16000, duration_minutes: 180 }],
    add_ons: [{ id: 'a1', name: 'Odor Treatment', price_cents: 3500, duration_minutes: 30 }],
    business_settings: [{ cancellation_terms: 'Call us within 7 days.' }],
    appointments: [{
      starts_at: fullDraft.startsAt, service_address: fullDraft.serviceAddress, total_price_cents: 19500,
      packages: { name: 'Full Detail' }, vehicles: civic,
    }],
  }
})
afterEach(cleanup)

// ---------------- Personal information ----------------

test('Phone numbers are put in one format', () => {
  expect(formatPhone('(812)555-0101')).toBe('812-555-0101')
  expect(formatPhone('+1 812 555 0101')).toBe('812-555-0101')
  expect(formatPhone('8125')).toBe('812-5')
  expect(formatPhone('')).toBe('')
})

test('Your details: Continue saves the changes before opening the next step', async () => {
  const navigate = vi.fn()
  render(<GetClientDetails navigate={navigate} />)
  fireEvent.change(await screen.findByDisplayValue('Test Client'), { target: { value: 'New Name' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('form_getcardetails'))
  expect(fake.writes).toEqual([
    { type: 'update', table: 'profiles', values: { full_name: 'New Name', phone: '812-555-0102' } },
  ])
})

// ---------------- Car details ----------------

test('Car details: a saved car is updated, not added again', async () => {
  const navigate = vi.fn()
  render(<GetCarDetails navigate={navigate} />)
  expect(await screen.findByDisplayValue('Civic')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('form_selectpackage'))
  expect(fake.writes.map((w) => w.type)).toEqual(['update'])
  expect(getBookingDraft().vehicleId).toBe('car-1')
})

test('Car details: a new car needs a make, model and condition', async () => {
  fake.tables.vehicles = []
  render(<GetCarDetails navigate={vi.fn()} />)
  const next = screen.getByRole('button', { name: 'Continue' })
  await waitFor(() => expect(next).toBeEnabled())

  fireEvent.click(next)
  expect(screen.getByRole('alert')).toHaveTextContent('make and model')

  fireEvent.change(screen.getByLabelText('Make'), { target: { value: 'Ford' } })
  fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'F-150' } })
  fireEvent.click(next)
  expect(screen.getByRole('alert')).toHaveTextContent('condition')
  expect(fake.writes).toHaveLength(0)
})

// ---------------- Address and time ----------------

test('Select date: the client sees open times but not the drive time', async () => {
  saveBookingDraft({ ...fullDraft, travelMinutes: 23, startsAt: null })
  fake.tables.availability_rules = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start_time: '08:00:00', end_time: '18:00:00' }))
  fake.rpc = vi.fn(() => Promise.resolve({ data: [], error: null }))
  render(<SelectDate navigate={vi.fn()} />)
  expect(await screen.findByText('Afternoon')).toBeInTheDocument() // every open day has afternoon times
  expect(screen.getByText('Good news, we can come to you.')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent(/23 min|drive|travel/i)
})

// ---------------- Review and submit ----------------

test('Review: an unfinished booking sends the client to the missing step', () => {
  saveBookingDraft({ ...fullDraft, startsAt: null })
  const navigate = vi.fn()
  render(<ReviewSubmit navigate={navigate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Pick a time' }))
  expect(navigate).toHaveBeenCalledWith('form_selectdate')
})

test('Review: booking sends the choices to the database and empties the draft', async () => {
  saveBookingDraft(fullDraft)
  const navigate = vi.fn()
  render(<ReviewSubmit navigate={navigate} />)
  expect(await screen.findByText('$195.00')).toBeInTheDocument() // package + add-on

  fireEvent.change(screen.getByLabelText(/Anything else/), { target: { value: 'Gate code 12' } })
  fireEvent.click(screen.getByRole('button', { name: 'Book this detail' }))

  await waitFor(() => expect(navigate).toHaveBeenCalledWith('form_confirmation'))
  expect(fake.rpc).toHaveBeenCalledWith('book_appointment', {
    p_vehicle_id: 'car-1', p_package_id: 'p1', p_add_on_ids: ['a1'],
    p_starts_at: fullDraft.startsAt, p_travel_minutes: 12,
    p_service_address: fullDraft.serviceAddress, p_client_notes: 'Gate code 12',
  })
  expect(getBookingDraft()).toMatchObject({ bookedId: 'appt-1', packageId: null, startsAt: null })
})

test('Review: a taken time slot shows the reason and keeps the booking', async () => {
  saveBookingDraft(fullDraft)
  fake.rpc = vi.fn(() => Promise.resolve({ data: null, error: { message: 'That time slot is no longer available' } }))
  const navigate = vi.fn()
  render(<ReviewSubmit navigate={navigate} />)
  await screen.findByText('$195.00')
  fireEvent.click(screen.getByRole('button', { name: 'Book this detail' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('That time slot is no longer available')
  expect(navigate).not.toHaveBeenCalled()
  expect(getBookingDraft().packageId).toBe('p1')
})

test('Confirmation: shows the saved appointment', async () => {
  saveBookingDraft({ bookedId: 'appt-1' })
  render(<Confirmation navigate={vi.fn()} />)
  expect(await screen.findByText('2016 Honda Civic')).toBeInTheDocument()
  expect(screen.getByText('$195.00')).toBeInTheDocument()
})
