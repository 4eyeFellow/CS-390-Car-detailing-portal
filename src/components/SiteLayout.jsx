import SiteHeader from './SiteHeader'
import './SiteLayout.css'

// Wraps a page in the site design: top bar, page, footer and the styles from SiteLayout.css.
// Every page is wrapped in this, so the whole site looks the same.
function SiteLayout({ navigate, children }) {
  return (
    <div className="styled site">
      <SiteHeader navigate={navigate} />
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <div className="wrap">
          <p>Evansville Mobile Car Detailing</p>
          <p>Evansville, Indiana. We come to you.</p>
        </div>
      </footer>
    </div>
  )
}

export default SiteLayout
