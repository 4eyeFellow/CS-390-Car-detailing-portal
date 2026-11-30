import SiteLayout from '../components/SiteLayout'

function AppointmentList({ navigate }) {
  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <h1>Appointments</h1>

        <button onClick={() => navigate('navigate_to')}>
          Back to Home
        </button>
      </div>
    </SiteLayout>
  )
}

export default AppointmentList