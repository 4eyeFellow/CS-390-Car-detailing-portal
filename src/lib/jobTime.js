// US 3 (#5): how long a job will take.

// Package minutes + the minutes of every chosen add-on
export function getJobMinutes(selectedPackage, selectedAddOns) {
  if (!selectedPackage) return 0
  return selectedAddOns.reduce(
    (total, addOn) => total + addOn.duration_minutes,
    selectedPackage.duration_minutes
  )
}

// 210 -> "3 hr 30 min", 45 -> "45 min", 120 -> "2 hr"
export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  if (rest === 0) return `${hours} hr`
  return `${hours} hr ${rest} min`
}
