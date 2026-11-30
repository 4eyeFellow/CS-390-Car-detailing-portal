import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatPrice } from '../../lib/format'
import { getBookingDraft, saveBookingDraft } from '../../lib/bookingDraft'
import SiteLayout from '../../components/SiteLayout'

// Styling
const listStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '15px',
  marginBottom: '35px'
}

const rowStyle = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '20px',
  border: '1px solid #ddd',
  borderRadius: '12px',
  padding: '20px',
  backgroundColor: 'white'
}

const imageStyle = {
  width: '160px',
  height: '120px',
  objectFit: 'cover',
  borderRadius: '8px'
}

const detailsStyle = {
  flex: '1 1 200px'
}

const selectionStyle = {
  width: '140px',
  textAlign: 'center',
  marginLeft: 'auto'
}

const buttonStyle = {
  width: '100%',
  padding: '12px 20px',
  border: '1px solid black',
  borderRadius: '8px',
  fontSize: '16px',
  cursor: 'pointer'
}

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

  // Display a package or add-on in a horizontal row
  function serviceRow(item, isPackage) {
    const selected = isPackage
      ? packageId === item.id
      : addOnIds.includes(item.id)

    return (
      <div
        key={item.id}
        style={{
          ...rowStyle,
          borderColor: selected ? 'black' : '#ddd',
          backgroundColor: selected ? '#f7f7f7' : 'white'
        }}
      >

        {/* Service image */}
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            style={imageStyle}
          />
        ) : (
          <div style={{
            ...imageStyle,
            backgroundColor: '#f2f2f2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#888',
            fontSize: '14px'
          }}>
            No image
          </div>
        )}

        {/* Service information */}
        <div style={detailsStyle}>
          <h3 style={{ margin: '0 0 8px' }}>
            {item.name}
          </h3>

          <p style={{
            color: '#666',
            margin: '0 0 10px'
          }}>
            {item.description}
          </p>

          <p style={{
            color: '#888',
            fontSize: '14px',
            margin: '0'
          }}>
            {item.duration_minutes} minutes
          </p>
        </div>

        {/* Price and selection button */}
        <div style={selectionStyle}>
          <p style={{
            fontSize: '22px',
            fontWeight: 'bold',
            margin: '0 0 12px'
          }}>
            {formatPrice(item.price_cents)}
          </p>

          <button
            type="button"
            aria-pressed={selected}
            style={{
              ...buttonStyle,
              backgroundColor: selected ? 'black' : 'white',
              color: selected ? 'white' : 'black'
            }}
            onClick={() => {
              if (isPackage) {
                selectPackage(item.id)
              } else {
                toggleAddOn(item.id)
              }
            }}
          >
            {isPackage
              ? selected ? '✓ Selected' : 'Select'
              : selected ? '✓ Added' : '+ Add'}
          </button>
        </div>

      </div>
    )
  }

  return (
    <SiteLayout navigate={navigate}>
      <div className="page">

        <h1>SELECT YOUR DETAILING PACKAGE</h1>

        <p>
          Choose a detailing package and any additional services.
        </p>

        {loading && <p>Loading services...</p>}

        {/* Packages */}
        <h2>Packages</h2>

        <p style={{ color: '#666' }}>
          Select one.
        </p>

        <div style={listStyle}>
          {packages.map((item) => serviceRow(item, true))}
        </div>

        {/* Add-ons */}
        <h2>Add-Ons</h2>

        <p style={{ color: '#666' }}>
          Select any additional services (optional).
        </p>

        <div style={listStyle}>
          {addOns.map((item) => serviceRow(item, false))}
        </div>

        {error && <p role="alert">{error}</p>}

        {/* Navigation */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '10px',
          marginTop: '20px'
        }}>

          <button
            style={{
              ...buttonStyle,
              width: 'auto'
            }}
            onClick={() => navigate('form_getcardetails')}
          >
            Back
          </button>

          <button
            className="primary"
            style={{
              ...buttonStyle,
              width: '140px',
              backgroundColor: 'black',
              color: 'white'
            }}
            onClick={handleContinue}
            disabled={loading}
          >
            Continue
          </button>

        </div>

      </div>
    </SiteLayout>
  )
}

export default SelectPackage