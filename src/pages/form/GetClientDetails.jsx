import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../lib/useAuth'
import SiteLayout from '../../components/SiteLayout'

// US 1: Update and store client information


// Loads everything this page shows. The database only returns this client's rows.
async function fetchMyData(userId) {
  const [profileResult] = await Promise.all([
    supabase.from('profiles').select('full_name, phone, email').eq('id', userId).single()
    ])

  if (profileResult.error) {
    return { error: true }
  }

  return { profile: profileResult.data }
}

function GetClientDetails({ navigate }) {
  const { user, refreshProfile, signOut } = useAuth()

  // Saved info form, filled in from the profile when the page loads
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // bump to reload the data

  useEffect(() => {
    let ignore = false
    fetchMyData(user.id).then((result) => {
      if (ignore) return
      if (result.error) {
        setLoadError('Could not load your saved info. Please refresh the page.')
        return
      }
      setFullName(result.profile.full_name ?? '')
      setPhone(result.profile.phone ?? '')
      setEmail(result.profile.email ?? '')
    })
    return () => { ignore = true }
  }, [user.id, reloadKey])

  async function saveInfo(event) {
  event.preventDefault()
  const newName = fullName.trim()
  const newPhone = phone.trim()
  const newEmail = email.trim()

  if (!newName) {
    setInfoMessage('Please enter your name.')
    return
  }
  if (!newPhone) {
    setInfoMessage('Please enter your phone number.')
    return
  }
  if (!newEmail) {
    setInfoMessage('Please enter your email address.')
    return
  }
  
  // 1. Name and phone go in the profiles table.
  //    .select() returns the updated rows, so a silent RLS block shows up as an empty list.
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: newName, phone: newPhone })
    .eq('id', user.id)
    .select()

  if (error || !data || data.length === 0) {
    setInfoMessage('Could not save. Please try again.')
    return
  }

  // 2. The email is the sign-in email, so it changes through Supabase Auth.
  if (newEmail.toLowerCase() !== user.email.toLowerCase()) {
    const { error: authError } = await supabase.auth.updateUser({ email: newEmail })
    if (authError) {
      setInfoMessage(`Could not change email: ${authError.message}`)
      return
    }
    setInfoMessage('Saved! Check your email to confirm the new address.')
  } else {
    setInfoMessage('Saved!')
  }

  refreshProfile()
}

  return (
    <SiteLayout navigate={navigate}>
    <div className="page">
      <div className="container">
      <h1>Personal Information</h1>
      <p>Signed in as {user.email}</p>
      {loadError && <p role="alert">{loadError}</p>}
      </div>

      <form onSubmit={saveInfo} style={{ maxWidth: '360px' }}>
        <div className="container">
        <label htmlFor="profile-name">Full name</label><br />
        <input id="profile-name" type="text" style={{ width: '100%' }}
          value={fullName} onChange={(e) => { setFullName(e.target.value); setInfoMessage('') }} />
        <br /><br />
        <label htmlFor="profile-phone">Phone (xxx-xxx-xxxx)</label><br />
        <input id="profile-phone" type="tel" pattern="[0-9]{3}-[0-9]{3}-[0-9]{4}" style={{ width: '100%' }}
          value={phone} onChange={(e) => { setPhone(e.target.value); setInfoMessage('') }} />
        <br /><br />
        <label htmlFor="profile-email">Email Address</label><br />
        <input id="profile-email" type="email" style={{ width: '100%' }}
          value={email} onChange={(e) => { setEmail(e.target.value); setInfoMessage('') }} />
        <br /><br />
        </div>
        <div className="container">
        <button type="submit">Save</button>
        {infoMessage && <span role="status"> {infoMessage}</span>}
        </div>
        
      </form>

      <div className="container">
        <button onClick={() => navigate('navigate_to')}>Back to Navigation</button>{' '}
        <button className="styled" onClick={() => navigate('form_getcardetails')}> Continue</button>
      </div>
    </div>
    </SiteLayout>
  )
}

export default GetClientDetails