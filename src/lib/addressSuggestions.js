// Address suggestions while the client types, only from the Evansville area.
//
// Uses Photon, a free OpenStreetMap search made for typing (Nominatim, which we use to
// check the final address, doesn't allow this). No API key needed.

import { BUSINESS_LOCATION, SERVICE_AREA } from './travelTime'

const STATES = { Indiana: 'IN', Kentucky: 'KY', Illinois: 'IL' }
const MIN_LETTERS = 3

// "1 south fred" -> ["1 South Frederick Street, Evansville, IN", ...]
// Returns an empty list when nothing matches or the service is down: typing still works without it.
export async function getAddressSuggestions(text, signal) {
  // The map knows streets better than house numbers, so search the street
  // and put the number the client typed back in front
  const [, houseNumber = '', street] = text.trim().match(/^(\d+[a-z]?\s+)?(.*)$/i)
  if (street.length < MIN_LETTERS) return []

  const { west, south, east, north } = SERVICE_AREA
  const url = 'https://photon.komoot.io/api/?lang=en&limit=20&layer=street'
    + `&lat=${BUSINESS_LOCATION.lat}&lon=${BUSINESS_LOCATION.lng}`
    + `&bbox=${west},${south},${east},${north}`
    + `&q=${encodeURIComponent(street)}`

  try {
    const response = await fetch(url, { signal })
    if (!response.ok) return []
    const { features } = await response.json()
    const addresses = features
      .map((feature) => feature.properties)
      .filter((place) => place.name && place.city)
      .map((place) => {
        const state = STATES[place.state] ?? place.state
        // No ZIP code: a long street has several, and we don't know which one this house has
        return `${houseNumber.trim()} ${place.name}, ${place.city}, ${state}`.trim()
      })
    // The map has long streets in several pieces, so remove repeats
    return [...new Set(addresses)].slice(0, 5)
  } catch {
    return []
  }
}
