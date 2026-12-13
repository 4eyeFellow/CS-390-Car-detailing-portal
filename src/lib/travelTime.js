// US 4 (#6): drive time from the business to the job address.
//
// Uses two free OpenStreetMap services that need no API key:
//   Nominatim -> turns an address into map coordinates
//   OSRM      -> driving time between two coordinates
// They are free demo servers, fine for this project but slow if used a lot.

// Placeholder: downtown Evansville. Replace with the real business address coordinates.
export const BUSINESS_LOCATION = { lat: 37.9716, lng: -87.5711 }

// Jobs farther than this drive are outside the service area
export const MAX_TRAVEL_MINUTES = 60

// Map area around Evansville, a bit bigger than an hour of driving
export const SERVICE_AREA = { west: -88.6, south: 37.1, east: -86.5, north: 38.8 }

// Nominatim allows about 1 lookup per second, so lookups wait their turn
// and each address is only looked up once.
const addressCache = new Map()
let lastLookup = Promise.resolve()

// One search on Nominatim: the best match, or null. nearby = only inside SERVICE_AREA.
function searchMap(address, nearby) {
  const lookup = lastLookup.then(async () => {
    const { west, south, east, north } = SERVICE_AREA
    const area = nearby ? `&viewbox=${west},${north},${east},${south}&bounded=1` : ''
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us${area}&q=`
      + encodeURIComponent(address)
    const response = await fetch(url)
    if (!response.ok) throw new Error('Address lookup failed')
    const results = await response.json()
    return results[0] ?? null
  })
  // Next lookup starts 1.1 seconds after this one, even if this one failed
  lastLookup = lookup.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1100)))
  return lookup
}

// Address -> { lat, lng, place }, or null if it can't be found.
// Looks near Evansville first: many towns have a "1 South Frederick Street", and
// without a city the map could pick the one in Pennsylvania.
function findAddress(address) {
  const key = address.trim().toLowerCase()
  if (!addressCache.has(key)) {
    const lookup = searchMap(address, true)
      .then((nearby) => nearby ?? searchMap(address, false))
      .then((found) => found && { lat: Number(found.lat), lng: Number(found.lon), place: found.address })
    // Don't keep failed lookups, so they can be tried again
    lookup.catch(() => addressCache.delete(key))
    addressCache.set(key, lookup)
  }
  return addressCache.get(key)
}

// Adds the city when the client left it out, so the owner knows where to drive:
// "1 South Frederick Street" -> "1 South Frederick Street, Evansville, IN 47714"
function withCity(address, place) {
  const city = place?.city ?? place?.town ?? place?.village
  if (!city) return address.trim()
  const withoutStreet = address.toLowerCase().replace((place.road ?? '').toLowerCase(), '')
  if (withoutStreet.includes(city.toLowerCase())) return address.trim()
  const state = place['ISO3166-2-lvl4']?.slice(3) ?? place.state ?? '' // "US-IN" -> "IN"
  return `${address.trim()}, ${city}, ${state} ${place.postcode ?? ''}`.trim()
}

// Driving minutes between two { lat, lng } points, or null if there is no road route
async function getDriveMinutes(from, to) {
  const url = 'https://router.project-osrm.org/route/v1/driving/'
    + `${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`
  const response = await fetch(url)
  if (!response.ok) throw new Error('Route lookup failed')
  const result = await response.json()
  if (result.code !== 'Ok' || result.routes.length === 0) return null
  return Math.ceil(result.routes[0].duration / 60)
}

// Returns { minutes, address } (address has the city added if it was missing) or { error } with a message to show the client
export async function getTravelTime(address) {
  if (!address.trim()) {
    return { error: 'Please enter the address where the car will be.' }
  }

  try {
    const location = await findAddress(address)
    if (!location) {
      return { error: 'We could not find that address. Please check it and try again.' }
    }

    const minutes = await getDriveMinutes(BUSINESS_LOCATION, location)
    if (minutes === null || minutes > MAX_TRAVEL_MINUTES) {
      return { error: 'Sorry, that address is outside our service area.' }
    }

    return { minutes, address: withCity(address, location.place) }
  } catch {
    return { error: 'We could not check that address right now. Please try again.' }
  }
}

// Drive minutes from one job address to the next (owner's schedule), or null if unknown
export async function getDriveBetween(fromAddress, toAddress) {
  try {
    const [from, to] = [await findAddress(fromAddress), await findAddress(toAddress)]
    if (!from || !to) return null
    return await getDriveMinutes(from, to)
  } catch {
    return null
  }
}
