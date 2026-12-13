// Tests for the address suggestions (US 4). The map service is faked.
import { afterEach, expect, it, vi } from 'vitest'
import { getAddressSuggestions } from './addressSuggestions'

const street = (name, city, postcode) => ({ properties: { name, city, postcode, state: 'Indiana' } })

afterEach(() => vi.unstubAllGlobals())

it('puts the typed house number in front and removes repeats', async () => {
  const fetchMock = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ features: [
    street('South Frederick Street', 'Evansville', '47714'),
    street('South Frederick Street', 'Evansville', '47711'),
    street('Frederick Lane', 'Newburgh', undefined)
  ] }) }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await getAddressSuggestions('1 south fred')).toEqual([
    '1 South Frederick Street, Evansville, IN',
    '1 Frederick Lane, Newburgh, IN'
  ])
  expect(fetchMock.mock.calls[0][0]).toContain('q=south%20fred') // searched without the number
})

it('does not search until a few letters are typed', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  expect(await getAddressSuggestions('123 s')).toEqual([])
  expect(fetchMock).not.toHaveBeenCalled()
})

it('gives no suggestions when the service is down', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
  expect(await getAddressSuggestions('south frederick')).toEqual([])
})
