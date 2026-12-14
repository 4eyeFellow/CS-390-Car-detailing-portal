import { useEffect, useState } from 'react'
import { useAuth } from './lib/useAuth'
import SiteLayout from './components/SiteLayout'

// Main pages
import NavigateTo from './pages/NavigateTo'
import SignIn from './pages/SignIn'
import MyProfile from './pages/MyProfile'
import AdminDashboard from './pages/AdminDashboard'
import AppointmentList from './pages/AppointmentList'
import NotAllowed from './pages/NotAllowed'

// Booking form pages
import GetClientDetails from './pages/form/GetClientDetails'
import GetCarDetails from './pages/form/GetCarDetails'
import SelectPackage from './pages/form/SelectPackage'
import SelectDate from './pages/form/SelectDate'
import ReviewSubmit from './pages/form/ReviewSubmit'
import Confirmation from './pages/form/Confirmation'

// Pages that need someone signed in
const SIGNED_IN_PAGES = [
  'my_profile',
  'form_getclientdetails',
  'form_getcardetails',
  'form_selectpackage',
  'form_selectdate',
  'form_reviewsubmit',
  'form_confirmation'
]

// Pages only the owner and employees can open (US 14).
// This only hides the page. The database also blocks clients from staff data.
const STAFF_PAGES = ['admin_dashboard', 'appointment_list']

// Available pages
const pages = {
  navigate_to: NavigateTo,
  sign_in: SignIn,
  my_profile: MyProfile,
  admin_dashboard: AdminDashboard,
  appointment_list: AppointmentList,
  not_allowed: NotAllowed,
  form_getclientdetails: GetClientDetails,
  form_getcardetails: GetCarDetails,
  form_selectpackage: SelectPackage,
  form_selectdate: SelectDate,
  form_reviewsubmit: ReviewSubmit,
  form_confirmation: Confirmation
}

// Name of each page in the browser tab
const TITLES = {
  sign_in: 'Sign in',
  my_profile: 'My profile',
  admin_dashboard: 'Admin dashboard',
  appointment_list: 'Appointments',
  not_allowed: 'Staff only',
  form_getclientdetails: 'Your details',
  form_getcardetails: 'Your car',
  form_selectpackage: 'Choose a package',
  form_selectdate: 'Pick a time',
  form_reviewsubmit: 'Review your booking',
  form_confirmation: 'Booking confirmed'
}
const SITE_NAME = 'Evansville Mobile Car Detailing'

// The page named in the address bar, e.g. ".../#form_selectdate" -> "form_selectdate"
function pageFromUrl() {
  // Google Calendar sends the owner back to "/?calendar=connected": show the result on the dashboard
  if (new URLSearchParams(window.location.search).has('calendar')) return 'admin_dashboard'
  const name = window.location.hash.slice(1)
  return Object.hasOwn(pages, name) ? name : 'navigate_to'
}

function App() {
  const [page, setPage] = useState(pageFromUrl)
  const { user, profile, isStaff, loading } = useAuth()

  // Browser back / forward buttons: show the page that is now in the address bar
  useEffect(() => {
    const showPageFromUrl = () => setPage(pageFromUrl())
    window.addEventListener('popstate', showPageFromUrl)
    return () => window.removeEventListener('popstate', showPageFromUrl)
  }, [])

  // Every page change is saved in the browser history, so the back button returns to the previous page
  function navigate(newPage) {
    if (newPage === page) return
    window.history.pushState(null, '', '#' + newPage)
    setPage(newPage)
    window.scrollTo(0, 0)
  }

  // Send people to sign in, or block clients from staff pages
  let pageToShow = page
  if (STAFF_PAGES.includes(page) && !isStaff) {
    pageToShow = user ? 'not_allowed' : 'sign_in'
  } else if (SIGNED_IN_PAGES.includes(page) && !user) {
    pageToShow = 'sign_in'
  } else if (SIGNED_IN_PAGES.includes(page) && isStaff) {
    pageToShow = 'admin_dashboard'
  }

  // Wait until we know who is signed in and their role
  const waiting = loading || (user && !profile)

  useEffect(() => {
    document.title = !waiting && TITLES[pageToShow] ? `${TITLES[pageToShow]} | ${SITE_NAME}` : SITE_NAME
  }, [waiting, pageToShow])

  if (waiting) {
    return <SiteLayout navigate={navigate}><div className="page"><p className="muted">Loading...</p></div></SiteLayout>
  }

  const CurrentPage = pages[pageToShow]

  return (
    // redirected: they asked for another page and have to sign in first
    <CurrentPage navigate={navigate} redirected={pageToShow !== page} />
  )
}

export default App
