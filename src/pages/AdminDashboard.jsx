import { useState } from 'react'
import { useAuth } from '../lib/useAuth'
import LoyalClients from './admin/LoyalClients'
import ManageEmployees from './admin/ManageEmployees'
import WorkHours from './admin/WorkHours'
import BusinessSettings from './admin/BusinessSettings'
import BackupStatus from './admin/BackupStatus'
import UpcomingJobs from './admin/UpcomingJobs'
import CalendarConnection from './admin/CalendarConnection'
import NotificationLog from './admin/NotificationLog'
import ManageServices from './admin/ManageServices'
import SiteLayout from '../components/SiteLayout'

// US 14: staff dashboard. App.jsx only shows this page to the owner and employees.
// Add more dashboard sections (schedule, packages, ...) as new components in src/pages/admin/

function AdminDashboard({ navigate }) {
  const { profile, isOwner, signOut } = useAuth()
  const [clientListVersion, setClientListVersion] = useState(0) // bump to reload the client list

  return (
    <SiteLayout navigate={navigate}>
      <div className="page admin-page">
        <h1>Admin Dashboard</h1>
        <p>
          Signed in as {profile?.full_name || profile?.email} (<strong>{profile?.role}</strong>)
        </p>

        <UpcomingJobs />

        <LoyalClients key={clientListVersion} />

        {/* Owner-only sections */}
        {isOwner && (
          <>
            <ManageServices />
            <WorkHours />
            <BusinessSettings />
            <ManageEmployees onChange={() => setClientListVersion((v) => v + 1)} />
            <CalendarConnection />
            <NotificationLog />
            <BackupStatus />
          </>
        )}

        <div className="container">
          <button onClick={signOut}>Sign Out</button>{' '}
          <button onClick={() => navigate('navigate_to')}>Back to Navigation</button>
        </div>
      </div>
    </SiteLayout>
  )
}

export default AdminDashboard