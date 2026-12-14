// Small display helpers shared by pages.

// 16000 -> "$160.00" (the database stores prices in cents)
export function formatPrice(cents) {
  return ((cents ?? 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

// Database timestamp -> "Nov 10, 2026, 10:00 AM" in Evansville time
export function formatDateTime(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

// Phone number typed by the client -> "812-555-0101". Extra digits are dropped.
export function formatPhone(value) {
  let digits = value.replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1) // +1 country code
  digits = digits.slice(0, 10)
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join('-')
}

// { year: 2019, make: 'Ford', model: 'F-150' } -> "2019 Ford F-150"
export function vehicleLabel(vehicle) {
  const name = [vehicle?.year, vehicle?.make, vehicle?.model].filter(Boolean).join(' ')
  return name || 'Car without a name'
}

// Appointment status from the database -> text for people
export const STATUS_LABELS = {
  pending: 'Booked',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
}
