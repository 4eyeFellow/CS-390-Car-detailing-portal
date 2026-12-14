import { formatDateTime, formatPrice } from '../lib/format'
import { formatDuration, getJobMinutes } from '../lib/jobTime'

// Summary of the booking so far, shown next to the booking steps.
// The final price and duration are worked out again by the database.
//
// Props: selectedPackage and selectedAddOns (rows from the database),
//        and optionally car, startsAt, address.
// The drive time is left out on purpose: only the owner needs it (Upcoming Jobs).
function JobTicket({ selectedPackage, selectedAddOns = [], car, startsAt, address }) {
  const items = [selectedPackage, ...selectedAddOns].filter(Boolean)
  const total = items.reduce((sum, item) => sum + item.price_cents, 0)

  return (
    <section className="ticket" aria-label="Your detail so far">
      <div className="ticket-top">
        <h2>Your detail</h2>
        {!selectedPackage && <p className="ticket-empty">Choose a package and it will show up here.</p>}
        <dl>
          {items.length > 0 && (
            <>
              <dt>Services</dt>
              <dd>
                {items.map((item) => (
                  <span key={item.id} className="ticket-line">
                    <span>{item.name}</span>
                    <span>{formatPrice(item.price_cents)}</span>
                  </span>
                ))}
              </dd>
            </>
          )}
          {selectedPackage && (
            <>
              <dt>Time on your car</dt>
              <dd>about {formatDuration(getJobMinutes(selectedPackage, selectedAddOns))}</dd>
            </>
          )}
          {car && <><dt>Car</dt><dd>{car}</dd></>}
          {address && <><dt>Where</dt><dd>{address}</dd></>}
          {startsAt && <><dt>When</dt><dd>{formatDateTime(startsAt)}</dd></>}
        </dl>
      </div>
      <div className="ticket-total">
        <span>Total</span>
        <strong>{formatPrice(total)}</strong>
      </div>
    </section>
  )
}

export default JobTicket
