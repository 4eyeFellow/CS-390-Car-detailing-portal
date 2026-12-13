// Tests for US 4 (#6): travel time
// The map services are faked, so these tests don't use the internet.
// Each new address waits about 1 second (the address service's limit), so this file takes a few seconds.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getTravelTime, getDriveBetween } from './travelTime'

// Fake address lookups: address -> coordinates (missing = not found)
const places = {
  'ue campus': { lat: '37.97', lon: '-87.53' },
  'newburgh': { lat: '37.94', lon: '-87.41' },
  'chicago': { lat: '41.88', lon: '-87.63' },
  'island': { lat: '0', lon: '0' },
  'retry street': { lat: '37.98', lon: '-87.55' },
  // Two towns have this street: the one near Evansville has to win
  '1 frederick street': { lat: '37.976', lon: '-87.53', address: {
    road: 'Frederick Street', city: 'Evansville', state: 'Indiana', 'ISO3166-2-lvl4': 'US-IN', postcode: '47714'
  } }
}

// Fake drive times in seconds, picked by the destination longitude
const driveSeconds = { '-87.53': 330, '-87.41': 960, '-87.63': 10800, '-87.55': 600 }

let addressServiceDown = false

function fakeFetch(url) {
  const json = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })

  if (url.includes('nominatim')) {
    if (addressServiceDown) return Promise.resolve({ ok: false })
    const address = decodeURIComponent(url.split('q=')[1])
    const nearbyOnly = url.includes('bounded=1')
    if (address === 'chicago' && nearbyOnly) return json([])
    if (address === '1 frederick street' && !nearbyOnly) return json([{ lat: '40.21', lon: '-77.01' }]) // Pennsylvania
    return json(places[address] ? [places[address]] : [])
  }

  // OSRM: .../driving/fromLng,fromLat;toLng,toLat?overview=false
  const toLng = url.split(';')[1].split(',')[0]
  const seconds = driveSeconds[toLng]
  return json(seconds ? { code: 'Ok', routes: [{ duration: seconds }] } : { code: 'NoRoute', routes: [] })
}

let fetchMock
beforeEach(() => {
  addressServiceDown = false
  fetchMock = vi.fn(fakeFetch)
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getTravelTime', () => {
  it('asks for an address when the box is empty', async () => {
    expect(await getTravelTime('   ')).toEqual({ error: 'Please enter the address where the car will be.' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns the drive time in whole minutes, rounded up', async () => {
    // 330 seconds = 5.5 minutes -> 6
    expect(await getTravelTime('ue campus')).toEqual({ minutes: 6, address: 'ue campus' })
  })

  it('picks the street near Evansville when no city is given, and adds the city', async () => {
    expect(await getTravelTime('1 frederick street')).toEqual({
      minutes: 6, address: '1 frederick street, Evansville, IN 47714'
    })
  })

  it('looks up the same address only once', async () => {
    await getTravelTime('UE Campus ')
    const addressLookups = fetchMock.mock.calls.filter(([url]) => url.includes('nominatim'))
    expect(addressLookups).toHaveLength(0) // already looked up in the test above
  })

  it('says when the address cannot be found', async () => {
    expect(await getTravelTime('123 fake road')).toEqual({
      error: 'We could not find that address. Please check it and try again.'
    })
  })

  it('says when the address is more than an hour away', async () => {
    expect(await getTravelTime('chicago')).toEqual({ error: 'Sorry, that address is outside our service area.' })
  })

  it('says when there is no road to the address', async () => {
    expect(await getTravelTime('island')).toEqual({ error: 'Sorry, that address is outside our service area.' })
  })

  it('asks to try again when the map service is down, and works on the next try', async () => {
    addressServiceDown = true
    expect(await getTravelTime('retry street')).toEqual({
      error: 'We could not check that address right now. Please try again.'
    })

    addressServiceDown = false
    expect(await getTravelTime('retry street')).toEqual({ minutes: 10, address: 'retry street' })
  })
})

describe('getDriveBetween', () => {
  it('returns the drive time between two job addresses', async () => {
    expect(await getDriveBetween('ue campus', 'newburgh')).toBe(16)
  })

  it('returns null when one of the addresses cannot be found', async () => {
    expect(await getDriveBetween('ue campus', '123 fake road')).toBeNull()
  })
})
