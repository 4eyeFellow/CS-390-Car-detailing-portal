import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime, formatPrice, vehicleLabel } from '../../lib/format'
import { getBookingDraft } from '../../lib/bookingDraft'
import SiteLayout from '../../components/SiteLayout'
import '../../components/BookingPage.css'

// US 8 (#11): shown after the booking is saved. Reads the appointment back from the
// database, so what's on screen is what was really booked.
function Confirmation({ navigate }) {
  const [{ bookedId }] = useState(getBookingDraft)
  const [appointment, setAppointment] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!bookedId) return
    let ignore = false
    supabase.from('appointments')
      .select('starts_at, service_address, total_price_cents, packages(name), vehicles(make, model, year)')
      .eq('id', bookedId)
      .single()
      .then(({ data, error: loadError }) => {
        if (ignore) return
        if (loadError) setError('Your booking is saved, but the details could not be loaded. You can see it on your profile.')
        else setAppointment(data)
      })
    return () => { ignore = true }
  }, [bookedId])

  return (
    <SiteLayout navigate={navigate}>
      <div className="page narrow">
        <h1>{bookedId ? "You're booked." : 'No new booking'}</h1>
        <p className="lead">
          {bookedId
            ? "We'll email you the details. You don't need to do anything else."
            : 'Book a detail and your confirmation will show up here.'}
        </p>

        {error && <p role="alert">{error}</p>}

        {appointment && (
          <section className="ticket" aria-label="Your appointment">
            <div className="ticket-top">
              <h2>{formatDateTime(appointment.starts_at)}</h2>
              <dl>
                <dt>Package</dt>
                <dd>{appointment.packages?.name ?? 'Detail'}</dd>
                <dt>Car</dt>
                <dd>{vehicleLabel(appointment.vehicles)}</dd>
                <dt>Where</dt>
                <dd>{appointment.service_address}</dd>
              </dl>
            </div>
            <div className="ticket-total">
              <span>Total</span>
              <strong>{formatPrice(appointment.total_price_cents)}</strong>
            </div>
          </section>
        )}

        <div className="actions">
          {bookedId
            ? <button className="primary" onClick={() => navigate('my_profile')}>See my appointments</button>
            : <button className="primary" onClick={() => navigate('form_getclientdetails')}>Book a Detail</button>}
          <button onClick={() => navigate('navigate_to')}>Back to Home</button>
        </div>
      </div>
    </SiteLayout>
  )
}

export default Confirmation
