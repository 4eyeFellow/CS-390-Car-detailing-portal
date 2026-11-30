import SiteHeader from './SiteHeader'
import './SiteLayout.css'

// Wraps a page in the clean design: centered width, top bar and the styles from SiteLayout.css.
// Every page is wrapped in this, so the whole site looks the same.
function SiteLayout({ navigate, children }) {
  return (
    <div className="styled site">
      <SiteHeader navigate={navigate} />
      {children}
    </div>
  )
}

export default SiteLayout
