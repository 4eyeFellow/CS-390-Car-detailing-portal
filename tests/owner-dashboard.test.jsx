// @vitest-environment jsdom

/*
Tests by Zeke: owner dashboard (work hours, business settings, backups, role separation)
Run tests with:   npx vitest run
*/

import { test, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

import WorkHours from '../src/pages/admin/WorkHours'
import BusinessSettings from '../src/pages/admin/BusinessSettings'
import BackupStatus from '../src/pages/admin/BackupStatus'
import AdminDashboard from '../src/pages/AdminDashboard'

// ---- Fake Supabase: each table returns the data we set in the test ----
const fake = vi.hoisted(() => ({
  tables: {},      // table name -> { data, error } returned by any query on it
  rpc: null,       // vi.fn for supabase.rpc
  updates: [],     // what update() was called with
  auth: { user: { id: 'owner-1' }, profile: { role: 'owner' }, isOwner: true, isStaff: true },
}))

vi.mock('../src/lib/supabaseClient', () => {
  // A chainable query: .select().eq().order()... all return the same object,
  // and awaiting it gives the table's { data, error }.
  function query(table) {
    const q = {
      select: () => q, eq: () => q, gte: () => q, order: () => q, limit: () => q,
      in: () => q, single: () => q, insert: () => q, delete: () => q,
      update: (values) => { fake.updates.push({ table, values }); return q },
      then: (resolve) => resolve(fake.tables[table] ?? { data: [], error: null }),
    }
    return q
  }
  return { supabase: { from: (table) => query(table), rpc: (...args) => fake.rpc(...args) } }
})

vi.mock('../src/lib/useAuth', () => ({
  useAuth: () => ({ ...fake.auth, signOut: vi.fn() }),
}))

beforeEach(() => {
  fake.tables = {}
  fake.updates = []
  fake.rpc = vi.fn(() => Promise.resolve({ data: [], error: null }))
  fake.auth = { user: { id: 'owner-1' }, profile: { role: 'owner' }, isOwner: true, isStaff: true }
})
afterEach(cleanup)

// ---------------- Work hours ----------------

test('Work hours: saved hours load into the form', async () => {
  fake.tables.availability_rules = { data: [{ weekday: 1, start_time: '09:00:00', end_time: '17:00:00' }], error: null }
  render(<WorkHours />)
  await waitFor(() => expect(screen.getByLabelText('Monday')).toBeChecked())
  expect(screen.getByLabelText('Monday start')).toHaveValue('09:00')
  expect(screen.getByLabelText('Sunday')).not.toBeChecked()
})

test('Work hours: end time before start time shows an error and saves nothing', async () => {
  render(<WorkHours />)
  fireEvent.click(await screen.findByLabelText('Friday'))
  fireEvent.change(screen.getByLabelText('Friday start'), { target: { value: '15:00' } })
  fireEvent.change(screen.getByLabelText('Friday end'), { target: { value: '10:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save Work Hours' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Friday: the end time must be after the start time.')
  expect(fake.rpc).not.toHaveBeenCalled()
})

test('Work hours: saving sends only the open days to set_work_hours', async () => {
  render(<WorkHours />)
  fireEvent.click(await screen.findByLabelText('Saturday'))
  fireEvent.change(screen.getByLabelText('Saturday start'), { target: { value: '09:00' } })
  fireEvent.change(screen.getByLabelText('Saturday end'), { target: { value: '13:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save Work Hours' }))
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('set_work_hours', {
    p_hours: [{ weekday: 6, start_time: '09:00', end_time: '13:00' }],
  }))
  expect(await screen.findByRole('status')).toHaveTextContent('Work hours saved.')
})

test('Time off: an end before the start shows an error', async () => {
  render(<WorkHours />)
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-26T10:00' } })
  fireEvent.change(screen.getByLabelText('to'), { target: { value: '2026-12-24T10:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add Time Off' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Time off must end after it starts.')
})

// ---------------- Business settings ----------------

const savedSettings = {
  business_name: 'Evansville Mobile Car Detailing', owner_phone: '812-555-0199', owner_email: null,
  cancellation_terms: 'Cancel more than 7 days out online.', buffer_minutes: 120,
  booking_window_days: 60,
}

test('Business settings: saved values load into the form', async () => {
  fake.tables.business_settings = { data: savedSettings, error: null }
  render(<BusinessSettings />)
  expect(await screen.findByLabelText('Phone shown to clients')).toHaveValue('812-555-0199')
  expect(screen.getByLabelText('Buffer between jobs (minutes)')).toHaveValue(120)
})

test('Business settings: a buffer over 480 minutes is rejected', async () => {
  fake.tables.business_settings = { data: savedSettings, error: null }
  render(<BusinessSettings />)
  const buffer = await screen.findByLabelText('Buffer between jobs (minutes)')
  fireEvent.change(buffer, { target: { value: '500' } })
  // The browser's own max="480" would already block this; submit directly to test our check too
  fireEvent.submit(buffer.closest('form'))
  expect(await screen.findByRole('status')).toHaveTextContent('Buffer must be a whole number of minutes between 0 and 480.')
  expect(fake.updates).toHaveLength(0)
})

test('Business settings: empty cancellation terms are rejected', async () => {
  fake.tables.business_settings = { data: savedSettings, error: null }
  render(<BusinessSettings />)
  fireEvent.change(await screen.findByLabelText(/Cancellation terms/), { target: { value: '   ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Please enter your cancellation terms.')
  expect(fake.updates).toHaveLength(0)
})

test('Business settings: a booking window over 180 days is rejected', async () => {
  fake.tables.business_settings = { data: savedSettings, error: null }
  render(<BusinessSettings />)
  const windowDays = await screen.findByLabelText('How far ahead clients can book (days)')
  expect(windowDays).toHaveValue(60)
  fireEvent.change(windowDays, { target: { value: '365' } })
  fireEvent.submit(windowDays.closest('form'))
  expect(await screen.findByRole('status')).toHaveTextContent('Booking window must be a whole number of days between 7 and 180.')
  expect(fake.updates).toHaveLength(0)
})

// ---------------- Backups ----------------

test('Backups: shows "none yet" when no backup has run', async () => {
  fake.tables.backup_log = { data: [], error: null }
  render(<BackupStatus />)
  expect(await screen.findByText('none yet')).toBeInTheDocument()
})

test('Backups: warns when the latest backup failed', async () => {
  fake.tables.backup_log = { data: [{ ran_at: '2026-11-29T08:00:00Z', status: 'failed', size_bytes: null }], error: null }
  render(<BackupStatus />)
  expect(await screen.findByRole('alert')).toHaveTextContent('The latest backup failed')
})

// ---------------- Role separation (US 14) ----------------

test('Dashboard: an employee does not see owner-only sections', async () => {
  fake.auth = { user: { id: 'emp-1' }, profile: { role: 'employee' }, isOwner: false, isStaff: true }
  render(<AdminDashboard navigate={vi.fn()} />)
  expect(await screen.findByRole('heading', { name: 'Clients' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Work Hours' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Business Settings' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Backups' })).not.toBeInTheDocument()
})

test('Dashboard: the owner sees work hours, settings, employees and backups', async () => {
  render(<AdminDashboard navigate={vi.fn()} />)
  expect(await screen.findByRole('heading', { name: 'Work Hours' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Business Settings' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Employees' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Backups' })).toBeInTheDocument()
})
