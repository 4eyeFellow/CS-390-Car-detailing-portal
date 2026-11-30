// process-jobs: sends appointment emails (Brevo) and syncs Google Calendar.
//
// Called every minute by the database (pg_cron + pg_net, see the 20261130 migration)
// whenever jobs are waiting. It claims the jobs, does each one, and reports back so
// the database can mark it sent, skip it, or retry it later.
//
// Secrets (Supabase > Edge Functions > Secrets):
//   CRON_SECRET           same value as private.app_config.cron_secret
//   BREVO_API_KEY         Brevo > SMTP & API > API Keys
//   SENDER_EMAIL          the business Gmail, verified as a sender in Brevo
//   GOOGLE_CLIENT_ID      Google Cloud OAuth client (same as google-oauth)
//   GOOGLE_CLIENT_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// Deploy with "Enforce JWT verification" turned OFF (the CRON_SECRET protects it).

const env = (name: string) => Deno.env.get(name) ?? ''
// Supabase provides the keys automatically. Newer projects may only have the new
// "secret"/"publishable" keys, so fall back to those if the legacy ones are missing.
function projectKey(legacyName: string, newListName: string): string {
  const legacy = Deno.env.get(legacyName)
  if (legacy) return legacy
  try {
    const keys = JSON.parse(Deno.env.get(newListName) || '{}')
    return keys.default ?? Object.values(keys)[0] ?? ''
  } catch {
    return ''
  }
}
const SUPABASE_URL = env('SUPABASE_URL')
const SERVICE_KEY = projectKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS')
const BREVO_URL = env('BREVO_API_URL') || 'https://api.brevo.com/v3/smtp/email'
const GOOGLE_TOKEN_URL = env('GOOGLE_TOKEN_URL') || 'https://oauth2.googleapis.com/token'
const GOOGLE_CALENDAR_API = env('GOOGLE_CALENDAR_API') || 'https://www.googleapis.com/calendar/v3'
const TIME_ZONE = 'America/Chicago'

// ---------- Types for what the database sends us ----------
type Appointment = {
  id: string
  status: string
  blocked_from: string
  starts_at: string
  ends_at: string
  travel_minutes: number
  service_address: string
  total_price_cents: number
  client_notes: string | null
  calendar_event_ids: Record<string, string>
  client: { full_name: string | null; phone: string | null; email: string | null }
  vehicle: {
    make: string | null; model: string | null; year: number | null; color: string | null
    condition: string | null; damage_notes: string | null; repainted: boolean | null
  }
  package: string | null
  add_ons: string[]
}
type Job = { id: number; kind: string; attempts: number; payload: Record<string, unknown> | null; appointment: Appointment | null }
type Settings = {
  business_name: string; owner_phone: string | null; owner_email: string | null
  cancellation_terms: string; buffer_minutes: number
}
type Batch = { jobs: Job[]; settings: Settings; calendar: { refresh_token: string; calendar_id: string } | null }
type Result = { note?: string; eventIds?: Record<string, string> }

// ---------- Database calls (service role) ----------
async function rpc(fn: string, args: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error(`${fn} failed: ${res.status} ${await res.text()}`)
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

// ---------- Formatting ----------
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US',
  { timeZone: TIME_ZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US',
  { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' })
const fmtPrice = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const addMinutes = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * 60_000).toISOString()

// "between 10:00 AM and 11:00 AM"
export function arrivalWindow(a: Appointment): string {
  return `between ${fmtTime(a.starts_at)} and ${fmtTime(addMinutes(a.starts_at, 60))}`
}

export function jobLength(a: Appointment): string {
  const minutes = Math.round((new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()) / 60_000)
  const h = Math.floor(minutes / 60), m = minutes % 60
  return [h ? `${h} hr` : '', m ? `${m} min` : ''].filter(Boolean).join(' ') || '0 min'
}

const services = (a: Appointment) => [a.package ?? 'Detail', ...a.add_ons].join(', ')
const vehicleName = (a: Appointment) =>
  [a.vehicle.year, a.vehicle.color, a.vehicle.make, a.vehicle.model].filter(Boolean).join(' ') || 'Your vehicle'

// ---------- Emails ----------
export function buildEmail(kind: 'confirmation' | 'reminder', a: Appointment, s: Settings) {
  const date = fmtDate(a.starts_at)
  const heading = kind === 'confirmation' ? 'Your appointment is booked' : 'Reminder: your appointment is tomorrow'
  const subject = kind === 'confirmation'
    ? `Booked: ${s.business_name}, ${date}`
    : `Reminder: ${s.business_name} tomorrow, ${arrivalWindow(a)}`
  const phoneLine = s.owner_phone
    ? `Within 7 days of your appointment, please call us at <a href="tel:${escapeHtml(s.owner_phone)}">${escapeHtml(s.owner_phone)}</a> to cancel or reschedule.`
    : 'Within 7 days of your appointment, please call us to cancel or reschedule.'

  const rows: [string, string][] = [
    ['Date', date],
    ['Arrival', `We'll arrive ${arrivalWindow(a)}`],
    ['Address', a.service_address],
    ['Services', services(a)],
    ['Vehicle', vehicleName(a)],
    ['Estimated job length', jobLength(a)],
    ['Total', fmtPrice(a.total_price_cents)],
  ]

  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f4f4f4;">
<div style="max-width:560px;margin:0 auto;padding:20px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#222;background:#ffffff;">
  <h1 style="font-size:22px;margin:0 0 12px;">${escapeHtml(heading)}</h1>
  <p style="margin:0 0 16px;">Hi ${escapeHtml(a.client.full_name || 'there')},</p>
  <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 16px;">
    ${rows.map(([label, value]) => `<tr>
      <td style="padding:8px 8px 8px 0;border-bottom:1px solid #eee;color:#666;vertical-align:top;width:40%;">${escapeHtml(label)}</td>
      <td style="padding:8px 0;border-bottom:1px solid #eee;vertical-align:top;">${escapeHtml(value)}</td></tr>`).join('')}
  </table>
  <h2 style="font-size:17px;margin:20px 0 6px;">Cancellation policy</h2>
  <p style="margin:0 0 8px;">More than 7 days before your appointment, you can cancel or reschedule online from My Profile.</p>
  <p style="margin:0 0 8px;">${phoneLine}</p>
  <h2 style="font-size:17px;margin:20px 0 6px;">Terms</h2>
  <p style="margin:0 0 16px;white-space:pre-line;">${escapeHtml(s.cancellation_terms)}</p>
  <p style="margin:0;color:#666;font-size:14px;">${escapeHtml(s.business_name)}</p>
</div></body></html>`

  const text = [
    heading, '',
    ...rows.map(([label, value]) => `${label}: ${value}`), '',
    'Cancellation policy:',
    'More than 7 days before your appointment, you can cancel or reschedule online from My Profile.',
    s.owner_phone
      ? `Within 7 days, please call us at ${s.owner_phone} to cancel or reschedule.`
      : 'Within 7 days, please call us to cancel or reschedule.',
    '', 'Terms:', s.cancellation_terms, '', s.business_name,
  ].join('\n')

  return { subject, html, text }
}

async function sendEmail(to: { email: string; name?: string | null }, subject: string, html: string, text: string, s: Settings) {
  const sender = env('SENDER_EMAIL') || s.owner_email
  if (!env('BREVO_API_KEY')) throw new Error('BREVO_API_KEY secret is not set')
  if (!sender) throw new Error('Set SENDER_EMAIL (or the alert email in Business Settings)')

  const res = await fetch(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': env('BREVO_API_KEY'), 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: s.business_name, email: sender },
      to: [{ email: to.email, ...(to.name ? { name: to.name } : {}) }],
      replyTo: s.owner_email ? { email: s.owner_email } : undefined,
      subject, htmlContent: html, textContent: text,
    }),
  })
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 300)}`)
}

async function handleEmail(job: Job, s: Settings): Promise<Result> {
  const a = job.appointment
  if (!a) return { note: 'Appointment no longer exists' }
  if (job.kind === 'reminder' && !['pending', 'confirmed'].includes(a.status)) return { note: 'Appointment cancelled' }
  if (!a.client.email) return { note: 'Client has no email address' }
  const { subject, html, text } = buildEmail(job.kind as 'confirmation' | 'reminder', a, s)
  await sendEmail({ email: a.client.email, name: a.client.full_name }, subject, html, text, s)
  return {}
}

async function handleOwnerAlert(job: Job, s: Settings): Promise<Result> {
  if (!s.owner_email) return { note: 'No alert email set in Business Settings' }
  const p = job.payload ?? {}
  const what = p.failed_kind === 'calendar_sync' ? 'Google Calendar sync'
    : p.failed_kind === 'reminder' ? 'a reminder email' : 'a confirmation email'
  const subject = `Problem with ${what}`
  const text = `${what} failed 5 times and was not completed.\n\nAppointment: ${p.appointment_id ?? 'n/a'}\nError: ${p.error ?? 'unknown'}\n\nThe appointment itself is still saved. Check the Admin Dashboard.`
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;"><p>${escapeHtml(what)} failed 5 times and was not completed.</p>
<p>Appointment: ${escapeHtml(p.appointment_id ?? 'n/a')}<br>Error: ${escapeHtml(p.error ?? 'unknown')}</p>
<p>The appointment itself is still saved. Check the Admin Dashboard.</p></div>`
  await sendEmail({ email: s.owner_email }, subject, html, text, s)
  return {}
}

// ---------- Google Calendar ----------
// Fixed event ids per appointment, so retries and re-syncs update the same events
// instead of creating duplicates. Google allows the letters a-v and digits 0-9.
export function eventId(appointmentId: string, part: 'travel' | 'job' | 'buffer'): string {
  return `appt${appointmentId.replace(/-/g, '')}${{ travel: 't', job: 'j', buffer: 'b' }[part]}`
}

export function buildEvents(a: Appointment, s: Settings) {
  const client = a.client.full_name || 'Client'
  const v = a.vehicle
  const description = [
    `Client: ${client}`,
    `Phone: ${a.client.phone || 'n/a'}`,
    `Address: ${a.service_address}`,
    `Arrival window: ${arrivalWindow(a)}`,
    `Services: ${services(a)}`,
    `Vehicle: ${vehicleName(a)}`,
    `Condition: ${v.condition || 'n/a'}`,
    `Existing damage: ${v.damage_notes || 'none noted'}`,
    `Repainted: ${v.repainted ? 'yes (careful when polishing)' : 'no'}`,
    `Total: ${fmtPrice(a.total_price_cents)}`,
    a.client_notes ? `Client notes: ${a.client_notes}` : '',
  ].filter(Boolean).join('\n')

  const when = (start: string, end: string) => ({
    start: { dateTime: start, timeZone: TIME_ZONE },
    end: { dateTime: end, timeZone: TIME_ZONE },
  })

  return {
    travel: a.travel_minutes > 0 ? {
      summary: `Travel to ${client}`,
      location: a.service_address,
      description: `Drive time (${a.travel_minutes} min) before ${client}'s appointment.`,
      colorId: '8', ...when(a.blocked_from, a.starts_at),
    } : null,
    job: {
      summary: `Detail: ${client} (arrive ${arrivalWindow(a)})`,
      location: a.service_address,
      description, colorId: '9', ...when(a.starts_at, a.ends_at),
    },
    buffer: s.buffer_minutes > 0 ? {
      summary: `Buffer after ${client}`,
      description: `${s.buffer_minutes} min buffer between jobs (set in Business Settings).`,
      colorId: '8', ...when(a.ends_at, addMinutes(a.ends_at, s.buffer_minutes)),
    } : null,
  }
}

async function googleAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'),
      refresh_token: refreshToken, grant_type: 'refresh_token',
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (data.error === 'invalid_grant') {
      throw new Error('Google connection expired or was removed. Reconnect Google Calendar in the Admin Dashboard.')
    }
    throw new Error(`Google token ${res.status}: ${JSON.stringify(data).slice(0, 200)}`)
  }
  return data.access_token
}

async function calendarRequest(token: string, method: string, path: string, body?: unknown) {
  return await fetch(`${GOOGLE_CALENDAR_API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function handleCalendar(job: Job, s: Settings, batch: Batch, getToken: () => Promise<string>): Promise<Result> {
  const a = job.appointment
  if (!a) return { note: 'Appointment no longer exists' }
  if (!batch.calendar) return { note: 'Google Calendar not connected' }

  const token = await getToken()
  const cal = `/calendars/${encodeURIComponent(batch.calendar.calendar_id)}/events`
  const active = ['pending', 'confirmed'].includes(a.status)
  const events = buildEvents(a, s)
  const saved: Record<string, string> = {}

  for (const part of ['travel', 'job', 'buffer'] as const) {
    const id = eventId(a.id, part)
    const body = events[part]

    if (!active || !body) {
      // Cancelled (or no travel/buffer): remove the event if it exists
      const res = await calendarRequest(token, 'DELETE', `${cal}/${id}`)
      if (!res.ok && res.status !== 404 && res.status !== 410) {
        throw new Error(`Calendar delete ${part} ${res.status}: ${(await res.text()).slice(0, 200)}`)
      }
      continue
    }

    // Update the event if it exists (this also brings back a deleted one), otherwise create it
    let res = await calendarRequest(token, 'PUT', `${cal}/${id}`, { ...body, status: 'confirmed' })
    if (res.status === 404) {
      res = await calendarRequest(token, 'POST', cal, { ...body, id })
    }
    if (!res.ok) throw new Error(`Calendar ${part} ${res.status}: ${(await res.text()).slice(0, 200)}`)
    saved[part] = id
  }
  return { eventIds: saved }
}

// ---------- Main ----------
Deno.serve(async (req) => {
  if (!env('CRON_SECRET') || req.headers.get('x-cron-secret') !== env('CRON_SECRET')) {
    return new Response('Unauthorized', { status: 401 })
  }

  const batch: Batch = await rpc('claim_notification_jobs', { p_limit: 20 })
  let cachedToken: string | null = null
  const getToken = async () => (cachedToken ??= await googleAccessToken(batch.calendar!.refresh_token))

  const summary: Record<string, number> = { sent: 0, skipped: 0, failed: 0 }
  for (const job of batch.jobs) {
    try {
      const result = job.kind === 'calendar_sync' ? await handleCalendar(job, batch.settings, batch, getToken)
        : job.kind === 'owner_alert' ? await handleOwnerAlert(job, batch.settings)
        : await handleEmail(job, batch.settings)
      await rpc('finish_notification_job', {
        p_job_id: job.id, p_ok: true, p_note: result.note ?? null, p_calendar_event_ids: result.eventIds ?? null,
      })
      summary[result.note ? 'skipped' : 'sent']++
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`Job ${job.id} (${job.kind}) failed:`, message)
      await rpc('finish_notification_job', { p_job_id: job.id, p_ok: false, p_note: message })
      summary.failed++
    }
  }

  return new Response(JSON.stringify({ processed: batch.jobs.length, ...summary }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
