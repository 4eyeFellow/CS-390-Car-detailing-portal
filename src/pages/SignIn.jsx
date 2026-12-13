import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/useAuth'
import { formatPhone } from '../lib/format'
import SiteLayout from '../components/SiteLayout'

// US 13: sign up and log in with email + password (Supabase Auth).
// Passwords are hashed and stored by Supabase; we never see or save them.
// New accounts automatically get a 'client' profile (database trigger).

const MIN_PASSWORD_LENGTH = 8

// Turn Supabase error messages into friendlier ones
function friendlyError(message) {
  if (message.includes('Invalid login credentials')) return 'Wrong email or password.'
  if (message.includes('Email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.'
  if (message.includes('already registered')) return 'An account with that email already exists. Try signing in.'
  if (message.toLowerCase().includes('rate limit')) return 'Too many attempts. Please wait a few minutes and try again.'
  return message
}

// redirected: they opened another page and had to sign in first (see App.jsx).
// That page then shows by itself as soon as they're signed in.
function SignIn({ navigate, redirected }) {
  const { user, profile, isStaff, signOut } = useAuth()

  const [mode, setMode] = useState('sign_in') // 'sign_in' or 'sign_up'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('') // errors
  const [notice, setNotice] = useState('') // good news, e.g. "Account created!"
  const [busy, setBusy] = useState(false)

  function switchMode(newMode) {
    setMode(newMode)
    setMessage('')
    setNotice('')
  }

  // After signing in: staff go to the dashboard, clients to their profile
  async function goToHome(userId) {
    if (redirected) return
    const { data } = await supabase.from('profiles').select('role').eq('id', userId).single()
    const staff = data?.role === 'owner' || data?.role === 'employee'
    navigate(staff ? 'admin_dashboard' : 'my_profile')
  }

  async function handleSignIn(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setMessage('Please enter your email and password.')
      return
    }

    setBusy(true)
    setMessage('')
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setBusy(false)

    if (error) {
      setMessage(friendlyError(error.message))
      return
    }
    await goToHome(data.user.id)
  }

  async function handleSignUp(event) {
    event.preventDefault()
    if (!fullName.trim() || !email.trim() || !password) {
      setMessage('Please fill in your name, email and password.')
      return
    }
    if (phone && phone.length !== 12) {
      setMessage('Please enter a 10 digit phone number, or leave it empty.')
      return
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    if (password !== confirmPassword) {
      setMessage('Passwords do not match.')
      return
    }

    setBusy(true)
    setMessage('')
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Saved into the new profile by the database trigger
        data: { full_name: fullName.trim(), phone: phone.trim() },
        // Where the confirmation email link sends people back to
        emailRedirectTo: window.location.origin,
      },
    })
    setBusy(false)

    if (error) {
      setMessage(friendlyError(error.message))
      return
    }

    // Supabase doesn't report an email that is already used, it returns an account without identities
    if (!data.session && data.user?.identities?.length === 0) {
      setMessage(friendlyError('already registered'))
      return
    }

    if (data.session) {
      // Email confirmation is off: they're signed in right away
      if (!redirected) navigate('my_profile')
    } else {
      setMode('sign_in')
      setPassword('')
      setConfirmPassword('')
      setNotice('Account created! Check your email for a confirmation link, then sign in.')
    }
  }

  // Already signed in
  if (user) {
    return (
      <SiteLayout navigate={navigate}>
        <div className="page narrow">
          <h1>Signed In</h1>
          <p className="lead">You are signed in as <strong>{profile?.full_name || user.email}</strong>.</p>
          <div className="actions">
            <button className="primary" onClick={() => navigate(isStaff ? 'admin_dashboard' : 'my_profile')}>
              Continue
            </button>
            <button onClick={signOut}>Sign Out</button>
          </div>
        </div>
      </SiteLayout>
    )
  }

  const signingUp = mode === 'sign_up'

  return (
    <SiteLayout navigate={navigate}>
      <div className="page narrow">
        <h1>{signingUp ? 'Create Account' : 'Sign In'}</h1>
        <p className="lead">
          {signingUp
            ? 'One account for booking, your cars and your appointments.'
            : 'Sign in to book a detail or see your appointments.'}
        </p>

        <form className="panel" onSubmit={signingUp ? handleSignUp : handleSignIn}>
          {notice && <p className="notice" role="status">{notice}</p>}

          {signingUp && (
            <>
              <div className="field">
                <label htmlFor="full-name">Full name</label>
                <input id="full-name" type="text" autoComplete="name"
                  value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="phone">Phone (optional)</label>
                <input id="phone" type="tel" autoComplete="tel" placeholder="812-555-0101"
                  value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} />
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" aria-describedby={signingUp ? 'password-hint' : undefined}
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)} />
            {signingUp && (
              <span id="password-hint" className="field-hint">At least {MIN_PASSWORD_LENGTH} characters</span>
            )}
          </div>

          {signingUp && (
            <div className="field">
              <label htmlFor="confirm-password">Confirm password</label>
              <input id="confirm-password" type="password" autoComplete="new-password"
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          )}

          {message && <p role="alert">{message}</p>}

          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Please wait...' : signingUp ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <p>
          {signingUp ? 'Already have an account? ' : 'New here? '}
          <button className="link" onClick={() => switchMode(signingUp ? 'sign_in' : 'sign_up')}>
            {signingUp ? 'Sign in instead' : 'Create an account'}
          </button>
        </p>
      </div>
    </SiteLayout>
  )
}

export default SignIn
