import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatPrice } from '../../lib/format'
import { getBookingDraft, saveBookingDraft } from '../../lib/bookingDraft'
import { formatDuration } from '../../lib/jobTime'
import BookingPage from '../../components/BookingPage'
import JobTicket from '../../components/JobTicket'
import './SelectPackage.css'

// US 5: View and select packages and add-ons
function SelectPackage({ navigate }) {
  const [draft] = useState(getBookingDraft)

  const [packages, setPackages] = useState([])
  const [addOns, setAddOns] = useState([])
  const [packageId, setPackageId] = useState(draft.packageId)
  const [addOnIds, setAddOnIds] = useState(draft.addOnIds || [])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Retrieve available services from Supabase
  useEffect(() => {
    async function loadServices() {
      const packageResult = await supabase
        .from('packages')
        .select('*')
        .eq('is_active', true)
        .order('price_cents')

      const addOnResult = await supabase
        .from('add_ons')
        .select('*')
        .eq('is_active', true)
        .order('price_cents')

      if (packageResult.error || addOnResult.error) {
        setError('Could not load available services.')
        setLoading(false)
        return
      }

      setPackages(packageResult.data)
      setAddOns(addOnResult.data)
      setLoading(false)
    }

    loadServices()
  }, [])

  // Select one package
  function selectPackage(id) {
    setPackageId(id)
    setError('')
  }

  // Select or deselect add-ons
  function toggleAddOn(id) {
    if (addOnIds.includes(id)) {
      setAddOnIds(addOnIds.filter((item) => item !== id))
    } else {
      setAddOnIds([...addOnIds, id])
    }
  }

  // Save selections and continue to scheduling
  function handleContinue() {
    if (!packages.some((item) => item.id === packageId)) {
      setError('Please select a package before continuing.')
      return
    }

    const selectedAddOns = addOnIds.filter((id) =>
      addOns.some((item) => item.id === id)
    )

    saveBookingDraft({
      packageId,
      addOnIds: selectedAddOns
    })

    navigate('form_selectdate')
  }

  // "Select" / "+ Add" button. Its click area covers the whole card (see SelectPackage.css).
  function chooseButton(selected, text, selectedText, onClick) {
    return (
      <button type="button" aria-pressed={selected} onClick={onClick}>
        {selected ? selectedText : text}
      </button>
    )
  }

  return (
    <BookingPage
      navigate={navigate}
      page="form_selectpackage"
      title="Choose your package"
      intro="Pick one package, then add anything extra your car needs."
      ticket={
        <JobTicket
          selectedPackage={packages.find((item) => item.id === packageId)}
          selectedAddOns={addOns.filter((item) => addOnIds.includes(item.id))}
        />
      }
      actions={
        <>
          <button onClick={() => navigate('form_getcardetails')}>Back</button>
          <button className="primary" onClick={handleContinue} disabled={loading}>Continue</button>
        </>
      }
    >
      {loading && <p className="muted">Loading services...</p>}

      <div className="package-cards">
        {packages.map((item) => {
          const selected = packageId === item.id
          return (
            <article key={item.id} className={selected ? 'package-card chosen' : 'package-card'}>
              {item.image_url && <img src={item.image_url} alt="" />}
              <div className="package-body">
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                <div className="package-price">
                  <strong>{formatPrice(item.price_cents)}</strong>
                  <span className="muted">about {formatDuration(item.duration_minutes)}</span>
                </div>
                {chooseButton(selected, 'Select', '✓ Selected', () => selectPackage(item.id))}
              </div>
            </article>
          )
        })}
      </div>

      {addOns.length > 0 && (
        <>
          <h2>Add-ons (optional)</h2>
          <div className="addon-rows">
            {addOns.map((item) => {
              const selected = addOnIds.includes(item.id)
              return (
                <article
                  key={item.id}
                  className={`addon-row${selected ? ' chosen' : ''}${item.image_url ? '' : ' no-image'}`}
                >
                  {item.image_url && <img src={item.image_url} alt="" />}
                  <div>
                    <h3>{item.name}</h3>
                    <small>{item.description} Adds {formatDuration(item.duration_minutes)}.</small>
                  </div>
                  <strong>{formatPrice(item.price_cents)}</strong>
                  {chooseButton(selected, '+ Add', '✓ Added', () => toggleAddOn(item.id))}
                </article>
              )
            })}
          </div>
        </>
      )}

      {error && <p role="alert">{error}</p>}
    </BookingPage>
  )
}

export default SelectPackage
