// google-oauth: connects the owner's Google Calendar (one time).
//
//   1. Dashboard "Connect Google Calendar" -> POST here with the owner's login.
//      We ask the database for a one-time code (it checks the caller is the owner)
//      and answer with Google's sign-in address.
//   2. The owner signs in to Google and allows calendar access.
//   3. Google sends the browser back here (GET ?code=...&state=...). We trade the code
//      for a long-lived refresh token, save it in the database, and send the owner back
//      to the dashboard.
//
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (Google Cloud > Credentials).
// In Google Cloud, the authorized redirect URI must be exactly:
//   https://<project-ref>.supabase.co/functions/v1/google-oauth
// Deploy with "Enforce JWT verification" turned OFF (Google's redirect has no login token;
// step 1 still checks the owner through the database).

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
const ANON_KEY = projectKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS')
const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/google-oauth`
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = env('GOOGLE_TOKEN_URL') || 'https://oauth2.googleapis.com/token'
const SCOPES = 'openid email https://www.googleapis.com/auth/calendar.events'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function rpc(fn: string, args: Record<string, unknown>, authorization: string, apikey: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey, Authorization: authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(JSON.parse(text || '{}').message || `${fn} failed (${res.status})`)
  return text ? JSON.parse(text) : null
}
const serviceRpc = (fn: string, args: Record<string, unknown>) =>
  rpc(fn, args, `Bearer ${SERVICE_KEY}`, SERVICE_KEY)

function backTo(returnTo: string, result: string) {
  const url = new URL(returnTo)
  url.searchParams.set('calendar', result)
  return Response.redirect(url.toString(), 302)
}

// The email of the Google account, from the id_token Google just sent us over HTTPS
function emailFromIdToken(idToken: string | undefined): string | null {
  try {
    const payload = idToken!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).email ?? null
  } catch {
    return null
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  // Step 1: the dashboard asks for Google's sign-in address
  if (req.method === 'POST') {
    try {
      const { return_to } = await req.json()
      const authorization = req.headers.get('Authorization') ?? ''
      // Runs as the signed-in user: the database refuses anyone but the owner
      const state = await rpc('create_calendar_connect_state', { p_return_to: return_to },
        authorization, req.headers.get('apikey') || ANON_KEY)

      const url = new URL(GOOGLE_AUTH_URL)
      url.search = new URLSearchParams({
        client_id: env('GOOGLE_CLIENT_ID'),
        redirect_uri: REDIRECT_URI,
        response_type: 'code',
        scope: SCOPES,
        access_type: 'offline', // gives us a refresh token
        prompt: 'consent',      // always ask, so Google always sends the refresh token
        state,
      }).toString()
      return json({ url: url.toString() })
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  }

  // Step 3: Google sends the owner back here
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams
    const state = params.get('state')
    if (!state) return new Response('Missing state', { status: 400 })

    const returnTo: string | null = await serviceRpc('consume_calendar_connect_state', { p_state: state })
    if (!returnTo) return new Response('This link has expired. Go back to the dashboard and try again.', { status: 400 })

    if (params.get('error') || !params.get('code')) return backTo(returnTo, 'denied')

    try {
      const res = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: params.get('code')!,
          client_id: env('GOOGLE_CLIENT_ID'),
          client_secret: env('GOOGLE_CLIENT_SECRET'),
          redirect_uri: REDIRECT_URI,
          grant_type: 'authorization_code',
        }),
      })
      const tokens = await res.json()
      if (!res.ok || !tokens.refresh_token) {
        console.error('Google token exchange failed:', JSON.stringify(tokens).slice(0, 300))
        return backTo(returnTo, 'error')
      }
      await serviceRpc('save_google_calendar', {
        p_refresh_token: tokens.refresh_token,
        p_account_email: emailFromIdToken(tokens.id_token),
      })
      return backTo(returnTo, 'connected')
    } catch (error) {
      console.error('Google connect failed:', error)
      return backTo(returnTo, 'error')
    }
  }

  return new Response('Method not allowed', { status: 405 })
})
