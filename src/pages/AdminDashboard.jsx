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
import './AdminDashboard.css'

// US 14: staff dashboard. App.jsx only shows this page to the owner and employees.
// To add a section: make a component in src/pages/admin/ and add it to this list.
function AdminDashboard({ navigate }) {
  const { profile, isOwner } = useAuth()
  const [clientListVersion, setClientListVersion] = useState(0) // bump to reload the client list

  // [id, text in the side menu, section]
  const sections = [
    ['jobs', 'Upcoming Jobs', <UpcomingJobs />],
    ['clients', 'Clients', <LoyalClients key={clientListVersion} />]
  ]
  if (isOwner) {
    sections.push(
      ['services', 'Manage Services', <ManageServices />],
      ['hours', 'Work Hours', <WorkHours />],
      ['settings', 'Business Settings', <BusinessSettings />],
      ['employees', 'Employees', <ManageEmployees onChange={() => setClientListVersion((v) => v + 1)} />],
      ['calendar', 'Google Calendar', <CalendarConnection />],
      ['log', 'Emails and Calendar', <NotificationLog />],
      ['backups', 'Backups', <BackupStatus />]
    )
  }

  return (
    <SiteLayout navigate={navigate}>
      <div className="page">
        <div className="page-top">
          <div>
            <h1>Admin Dashboard</h1>
            <p className="muted">
              Signed in as {profile?.full_name || profile?.email} (<strong>{profile?.role}</strong>)
            </p>
          </div>
          <button onClick={() => navigate('appointment_list')}>All appointments</button>
        </div>

        <div className="admin">
          {/* Buttons, not #links: the address bar's # is already used for the page name (App.jsx) */}
          <nav className="admin-menu" aria-label="Dashboard sections">
            {sections.map(([id, text]) => (
              <button key={id} onClick={() => document.getElementById(`admin-${id}`).scrollIntoView({ behavior: 'smooth' })}>
                {text}
              </button>
            ))}
          </nav>

          <div className="admin-sections">
            {sections.map(([id, , section]) => (
              <div key={id} id={`admin-${id}`} className="panel">{section}</div>
            ))}
          </div>
        </div>
      </div>
    </SiteLayout>
  )
}

export default AdminDashboard
