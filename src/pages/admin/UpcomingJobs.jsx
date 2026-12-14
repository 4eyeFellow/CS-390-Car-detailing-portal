import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime } from '../../lib/format'
import { formatDuration } from '../../lib/jobTime'
import { getDriveBetween } from '../../lib/travelTime'

// "2026-12-01" for a time in Evansville, to tell if two jobs are on the same day
function evansvilleDay(value) {
  return new Date(value).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
}

// US 4 (#6): the owner sees the travel time on each upcoming job,
// and the drive time from the job before it on the same day.
function UpcomingJobs() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drives, setDrives] = useState({}) // job id -> minutes from the previous job

  useEffect(() => {
    let cancelled = false

    async function loadJobs() {
      const { data, error: loadError } = await supabase
        .from('appointments')
        .select('id, starts_at, ends_at, travel_minutes, service_address, packages(name), profiles(full_name)')
        .in('status', ['pending', 'confirmed'])
        .gte('starts_at', new Date().toISOString())
        .order('starts_at')
      if (cancelled) return
      if (loadError) {
        setError('Upcoming jobs could not be loaded.')
        setLoading(false)
        return
      }
      setJobs(data)
      setLoading(false)

      // Drive time from the previous job on the same day (one at a time, the map service is slow)
      for (let i = 1; i < data.length; i++) {
        const previous = data[i - 1]
        const job = data[i]
        if (evansvilleDay(previous.ends_at) !== evansvilleDay(job.starts_at)) continue
        const minutes = await getDriveBetween(previous.service_address, job.service_address)
        if (cancelled) return
        setDrives((current) => ({ ...current, [job.id]: minutes }))
      }
    }

    loadJobs()
    return () => { cancelled = true }
  }, [])

  return (
    <section>
      <h2>Upcoming Jobs</h2>
      {loading && <p className="muted">Loading...</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && jobs.length === 0 && <p className="muted">No upcoming jobs.</p>}
      <div className="rows">
      {jobs.map((job, index) => {
        const previous = jobs[index - 1]
        const sameDay = previous && evansvilleDay(previous.ends_at) === evansvilleDay(job.starts_at)
        const drive = drives[job.id]
        // Time between leaving the previous job and starting this one
        const gapMinutes = sameDay ? Math.round((new Date(job.starts_at) - new Date(previous.ends_at)) / 60000) : null

        return (
          <div key={job.id} className="job">
            <div>
              <h3>{formatDateTime(job.starts_at)}</h3>
              <small>{job.packages?.name}</small>
            </div>
            <div>
              <p><strong>{job.profiles?.full_name || '(no name)'}</strong>, {job.service_address}</p>
              <p className="muted">
                Leave by {formatDateTime(new Date(new Date(job.starts_at) - job.travel_minutes * 60000))}
                {' '}(travel time: {formatDuration(job.travel_minutes)})
              </p>
              {sameDay && (
                <p className="muted">
                  Drive from previous job:{' '}
                  {drive === undefined ? 'calculating...'
                    : drive === null ? 'unknown'
                    : formatDuration(drive)}
                </p>
              )}
              {drive != null && drive > gapMinutes && (
                <p role="alert">Not enough time between jobs: only {formatDuration(Math.max(gapMinutes, 0))} free.</p>
              )}
            </div>
          </div>
        )
      })}
      </div>
    </section>
  )
}

export default UpcomingJobs
