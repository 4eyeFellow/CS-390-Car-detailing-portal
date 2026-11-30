// @vitest-environment jsdom

/*
Tests by Zeke: Google Calendar connection (#13) and the email/calendar log (#12, #13)
Run tests with:   npx vitest run
*/

import { test, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

import CalendarConnection from '../src/pages/admin/CalendarConnection'
import NotificationLog from '../src/pages/admin/NotificationLog'

// ---- Fake Supabase ----
const fake = vi.hoisted(() => ({ tables: {}, rpc: null, invoke: null }))

vi.mock('../src/lib/supabaseClient', () => {
  function query(table) {
    const q = {
      select: () => q, order: () => q, limit: () => q, eq: () => q,
      then: (resolve) => resolve(fake.tables[table] ?? { data: [], error: null }),
    }
    return q
  }
  return {
    supabase: {
      from: (table) => query(table),
      rpc: (...args) => fake.rpc(...args),
      functions: { invoke: (...args) => fake.invoke(...args) },
    },
  }
})

beforeEach(() => {
  fake.tables = {}
  fake.rpc = vi.fn(() => Promise.resolve({ data: { connected: false }, error: null }))
  fake.invoke = vi.fn(() => Promise.resolve({ data: null, error: new Error('Edge function returned an error') }))
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

// ---------------- Google Calendar connection ----------------

test('Calendar: not connected shows the Connect button', async () => {
  render(<CalendarConnection />)
  expect(await screen.findByRole('button', { name: 'Connect Google Calendar' })).toBeInTheDocument()
  expect(fake.rpc).toHaveBeenCalledWith('calendar_status')
})

test('Calendar: connected shows the Google account and a Disconnect button', async () => {
  fake.rpc = vi.fn(() => Promise.resolve({
    data: { connected: true, account_email: 'business.demo@gmail.com', connected_at: '2026-11-29T20:00:00Z' },
    error: null,
  }))
  render(<CalendarConnection />)
  expect(await screen.findByText('business.demo@gmail.com')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument()
})

test('Calendar: Connect asks the google-oauth function, and shows an error if it fails', async () => {
  render(<CalendarConnection />)
  fireEvent.click(await screen.findByRole('button', { name: 'Connect Google Calendar' }))
  await waitFor(() => expect(fake.invoke).toHaveBeenCalledWith('google-oauth', {
    body: { return_to: window.location.origin },
  }))
  expect(await screen.findByRole('status')).toHaveTextContent('Could not start connecting')
})

test('Calendar: coming back from Google with ?calendar=connected shows a success message', async () => {
  window.history.replaceState(null, '', '/?calendar=connected')
  render(<CalendarConnection />)
  expect(await screen.findByRole('status')).toHaveTextContent('Google Calendar connected.')
  expect(window.location.search).toBe('') // removed so a refresh doesn't repeat it
})

test('Calendar: denying access on Google shows that it was not connected', async () => {
  window.history.replaceState(null, '', '/?calendar=denied')
  render(<CalendarConnection />)
  expect(await screen.findByRole('status')).toHaveTextContent('was not connected')
})

// ---------------- Email / calendar log ----------------

test('Log: shows recent emails and calendar updates with readable labels', async () => {
  fake.tables.notification_jobs = {
    data: [
      { id: 2, kind: 'calendar_sync', status: 'sent', attempts: 2, last_error: null, updated_at: '2026-11-29T20:05:00Z' },
      { id: 1, kind: 'confirmation', status: 'sent', attempts: 1, last_error: null, updated_at: '2026-11-29T20:00:00Z' },
    ],
    error: null,
  }
  render(<NotificationLog />)
  expect(await screen.findByText('Confirmation email')).toBeInTheDocument()
  expect(screen.getByText('Calendar update')).toBeInTheDocument()
  expect(screen.getByText('Done (2 tries)')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('Log: failures are flagged at the top with their error', async () => {
  fake.tables.notification_jobs = {
    data: [{ id: 3, kind: 'reminder', status: 'failed', attempts: 5, last_error: 'Brevo 401: invalid key', updated_at: '2026-11-29T20:10:00Z' }],
    error: null,
  }
  render(<NotificationLog />)
  expect(await screen.findByRole('alert')).toHaveTextContent('1 recent item(s) failed.')
  expect(screen.getByText('Brevo 401: invalid key')).toBeInTheDocument()
})

test('Log: nothing sent yet', async () => {
  render(<NotificationLog />)
  expect(await screen.findByText('Nothing sent yet.')).toBeInTheDocument()
})
