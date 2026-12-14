import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime, vehicleLabel } from '../../lib/format'
import { clearBookingDraft, getBookingDraft, saveBookingDraft } from '../../lib/bookingDraft'
import BookingPage from '../../components/BookingPage'
import JobTicket from '../../components/JobTicket'

// US 8 (#11): check everything, then send the booking.
// The database function book_appointment() checks the car, the price, the working hours
// and double bookings again, so nothing from the browser is trusted.

// The first step that isn't finished yet, or null when the booking is complete
function missingStep(draft) {
  if (!draft.vehicleId) return ['form_getcardetails', 'Add your car']
  if (!draft.packageId) return ['form_selectpackage', 'Choose a package']
  if (!draft.serviceAddress || draft.travelMinutes === null || !draft.startsAt) return ['form_selectdate', 'Pick a time']
  return null
}

function ReviewSubmit({ navigate }) {
  const [draft] = useState(getBookingDraft)
  const missing = missingStep(draft)

  const [details, setDetails] = useState(null) // null while loading
  const [loadError, setLoadError] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  // Names and prices of the things in the draft
  useEffect(() => {
    if (missingStep(draft)) return
    let ignore = false
    Promise.all([
      supabase.from('vehicles').select('make, model, year, color, condition, damage_notes').eq('id', draft.vehicleId).single(),
      supabase.from('packages').select('id, name, price_cents, duration_minutes').eq('id', draft.packageId).single(),
      supabase.from('add_ons').select('id, name, price_cents, duration_minutes').in('id', draft.addOnIds),
      supabase.from('business_settings').select('cancellation_terms').eq('id', 1).single()
    ]).then(([vehicle, selectedPackage, addOns, settings]) => {
      if (ignore) return
      if (vehicle.error || selectedPackage.error || addOns.error) {
        setLoadError('Your booking could not be loaded. Please refresh the page.')
        return
      }
      setDetails({
        vehicle: vehicle.data,
        selectedPackage: selectedPackage.data,
        addOns: addOns.data,
        terms: settings.data?.cancellation_terms // nice to have, so an error here is fine
      })
    })
    return () => { ignore = true }
  }, [draft])

  async function handleSubmit() {
    setSending(true)
    setError('')
    const { data: appointmentId, error: bookError } = await supabase.rpc('book_appointment', {
      p_vehicle_id: draft.vehicleId,
      p_package_id: draft.packageId,
      p_add_on_ids: draft.addOnIds,
      p_starts_at: draft.startsAt,
      p_travel_minutes: draft.travelMinutes,
      p_service_address: draft.serviceAddress,
      p_client_notes: notes.trim() || null
    })
    setSending(false)

    if (bookError) {
      // The database explains what's wrong, e.g. "That time slot is no longer available"
      setError(`Could not book: ${bookError.message}.`)
      return
    }

    // Start fresh, so going back can't send the same booking twice
    clearBookingDraft()
    saveBookingDraft({ bookedId: appointmentId })
    navigate('form_confirmation')
  }

  if (missing) {
    const [page, text] = missing
    return (
      <BookingPage
        navigate={navigate}
        page="form_reviewsubmit"
        title="Almost there"
        intro="One of the steps isn't finished yet, so there is nothing to review."
        actions={<button className="primary" onClick={() => navigate(page)}>{text}</button>}
      />
    )
  }

  // One line of the summary, with a button back to the step where it was chosen
  function row(label, value, page) {
    return (
      <div>
        <dt>{label}</dt>
        <dd>{value}</dd>
        <button type="button" className="link" aria-label={`Change ${label.toLowerCase()}`} onClick={() => navigate(page)}>
          Change
        </button>
      </div>
    )
  }

  return (
    <BookingPage
      navigate={navigate}
      page="form_reviewsubmit"
      title="Check and book"
      intro="Have a last look. Nothing is booked until you press the button."
      ticket={details && <JobTicket selectedPackage={details.selectedPackage} selectedAddOns={details.addOns} />}
      actions={
        <>
          <button onClick={() => navigate('form_selectdate')}>Back</button>
          <button className="primary" onClick={handleSubmit} disabled={!details || sending}>
            {sending ? 'Booking...' : 'Book this detail'}
          </button>
        </>
      }
    >
      {loadError && <p role="alert">{loadError}</p>}
      {!details && !loadError && <p className="muted">Loading your booking...</p>}

      {details && (
        <>
          <section className="panel">
            <dl className="summary">
              {row('When', formatDateTime(draft.startsAt), 'form_selectdate')}
              {row('Where', draft.serviceAddress, 'form_selectdate')}
              {row('Car', (
                <>
                  {vehicleLabel(details.vehicle)}{details.vehicle.color && `, ${details.vehicle.color}`}
                  <small>
                    Condition: {details.vehicle.condition || 'not given'}
                    {details.vehicle.damage_notes && `. Damage: ${details.vehicle.damage_notes}`}
                  </small>
                </>
              ), 'form_getcardetails')}
              {row('Services', [details.selectedPackage, ...details.addOns].map((s) => s.name).join(', '), 'form_selectpackage')}
            </dl>
          </section>

          <section className="panel">
            <div className="field">
              <label htmlFor="client-notes">Anything else we should know? (optional)</label>
              <textarea id="client-notes" rows="3" placeholder="Gate code, where to park, pets in the yard"
                value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {details.terms && <p><small>{details.terms}</small></p>}
          </section>
        </>
      )}

      {error && <p role="alert">{error}</p>}
    </BookingPage>
  )
}

export default ReviewSubmit
