import SiteLayout from '../../components/SiteLayout'
function ReviewSubmit({ navigate }) {
  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <h1>Review & Submit</h1>
        <p>Booking review and submission will go here.</p>
        <button onClick={() => navigate('navigate_to')}>
          Back to Navigation
        </button>
      </div>
    </SiteLayout>
  )
}

export default ReviewSubmit