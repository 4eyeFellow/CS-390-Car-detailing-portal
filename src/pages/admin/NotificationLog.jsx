import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime } from '../../lib/format'

// #12 / #13: the latest emails and calendar updates, so the owner can see what was
// sent and spot failures. (Failures after 5 tries are also emailed to the owner.)

const KIND_LABELS = {
  confirmation: 'Confirmation email',
  reminder: 'Reminder email',
  calendar_sync: 'Calendar update',
  owner_alert: 'Alert to owner',
}

const STATUS_LABELS = {
  pending: 'Waiting',
  processing: 'Sending',
  sent: 'Done',
  skipped: 'Skipped',
  failed: 'FAILED',
}

function NotificationLog() {
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    supabase.from('notification_jobs')
      .select('id, kind, status, attempts, last_error, updated_at')
      .order('id', { ascending: false })
      .limit(10)
      .then(({ data, error: loadError }) => {
        if (ignore) return
        if (loadError) {
          setError('Could not load the email and calendar log.')
          return
        }
        setJobs(data)
      })
    return () => { ignore = true }
  }, [])

  const cell = { textAlign: 'left', verticalAlign: 'top' } // lines and spacing come from SiteLayout.css
  const failedCount = jobs?.filter((j) => j.status === 'failed').length ?? 0

  return (
    <section>
      <h2>Emails and Calendar</h2>
      {error && <p role="alert">{error}</p>}
      {failedCount > 0 && (
        <p role="alert"><strong>{failedCount} recent item(s) failed.</strong> See the details below.</p>
      )}
      {jobs && jobs.length === 0 && <p>Nothing sent yet.</p>}
      {jobs && jobs.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={cell}>What</th>
                <th style={cell}>Status</th>
                <th style={cell}>When</th>
                <th style={cell}>Details</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td style={cell}>{KIND_LABELS[job.kind] ?? job.kind}</td>
                  <td style={cell}>
                    {STATUS_LABELS[job.status] ?? job.status}
                    {job.attempts > 1 && ` (${job.attempts} tries)`}
                  </td>
                  <td style={cell}>{formatDateTime(job.updated_at)}</td>
                  <td style={cell}>{job.last_error || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default NotificationLog
