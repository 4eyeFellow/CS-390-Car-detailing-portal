import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDateTime } from '../../lib/format'

// Backups: shows when the nightly backup last succeeded, and warns if the latest run failed.
// Rows are written by the GitHub Action in .github/workflows/backup.yml. Owner only.

function BackupStatus() {
  const [lastSuccess, setLastSuccess] = useState(null)
  const [latest, setLatest] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    Promise.all([
      supabase.from('backup_log').select('ran_at, size_bytes')
        .eq('status', 'success').order('ran_at', { ascending: false }).limit(1),
      supabase.from('backup_log').select('ran_at, status, details')
        .order('ran_at', { ascending: false }).limit(1),
    ]).then(([success, newest]) => {
      if (ignore) return
      if (success.error || newest.error) {
        setError('Could not load backup status.')
        return
      }
      setLastSuccess(success.data[0] ?? null)
      setLatest(newest.data[0] ?? null)
    })
    return () => { ignore = true }
  }, [])

  const failed = latest?.status === 'failed'

  return (
    <section>
      <h2>Backups</h2>
      {error && <p role="alert">{error}</p>}
      <p>
        Last successful backup:{' '}
        <strong>{lastSuccess ? formatDateTime(lastSuccess.ran_at) : 'none yet'}</strong>
        {lastSuccess?.size_bytes != null && ` (${Math.round(lastSuccess.size_bytes / 1024)} KB)`}
      </p>
      {failed && (
        <p role="alert">
          <strong>The latest backup failed</strong> ({formatDateTime(latest.ran_at)}).
          Check the Actions tab on GitHub.
        </p>
      )}
      <p><small>Backups run every night, are encrypted, and are kept for 30 days on GitHub.</small></p>
    </section>
  )
}

export default BackupStatus
