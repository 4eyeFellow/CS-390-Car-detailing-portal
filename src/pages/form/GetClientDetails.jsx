import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../lib/useAuth'
import { formatPhone } from '../../lib/format'
import BookingPage from '../../components/BookingPage'

// US 1: Update and store client information

function GetClientDetails({ navigate }) {
  const { user, refreshProfile } = useAuth()

  // Saved info form, filled in from the profile when the page loads
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [emailToConfirm, setEmailToConfirm] = useState('') // new address waiting for the confirmation link

  useEffect(() => {
    let ignore = false
    // The database only returns this client's row
    supabase.from('profiles').select('full_name, phone, email').eq('id', user.id).single().then((result) => {
      if (ignore) return
      if (result.error) {
        setLoadError('Could not load your saved info. Please refresh the page.')
        return
      }
      setFullName(result.data.full_name ?? '')
      setPhone(formatPhone(result.data.phone ?? ''))
      setEmail(result.data.email ?? '')
    })
    return () => { ignore = true }
  }, [user.id])

  function showMessage(text, error = false) {
    setInfoMessage(text)
    setIsError(error)
  }

  // Saves the form. Returns 'saved', 'check_email' (email was changed) or 'error'.
  async function saveInfo() {
    const newName = fullName.trim()
    const newPhone = phone.trim()
    const newEmail = email.trim()

    if (!newName) {
      showMessage('Please enter your name.', true)
      return 'error'
    }
    if (!newPhone) {
      showMessage('Please enter your phone number.', true)
      return 'error'
    }
    if (!newEmail) {
      showMessage('Please enter your email address.', true)
      return 'error'
    }

    // 1. Name and phone go in the profiles table.
    //    .select() returns the updated rows, so a silent RLS block shows up as an empty list.
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: newName, phone: newPhone })
      .eq('id', user.id)
      .select()

    if (error || !data || data.length === 0) {
      showMessage('Could not save. Please try again.', true)
      return 'error'
    }
    refreshProfile()

    // 2. The email is the sign-in email, so it changes through Supabase Auth.
    const emailChanged = newEmail.toLowerCase() !== (user.email ?? '').toLowerCase()
    if (emailChanged && newEmail !== emailToConfirm) {
      const { error: authError } = await supabase.auth.updateUser({ email: newEmail })
      if (authError) {
        showMessage(`Could not change email: ${authError.message}`, true)
        return 'error'
      }
      setEmailToConfirm(newEmail)
      showMessage('Saved! Check your email to confirm the new address.')
      return 'check_email'
    }

    showMessage('Saved!')
    return 'saved'
  }

  // Both buttons save. "Continue" also opens the next step.
  async function handleSubmit(event) {
    event.preventDefault()
    const goOn = event.nativeEvent.submitter?.value === 'continue'
    setSaving(true)
    const result = await saveInfo()
    setSaving(false)
    // After an email change, stay here once so they can read the message
    if (goOn && result === 'saved') navigate('form_getcardetails')
  }

  return (
    <BookingPage
      navigate={navigate}
      page="form_getclientdetails"
      title="Your details"
      intro="So we know who to ask for, and how to reach you on the day."
      actions={
        <>
          <button type="button" onClick={() => navigate('navigate_to')}>Back to Home</button>
          <button type="submit" form="client-details" value="continue" className="primary" disabled={saving}>
            Continue
          </button>
        </>
      }
    >
      {loadError && <p role="alert">{loadError}</p>}

      <form id="client-details" className="panel" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="profile-name">Full name</label>
          <input id="profile-name" type="text" autoComplete="name"
            value={fullName} onChange={(e) => { setFullName(e.target.value); setInfoMessage('') }} />
        </div>
        <div className="field">
          <label htmlFor="profile-phone">Phone (xxx-xxx-xxxx)</label>
          <input id="profile-phone" type="tel" autoComplete="tel"
            pattern="[0-9]{3}-[0-9]{3}-[0-9]{4}" title="10 digits, like 812-555-0101"
            value={phone} onChange={(e) => { setPhone(formatPhone(e.target.value)); setInfoMessage('') }} />
        </div>
        <div className="field">
          <label htmlFor="profile-email">Email Address</label>
          <input id="profile-email" type="email" autoComplete="email"
            value={email} onChange={(e) => { setEmail(e.target.value); setInfoMessage('') }} />
        </div>
        <button type="submit" value="save" disabled={saving}>Save</button>
        {infoMessage && <p role="status" className={isError ? 'notice error' : 'notice'}>{infoMessage}</p>}
      </form>
    </BookingPage>
  )
}

export default GetClientDetails
