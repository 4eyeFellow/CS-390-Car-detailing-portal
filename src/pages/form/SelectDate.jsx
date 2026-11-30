import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { getBookingDraft, saveBookingDraft } from '../../lib/bookingDraft'
import { getJobMinutes, formatDuration } from '../../lib/jobTime'
import { getTravelTime } from '../../lib/travelTime'
import { loadSchedule, findOpenSlots, formatSlotTime } from '../../lib/timeSlots'
import { useAuth } from '../../lib/useAuth'
import SiteLayout from '../../components/SiteLayout'

function SelectDate({ navigate }) {
  const { user } = useAuth()
  const [draft] = useState(getBookingDraft)
  const [packages, setPackages] = useState([])
  const [addOns, setAddOns] = useState([])
  const [loadError, setLoadError] = useState('')

  // Choices from the Select Package page (or the temporary picker below)
  const [packageId, setPackageId] = useState(draft.packageId)
  const [addOnIds, setAddOnIds] = useState(draft.addOnIds)

  const [address, setAddress] = useState(draft.serviceAddress)
  const [travelMinutes, setTravelMinutes] = useState(draft.travelMinutes)
  const [travelError, setTravelError] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')

  // US 6 (#7): working hours + busy times, and the chosen slot
  const [schedule, setSchedule] = useState(null)
  const [scheduleError, setScheduleError] = useState('')
  const [chosenDay, setChosenDay] = useState(null)
  const [startsAt, setStartsAt] = useState(draft.startsAt)

  // Working hours and bookings can only be read when signed in
  useEffect(() => {
    if (!user) return
    loadSchedule()
      .then(setSchedule)
      .catch(() => setScheduleError('Available times could not be loaded. Please refresh the page.'))
  }, [user])

  // Load packages and add-ons with their durations
  useEffect(() => {
    async function loadServices() {
      const [packageResult, addOnResult] = await Promise.all([
        supabase.from('packages').select('id, name, duration_minutes').eq('is_active', true).order('price_cents'),
        supabase.from('add_ons').select('id, name, duration_minutes').eq('is_active', true).order('price_cents')
      ])
      if (packageResult.error || addOnResult.error) {
        setLoadError('Services could not be loaded. Please refresh the page.')
        return
      }
      setPackages(packageResult.data)
      setAddOns(addOnResult.data)
    }
    loadServices()
  }, [])

  const selectedPackage = packages.find((p) => p.id === packageId)
  const selectedAddOns = addOns.filter((a) => addOnIds.includes(a.id))
  const jobMinutes = getJobMinutes(selectedPackage, selectedAddOns)

  // Slots are worked out again every time the job or travel time changes
  const canShowSlots = schedule && selectedPackage && travelMinutes !== null
  const openDays = canShowSlots ? findOpenSlots(schedule, jobMinutes, travelMinutes) : []
  // The day the client clicked, else the day of their saved time (when coming back to this page), else the first day
  const shownDay = openDays.find((d) => d.date === chosenDay)
    ?? openDays.find((d) => d.slots.some((s) => s.toISOString() === startsAt))
    ?? openDays[0]
  // Forget the chosen time if it no longer fits (for example a bigger package was picked)
  const slotStillOpen = openDays.some((d) => d.slots.some((s) => s.toISOString() === startsAt))
  const chosenSlot = slotStillOpen ? startsAt : null

  function handlePackageChange(event) {
    setPackageId(event.target.value || null)
    setError('')
  }

  function handleAddOnChange(id, checked) {
    setAddOnIds(checked ? [...addOnIds, id] : addOnIds.filter((a) => a !== id))
  }

  function handleAddressChange(event) {
    setAddress(event.target.value)
    setTravelMinutes(null) // the old travel time no longer matches
    setTravelError('')
  }

  async function handleCheckTravel() {
    setChecking(true)
    setTravelError('')
    setError('') // the old "calculate the travel time" message no longer applies
    const result = await getTravelTime(address)
    setChecking(false)
    if (result.error) {
      setTravelMinutes(null)
      setTravelError(result.error)
      return
    }
    setTravelMinutes(result.minutes)
  }

  function handleContinue() {
    if (!selectedPackage) {
      setError('Please choose a package first.')
      return
    }
    if (travelMinutes === null) {
      setError('Please enter your address and calculate the travel time.')
      return
    }
    if (!chosenSlot) {
      setError('Please choose a date and time.')
      return
    }
    saveBookingDraft({ packageId, addOnIds, serviceAddress: address.trim(), travelMinutes, startsAt: chosenSlot })
    navigate('form_reviewsubmit')
  }

  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <h1>Select Date</h1>
        {loadError && <p role="alert">{loadError}</p>}

        {/* Temporary picker until the Select Package page saves the choice with saveBookingDraft() */}
        {!draft.packageId && (
          <>
            <h2>Package (temporary)</h2>
            <p>Pick here until the Select Package page is finished.</p>
            <select value={packageId ?? ''} onChange={handlePackageChange}>
              <option value="">Choose a package</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {addOns.map((a) => (
              <label key={a.id} style={{ display: 'block', marginTop: '10px' }}>
                <input
                  type="checkbox"
                  checked={addOnIds.includes(a.id)}
                  onChange={(event) => handleAddOnChange(a.id, event.target.checked)}
                />
                {' '}{a.name}
              </label>
            ))}
          </>
        )}

        {/* US 3 (#5): how long the job takes */}
        <h2>Estimated Job Time</h2>
        {selectedPackage ? (
          <>
            <p>
              {selectedPackage.name} ({formatDuration(selectedPackage.duration_minutes)})
              {selectedAddOns.map((a) => (
                <span key={a.id}><br />+ {a.name} ({formatDuration(a.duration_minutes)})</span>
              ))}
            </p>
            <p><strong>Your job will take about {formatDuration(jobMinutes)}.</strong></p>
          </>
        ) : (
          <p>Choose a package to see how long your job will take.</p>
        )}

        {/* US 4 (#6): drive time to the job */}
        <h2>Job Address</h2>
        <label htmlFor="service-address">Where will the car be during the detail?</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', margin: '0.4em 0 1em' }}>
          <input
            id="service-address"
            type="text"
            style={{ flex: '1 1 260px', maxWidth: '480px' }}
            placeholder="Street, city, state"
            value={address}
            onChange={handleAddressChange}
          />
          <button onClick={handleCheckTravel} disabled={checking}>
            {checking ? 'Calculating...' : 'Calculate Travel Time'}
          </button>
        </div>
        {travelError && <p role="alert">{travelError}</p>}
        {travelMinutes !== null && <p>Travel time to you: about {formatDuration(travelMinutes)}.</p>}

        {selectedPackage && travelMinutes !== null && (
          <p>
            <strong>Total time we save on the schedule: {formatDuration(jobMinutes + travelMinutes)}</strong>
            {' '}(travel + job)
          </p>
        )}

        {/* US 6 (#7): only times that fit the job and the drive */}
        <h2>Date & Time</h2>
        {!user ? (
          <p>
            Please sign in to see available times.
            <br />
            <button style={{ marginTop: '0.75em' }} onClick={() => navigate('sign_in')}>Sign In</button>
          </p>
        ) : scheduleError ? (
          <p role="alert">{scheduleError}</p>
        ) : !schedule ? (
          <p>Loading available times...</p>
        ) : !canShowSlots ? (
          <p>Choose a package and calculate the travel time to see available times.</p>
        ) : openDays.length === 0 ? (
          <p>Sorry, there are no open times in the next two weeks for this job.</p>
        ) : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {openDays.map((d) => (
                <button
                  key={d.date}
                  onClick={() => setChosenDay(d.date)}
                  className={d === shownDay ? 'selected' : undefined}
                >
                  {d.date}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '15px' }}>
              {shownDay.slots.map((slot) => {
                const value = slot.toISOString()
                return (
                  <label key={value} style={{ cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="time-slot"
                      checked={chosenSlot === value}
                      onChange={() => { setStartsAt(value); setError('') }}
                    />
                    {' '}{formatSlotTime(slot)}
                  </label>
                )
              })}
            </div>
          </>
        )}

        {error && <p role="alert">{error}</p>}

        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button onClick={() => navigate('navigate_to')}>
            Back to Navigation
          </button>
          <button className="primary" onClick={handleContinue}>
            Continue
          </button>
        </div>
      </div>
    </SiteLayout>
  )
}

export default SelectDate
