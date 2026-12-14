import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { getBookingDraft, saveBookingDraft } from '../../lib/bookingDraft'
import { getJobMinutes } from '../../lib/jobTime'
import { getTravelTime } from '../../lib/travelTime'
import { loadSchedule, loadBookingWindow, findOpenSlots } from '../../lib/timeSlots'
import { useAuth } from '../../lib/useAuth'
import BookingPage from '../../components/BookingPage'
import JobTicket from '../../components/JobTicket'
import AddressInput from '../../components/AddressInput'
import DatePicker from '../../components/DatePicker'

function SelectDate({ navigate }) {
  const { user } = useAuth()
  const userId = user?.id
  const [draft] = useState(getBookingDraft)
  const [packages, setPackages] = useState([])
  const [addOns, setAddOns] = useState([])
  const [servicesLoaded, setServicesLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')

  // Choices from the Select Package page
  const packageId = draft.packageId
  const addOnIds = draft.addOnIds

  const [address, setAddress] = useState(draft.serviceAddress)
  const [travelMinutes, setTravelMinutes] = useState(draft.travelMinutes)
  const [travelError, setTravelError] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const latestAddress = useRef(draft.serviceAddress) // what is in the address box right now

  // US 6 (#7): working hours + busy times, and the chosen slot
  const [schedule, setSchedule] = useState(null)
  const [scheduleError, setScheduleError] = useState('')
  const [startsAt, setStartsAt] = useState(draft.startsAt)

  // Working hours and bookings can only be read when signed in.
  // The owner sets how far ahead clients can book (Business Settings).
  useEffect(() => {
    if (!userId) return
    loadBookingWindow()
      .then((daysAhead) => loadSchedule(daysAhead).then((loaded) => setSchedule({ ...loaded, daysAhead })))
      .catch(() => setScheduleError('Available times could not be loaded. Please refresh the page.'))
  }, [userId])

  // Load packages and add-ons with their durations
  useEffect(() => {
    async function loadServices() {
      const [packageResult, addOnResult] = await Promise.all([
        supabase.from('packages').select('id, name, price_cents, duration_minutes').eq('is_active', true).order('price_cents'),
        supabase.from('add_ons').select('id, name, price_cents, duration_minutes').eq('is_active', true).order('price_cents')
      ])
      if (packageResult.error || addOnResult.error) {
        setLoadError('Services could not be loaded. Please refresh the page.')
        return
      }
      setPackages(packageResult.data)
      setAddOns(addOnResult.data)
      setServicesLoaded(true)
    }
    loadServices()
  }, [])

  const selectedPackage = packages.find((p) => p.id === packageId)
  const selectedAddOns = addOns.filter((a) => addOnIds.includes(a.id))
  const jobMinutes = getJobMinutes(selectedPackage, selectedAddOns)

  // Slots are worked out again every time the job or travel time changes
  const canShowSlots = schedule && selectedPackage && travelMinutes !== null
  const openDays = canShowSlots ? findOpenSlots(schedule, jobMinutes, travelMinutes, schedule.daysAhead) : []
  // Forget the chosen time if it no longer fits (for example a bigger package was picked)
  const slotStillOpen = openDays.some((d) => d.slots.some((s) => s.toISOString() === startsAt))
  const chosenSlot = slotStillOpen ? startsAt : null

  function handleAddressChange(text) {
    setAddress(text)
    latestAddress.current = text
    setTravelMinutes(null) // the old travel time no longer matches
    setTravelError('')
    setError('')
    setChecking(false) // a check that is still running is for the old address
  }

  // Picked from the suggestions: fill it in and check it right away
  function handleAddressPick(picked) {
    handleAddressChange(picked)
    checkAddress(picked)
  }

  async function checkAddress(typed) {
    setChecking(true)
    setTravelError('')
    setError('') // the old "check address" message no longer applies
    const result = await getTravelTime(typed)
    if (latestAddress.current !== typed) return // the address was changed while we were looking it up
    setChecking(false)
    if (result.error) {
      setTravelMinutes(null)
      setTravelError(result.error)
      return
    }
    setTravelMinutes(result.minutes)
    setAddress(result.address)
    latestAddress.current = result.address
    saveBookingDraft({ serviceAddress: result.address, travelMinutes: result.minutes })
  }

  function handleContinue() {
    if (!selectedPackage) {
      setError('Please choose a package first.')
      return
    }
    if (travelMinutes === null) {
      // If the address was already rejected, that message is on screen; don't show a second one
      if (!travelError) setError('Please enter your address and press "Check address".')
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
    <BookingPage
      navigate={navigate}
      page="form_selectdate"
      title="Where and when?"
      intro="Give us the address first. Then you'll see the times we can be there."
      ticket={
        <JobTicket
          selectedPackage={selectedPackage}
          selectedAddOns={selectedAddOns}
          address={travelMinutes !== null ? address : ''}
          startsAt={chosenSlot}
        />
      }
      actions={
        <>
          <button onClick={() => navigate('form_selectpackage')}>Back</button>
          <button className="primary" onClick={handleContinue}>Continue</button>
        </>
      }
    >
      {loadError && <p role="alert">{loadError}</p>}

      {/* Opened without choosing a package first (e.g. a new tab), or it was removed from the menu */}
      {servicesLoaded && !selectedPackage && (
        <section className="panel">
          <h2>Choose a package first</h2>
          <p>We need to know how long the job takes before we can show you times.</p>
          <button className="primary" onClick={() => navigate('form_selectpackage')}>Choose a package</button>
        </section>
      )}

      {/* US 4 (#6): drive time to the job. Used to work out the open times and shown to the
          owner on Upcoming Jobs, but not to the client. */}
      <section className="panel">
        <h2>Address</h2>
        <form onSubmit={(event) => { event.preventDefault(); checkAddress(address) }}>
          <div className="field">
            <label htmlFor="service-address">Where will the car be during the detail?</label>
            <div className="input-with-button">
              <AddressInput
                id="service-address"
                value={address}
                onChange={handleAddressChange}
                onPick={handleAddressPick}
              />
              <button type="submit" disabled={checking}>
                {checking ? 'Checking...' : 'Check address'}
              </button>
            </div>
          </div>
        </form>
        {travelError && <p role="alert">{travelError}</p>}
        {travelMinutes !== null && (
          <p className="notice">Good news, we can come to you.</p>
        )}
      </section>

      {/* US 6 (#7): only times that fit the job (US 3) and the drive */}
      <section className="panel">
        <h2>Day and time</h2>
        {scheduleError ? (
          <p role="alert">{scheduleError}</p>
        ) : !schedule ? (
          <p className="muted">Loading available times...</p>
        ) : !canShowSlots ? (
          <p className="muted">
            {selectedPackage ? 'Check your address to see the open times.' : 'Open times show up here.'}
          </p>
        ) : openDays.length === 0 ? (
          <p>Sorry, there are no open times in the next {schedule.daysAhead} days for this job. Please call us and we'll fit you in.</p>
        ) : (
          <DatePicker
            openDays={openDays}
            chosenSlot={chosenSlot}
            onPickSlot={(value) => { setStartsAt(value); setError('') }}
            daysAhead={schedule.daysAhead}
            jobMinutes={jobMinutes}
          />
        )}
      </section>

      {error && <p role="alert">{error}</p>}
    </BookingPage>
  )
}

export default SelectDate
