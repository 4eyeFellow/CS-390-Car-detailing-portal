import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatPrice } from '../../lib/format'
import { formatDuration } from '../../lib/jobTime'

const emptyForm = {
  name: '',
  description: '',
  price: '',
  duration: '',
  image_url: ''
}

// Active packages and add-ons, or null if they can't be loaded
async function fetchServices() {
  const [packageResult, addOnResult] = await Promise.all([
    supabase.from('packages').select('*').eq('is_active', true).order('name'),
    supabase.from('add_ons').select('*').eq('is_active', true).order('name')
  ])
  if (packageResult.error || addOnResult.error) return null
  return { packages: packageResult.data, addOns: addOnResult.data }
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
  const [reloadKey, setReloadKey] = useState(0) // bump to reload the lists

  useEffect(() => {
    let ignore = false
    fetchServices().then((result) => {
      if (ignore) return
      if (!result) {
        setMessage('Could not load services.')
        return
      }
      setPackages(result.packages)
      setAddOns(result.addOns)
    })
    return () => { ignore = true }
  }, [reloadKey])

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

    setReloadKey((k) => k + 1)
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
    setReloadKey((k) => k + 1)
  }

  // Display a package or add-on
  function serviceCard(item, type) {
    return (
      <article className="service" key={item.id}>
        {item.image_url && <img src={item.image_url} alt="" />}
        <div className="service-body">
          <h4>{item.name}</h4>
          <p className="muted">{item.description}</p>
          <div><strong>{formatPrice(item.price_cents)}</strong>, {formatDuration(item.duration_minutes)}</div>
          <div className="actions">
            <button className="small" disabled={saving} onClick={() => editService(type, item)}>Edit</button>
            <button className="small" disabled={saving} onClick={() => removeService(type, item.id)}>Remove</button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <section>
      <h2>Manage Services</h2>
      <p className="muted">Add, edit, and remove your detailing packages and add-ons.</p>

      {message && <p role="status" className="notice">{message}</p>}

      {/* Add and edit form */}
      {showForm && (
        <form onSubmit={saveService} className="service-form">
          <h3>
            {editingId ? 'Edit' : 'Add'}{' '}
            {serviceType === 'packages' ? 'Package' : 'Add-On'}
          </h3>

          <div className="field">
            <label htmlFor="service-name">Name</label>
            <input id="service-name" name="name" value={form.name} onChange={updateForm} required />
          </div>

          <div className="field">
            <label htmlFor="service-description">Description</label>
            <textarea id="service-description" name="description" rows="3"
              value={form.description} onChange={updateForm} required />
          </div>

          <div className="field">
            <label htmlFor="service-price">Price ($)</label>
            <input id="service-price" type="number" name="price" min="0" step="0.01"
              value={form.price} onChange={updateForm} required />
          </div>

          <div className="field">
            <label htmlFor="service-duration">Duration (minutes)</label>
            <input id="service-duration" type="number" name="duration" min="1" step="1"
              value={form.duration} onChange={updateForm} required />
          </div>

          {/* Current image when editing */}
          {form.image_url && <img src={form.image_url} alt="Current service image" />}

          <div className="field">
            <label htmlFor="service-image">Upload Image (optional)</label>
            <input
              key={`${serviceType}-${editingId || 'new'}`}
              id="service-image"
              type="file"
              accept="image/*"
              onChange={(event) => setImage(event.target.files[0] || null)}
            />
          </div>

          <div className="actions">
            <button type="submit" className="primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Service'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setShowForm(false)
                setMessage('')
                setImage(null)
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="services-top">
        <h3>Packages</h3>
        <button className="small" disabled={saving} onClick={() => addService('packages')}>+ Add Package</button>
      </div>
      <div className="services">
        {packages.map((item) => serviceCard(item, 'packages'))}
      </div>

      <div className="services-top">
        <h3>Add-Ons</h3>
        <button className="small" disabled={saving} onClick={() => addService('add_ons')}>+ Add Add-On</button>
      </div>
      <div className="services">
        {addOns.map((item) => serviceCard(item, 'add_ons'))}
      </div>
    </section>
  )
}

export default ManageServices
