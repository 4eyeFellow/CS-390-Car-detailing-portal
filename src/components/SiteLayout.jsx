import SiteHeader from './SiteHeader'
import './SiteLayout.css'

// Wraps a page in the clean design: centered width, top bar and the styles from SiteLayout.css.
// Used on the main page, Car Details and Select Date. Other pages are not affected.
function SiteLayout({ navigate, children }) {
  return (
    <div className="styled site">
      <SiteHeader navigate={navigate} />
      {children}
    </div>
  )
}

export default SiteLayout
