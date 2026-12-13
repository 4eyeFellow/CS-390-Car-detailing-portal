import SiteLayout from './SiteLayout'
import './BookingPage.css'

// The booking steps in order: [page, short name]
const STEPS = [
  ['form_getclientdetails', 'You'],
  ['form_getcardetails', 'Car'],
  ['form_selectpackage', 'Package'],
  ['form_selectdate', 'Time'],
  ['form_reviewsubmit', 'Review']
]

// Layout shared by every booking step: the steps on top, the form, the job ticket
// next to it and the buttons at the bottom.
//
// Props:
//   page    - name of this page, e.g. 'form_selectdate'
//   title, intro
//   ticket  - optional <JobTicket />
//   actions - the buttons at the bottom
function BookingPage({ navigate, page, title, intro, ticket, actions, children }) {
  const current = STEPS.findIndex(([name]) => name === page)

  return (
    <SiteLayout navigate={navigate}>
      <nav className="steps" aria-label="Booking steps">
        <ol className="wrap">
          {STEPS.map(([name, text], i) => (
            <li key={name} aria-current={i === current ? 'step' : undefined}>
              {i < current ? (
                // Finished steps can be opened again
                <button type="button" onClick={() => navigate(name)}>
                  <span className="step-number">✓ </span>{text}
                </button>
              ) : (
                <><span className="step-number">{i + 1}. </span>{text}</>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="page">
        <div className={ticket ? 'booking has-ticket' : 'booking'}>
          <div className="booking-intro">
            <h1>{title}</h1>
            {intro && <p className="lead">{intro}</p>}
          </div>
          <div className="booking-main">{children}</div>
          {ticket && <aside className="booking-ticket">{ticket}</aside>}
          <div className="booking-actions actions">{actions}</div>
        </div>
      </div>
    </SiteLayout>
  )
}

export default BookingPage
