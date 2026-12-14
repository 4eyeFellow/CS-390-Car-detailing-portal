import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../lib/useAuth'
import { vehicleLabel } from '../../lib/format'
import { getBookingDraft, saveBookingDraft } from '../../lib/bookingDraft'
import BookingPage from '../../components/BookingPage'

// US 2: which car, and what shape it's in.
// Cars are saved to the client's account, so next time they can pick one from the list.

const CONDITIONS = [
  ['Good', 'Clean, maybe some dust'],
  ['Average', 'Everyday dirt, a few stains'],
  ['Bad', 'Heavy dirt, stains or pet hair']
]

const NEW_CAR = 'new'
const EMPTY_FORM = { make: '', model: '', year: '', color: '', condition: '', damage_notes: '', repainted: false }

// Row from the database -> values for the form
function toForm(vehicle) {
  return {
    make: vehicle.make ?? '',
    model: vehicle.model ?? '',
    year: vehicle.year ?? '',
    color: vehicle.color ?? '',
    condition: vehicle.condition ?? '',
    damage_notes: vehicle.damage_notes ?? '',
    repainted: vehicle.repainted ?? false
  }
}

function GetCarDetails({ navigate }) {
  const { user } = useAuth()
  const [vehicles, setVehicles] = useState([])
  const [vehicleId, setVehicleId] = useState(NEW_CAR)
  const [form, setForm] = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Load the client's saved cars, and open the one picked earlier in this booking
  useEffect(() => {
    let ignore = false
    supabase.from('vehicles')
      .select('id, make, model, year, color, condition, damage_notes, repainted')
      .eq('owner_id', user.id)
      .then(({ data, error: loadError }) => {
        if (ignore) return
        setLoading(false)
        if (loadError) {
          setError('Your saved cars could not be loaded. You can still add a car below.')
          return
        }
        setVehicles(data)
        const first = data.find((v) => v.id === getBookingDraft().vehicleId) ?? data.find((v) => v.make) ?? data[0]
        if (first) {
          setVehicleId(first.id)
          setForm(toForm(first))
        }
      })
    return () => { ignore = true }
  }, [user.id])

  function chooseVehicle(id) {
    const vehicle = vehicles.find((v) => v.id === id)
    setVehicleId(id)
    setForm(vehicle ? toForm(vehicle) : EMPTY_FORM)
    setError('')
  }

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
  }

  async function handleContinue() {
    if (!form.make.trim() || !form.model.trim()) {
      setError('Please enter the make and model of your car.')
      return
    }
    const year = form.year === '' ? null : Number(form.year)
    const newestYear = new Date().getFullYear() + 1
    if (year !== null && (!Number.isInteger(year) || year < 1900 || year > newestYear)) {
      setError(`Please enter a year between 1900 and ${newestYear}, or leave it empty.`)
      return
    }
    if (!form.condition) {
      setError('Please select the condition of your car.')
      return
    }

    setSaving(true)
    setError('')

    const values = {
      make: form.make.trim(),
      model: form.model.trim(),
      year,
      color: form.color.trim() || null,
      condition: form.condition,
      damage_notes: form.damage_notes.trim() || null,
      repainted: form.repainted
    }
    // A saved car is updated, so going back and forth doesn't add the same car twice
    const query = vehicleId === NEW_CAR
      ? supabase.from('vehicles').insert({ owner_id: user.id, ...values })
      : supabase.from('vehicles').update(values).eq('id', vehicleId)
    const { data, error: saveError } = await query.select('id').single()
    setSaving(false)

    if (saveError) {
      setError('Your car details could not be saved. Please try again.')
      return
    }

    saveBookingDraft({ vehicleId: data.id })
    navigate('form_selectpackage')
  }

  return (
    <BookingPage
      navigate={navigate}
      page="form_getcardetails"
      title="Your car"
      intro="Tell us what we're working on, so we bring the right products."
      actions={
        <>
          <button onClick={() => navigate('form_getclientdetails')}>Back</button>
          <button className="primary" onClick={handleContinue} disabled={saving || loading}>
            {saving ? 'Saving...' : 'Continue'}
          </button>
        </>
      }
    >
      {vehicles.length > 0 && (
        <fieldset className="options">
          <legend className="visually-hidden">Which car?</legend>
          {[...vehicles, { id: NEW_CAR }].map((v) => (
            <label key={v.id} className="option">
              <input type="radio" name="vehicle" checked={vehicleId === v.id} onChange={() => chooseVehicle(v.id)} />
              <span>
                {v.id === NEW_CAR ? 'Another car' : vehicleLabel(v)}
                <small>{v.id === NEW_CAR ? 'Add it to your account' : v.color || 'Saved car'}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      <section className="panel">
        <h2>The car</h2>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="car-make">Make</label>
            <input id="car-make" type="text" placeholder="Honda"
              value={form.make} onChange={(e) => change('make', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="car-model">Model</label>
            <input id="car-model" type="text" placeholder="Civic"
              value={form.model} onChange={(e) => change('model', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="car-year">Year (optional)</label>
            <input id="car-year" type="number" inputMode="numeric" placeholder="2019"
              value={form.year} onChange={(e) => change('year', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="car-color">Color (optional)</label>
            <input id="car-color" type="text" placeholder="Silver"
              value={form.color} onChange={(e) => change('color', e.target.value)} />
          </div>
        </div>
      </section>

      <section className="panel">
        <h2 id="condition-title">What shape is it in?</h2>
        <div className="options" role="radiogroup" aria-labelledby="condition-title">
          {CONDITIONS.map(([name, explanation]) => (
            <label key={name} className="option">
              <input type="radio" name="condition" value={name}
                checked={form.condition === name} onChange={() => change('condition', name)} />
              <span>{name}<small>{explanation}</small></span>
            </label>
          ))}
        </div>

        <div className="field">
          <label htmlFor="damage-notes">Describe any damage to your car (optional)</label>
          <textarea id="damage-notes" rows="3" placeholder="Scratch on the rear bumper"
            value={form.damage_notes} onChange={(e) => change('damage_notes', e.target.value)} />
        </div>

        <label className="check">
          <input type="checkbox" checked={form.repainted} onChange={(e) => change('repainted', e.target.checked)} />
          This car has been repainted
        </label>
      </section>

      {error && <p role="alert">{error}</p>}
    </BookingPage>
  )
}

export default GetCarDetails
