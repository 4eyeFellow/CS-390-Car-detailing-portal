import SiteLayout from '../../components/SiteLayout'
function Confirmation({ navigate }) {
  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <h1>Confirmation</h1>
        <p>Final booking confirmation/summary will go here after submit.</p>
        <button onClick={() => navigate('navigate_to')}>
          Back to Navigation
        </button>
      </div>
    </SiteLayout>
  )
}

export default Confirmation