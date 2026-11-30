import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatPrice } from '../../lib/format'

// Styling
const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '20px',
  marginBottom: '30px'
}

const cardStyle = {
  border: '1px solid #ddd',
  borderRadius: '12px',
  padding: '20px',
  backgroundColor: 'white'
}

const imageStyle = {
  width: '100%',
  height: '150px',
  objectFit: 'cover',
  borderRadius: '8px'
}

const formStyle = {
  ...cardStyle,
  maxWidth: '500px',
  marginBottom: '30px'
}

const inputStyle = {
  width: '100%',
  marginTop: '5px',
  marginBottom: '15px',
  border: '1px solid #ccc',
  borderRadius: '6px'
}

const buttonStyle = {
  border: '1px solid #ccc',
  borderRadius: '6px',
  marginRight: '8px'
}

const primaryButton = {
  ...buttonStyle,
  backgroundColor: 'black',
  color: 'white'
}

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '15px'
}

const emptyForm = {
  name: '',
  description: '',
  price: '',
  duration: '',
  image_url: ''
}

function ManageServices() {
  const [packages, setPackages] = useState([])
  const [addOns, setAddOns] = useState([])
  const [message, setMessage] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [serviceType, setServiceType] = useState('packages')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [image, setImage] = useState(null)
  const [saving, setSaving] = useState(false)

  // Retrieve active packages and add-ons
  async function loadServices() {
    const packageResult = await supabase
      .from('packages')
      .select('*')
      .eq('is_active', true)
      .order('name')

    const addOnResult = await supabase
      .from('add_ons')
      .select('*')
      .eq('is_active', true)
      .order('name')

    if (packageResult.error || addOnResult.error) {
      setMessage('Could not load services.')
      return
    }

    setPackages(packageResult.data)
    setAddOns(addOnResult.data)
  }

  useEffect(() => {
    loadServices()
  }, [])

  // Update form fields
  function updateForm(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    })
  }

  // Open form for a new service
  function addService(type) {
    setServiceType(type)
    setEditingId(null)
    setForm(emptyForm)
    setImage(null)
    setMessage('')
    setShowForm(true)
  }

  // Open form with existing service information
  function editService(type, item) {
    setServiceType(type)
    setEditingId(item.id)
    setMessage('')
    setImage(null)

    setForm({
      name: item.name,
      description: item.description || '',
      price: item.price_cents / 100,
      duration: item.duration_minutes,
      image_url: item.image_url || ''
    })

    setShowForm(true)
  }

  // Upload image to Supabase Storage
  async function uploadImage() {
    const extension = image.name.split('.').pop()
    const fileName = `${crypto.randomUUID()}.${extension}`

    const { error } = await supabase.storage
      .from('service-images')
      .upload(fileName, image)

    if (error) {
      throw new Error(error.message)
    }

    const { data } = supabase.storage
      .from('service-images')
      .getPublicUrl(fileName)

    return data.publicUrl
  }

  // Add or update a service
  async function saveService(event) {
    event.preventDefault()
    setMessage('')

    if (
      !form.name.trim() ||
      !form.description.trim() ||
      form.price === '' ||
      Number(form.price) < 0 ||
      Number(form.duration) <= 0
    ) {
      setMessage('Please enter valid service information.')
      return
    }

    setSaving(true)

    // Keep existing image unless a new one is uploaded
    let imageUrl = form.image_url

    if (image) {
      try {
        imageUrl = await uploadImage()
      } catch (error) {
        setMessage('Image upload failed: ' + error.message)
        setSaving(false)
        return
      }
    }

    const service = {
      name: form.name.trim(),
      description: form.description.trim(),
      price_cents: Math.round(Number(form.price) * 100),
      duration_minutes: Number(form.duration),
      image_url: imageUrl || null,
      is_active: true
    }

    let result

    if (editingId) {
      result = await supabase
        .from(serviceType)
        .update(service)
        .eq('id', editingId)
    } else {
      result = await supabase
        .from(serviceType)
        .insert(service)
    }

    setSaving(false)

    if (result.error) {
      setMessage(result.error.message)
      return
    }

    setMessage(editingId ? 'Service updated!' : 'Service added!')
    setShowForm(false)
    setForm(emptyForm)
    setEditingId(null)
    setImage(null)

    loadServices()
  }

  // Remove service without deleting past appointment information
  async function removeService(type, id) {
    if (!window.confirm('Remove this service?')) return

    const { error } = await supabase
      .from(type)
      .update({ is_active: false })
      .eq('id', id)

    if (error) {
      setMessage(error.message)
      return
    }

    setMessage('Service removed!')
    setShowForm(false)
    loadServices()
  }

  // Display a package or add-on
  function serviceCard(item, type) {
    return (
      <div style={cardStyle} key={item.id}>

        {item.image_url && (
          <img
            src={item.image_url}
            alt={item.name}
            style={imageStyle}
          />
        )}

        <h4 style={{ fontSize: '18px', margin: '10px 0' }}>
          {item.name}
        </h4>

        <p style={{ color: '#666' }}>
          {item.description}
        </p>

        <strong>{formatPrice(item.price_cents)}</strong>

        <p style={{ color: '#666', fontSize: '14px' }}>
          {item.duration_minutes} minutes
        </p>

        <button
          style={buttonStyle}
          disabled={saving}
          onClick={() => editService(type, item)}
        >
          Edit
        </button>

        <button
          style={buttonStyle}
          disabled={saving}
          onClick={() => removeService(type, item.id)}
        >
          Remove
        </button>

      </div>
    )
  }

  return (
    <section style={{ margin: '30px 0' }}>

      <h2>Manage Services</h2>

      <p style={{ color: '#666' }}>
        Add, edit, and remove your detailing packages and add-ons.
      </p>

      {message && <p role="status">{message}</p>}

      {/* Add and edit form */}
      {showForm && (
        <form onSubmit={saveService} style={formStyle}>

          <h3>
            {editingId ? 'Edit' : 'Add'}{' '}
            {serviceType === 'packages' ? 'Package' : 'Add-On'}
          </h3>

          <label htmlFor="service-name">Name</label>
          <input
            id="service-name"
            name="name"
            value={form.name}
            onChange={updateForm}
            style={inputStyle}
            required
          />

          <label htmlFor="service-description">Description</label>
          <textarea
            id="service-description"
            name="description"
            value={form.description}
            onChange={updateForm}
            style={inputStyle}
            rows="3"
            required
          />

          <label htmlFor="service-price">Price ($)</label>
          <input
            id="service-price"
            type="number"
            name="price"
            min="0"
            step="0.01"
            value={form.price}
            onChange={updateForm}
            style={inputStyle}
            required
          />

          <label htmlFor="service-duration">Duration (minutes)</label>
          <input
            id="service-duration"
            type="number"
            name="duration"
            min="1"
            step="1"
            value={form.duration}
            onChange={updateForm}
            style={inputStyle}
            required
          />

          {/* Current image when editing */}
          {form.image_url && (
            <img
              src={form.image_url}
              alt="Current service image"
              style={{
                ...imageStyle,
                marginBottom: '15px'
              }}
            />
          )}

          <label htmlFor="service-image">Upload Image (optional)</label>
          <input
            key={`${serviceType}-${editingId || 'new'}`}
            id="service-image"
            type="file"
            accept="image/*"
            onChange={(event) => {
              setImage(event.target.files[0] || null)
            }}
            style={inputStyle}
          />

          <button
            type="submit"
            style={primaryButton}
            disabled={saving}
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'Save Changes'
                : 'Add Service'}
          </button>

          <button
            type="button"
            style={buttonStyle}
            disabled={saving}
            onClick={() => {
              setShowForm(false)
              setMessage('')
              setImage(null)
            }}
          >
            Cancel
          </button>

        </form>
      )}

      {/* Packages */}
      <div style={headerStyle}>
        <h3>Packages</h3>

        <button
          style={primaryButton}
          disabled={saving}
          onClick={() => addService('packages')}
        >
          + Add Package
        </button>
      </div>

      <div style={gridStyle}>
        {packages.map((item) => serviceCard(item, 'packages'))}
      </div>

      {/* Add-ons */}
      <div style={headerStyle}>
        <h3>Add-Ons</h3>

        <button
          style={primaryButton}
          disabled={saving}
          onClick={() => addService('add_ons')}
        >
          + Add Add-On
        </button>
      </div>

      <div style={gridStyle}>
        {addOns.map((item) => serviceCard(item, 'add_ons'))}
      </div>

    </section>
  )
}

export default ManageServices