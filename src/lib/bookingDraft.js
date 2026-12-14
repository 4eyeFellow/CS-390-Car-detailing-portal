// The booking form is split over several pages, so the choices are kept here
// until Review & Submit sends them to the database.
// It lives in sessionStorage, so it is cleared when the browser tab is closed.
//
//   const draft = getBookingDraft()   -> { vehicleId, packageId, addOnIds, serviceAddress, travelMinutes, startsAt }
//   saveBookingDraft({ packageId: '...' })   -> only changes the fields you pass

const KEY = 'bookingDraft'

const EMPTY_DRAFT = {
  vehicleId: null,
  packageId: null,
  addOnIds: [],
  serviceAddress: '',
  travelMinutes: null,
  startsAt: null // ISO time string of the chosen slot
}

export function getBookingDraft() {
  try {
    return { ...EMPTY_DRAFT, ...JSON.parse(sessionStorage.getItem(KEY)) }
  } catch {
    return { ...EMPTY_DRAFT }
  }
}

export function saveBookingDraft(changes) {
  const draft = { ...getBookingDraft(), ...changes }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    // Storage can be blocked (private mode). The page still works, it just won't remember.
  }
  return draft
}

// Forget everything: after the booking is sent, and when someone signs out
// (so the next person on this computer doesn't see their address).
export function clearBookingDraft() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to clear
  }
}
