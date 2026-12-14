import { STATUS_LABELS } from '../lib/format'

const COLORS = { pending: 'accent', confirmed: 'good', completed: 'good', cancelled: '', no_show: 'bad' }

// Small colored label with the status of an appointment
function StatusTag({ status }) {
  return <span className={`tag ${COLORS[status] ?? ''}`}>{STATUS_LABELS[status] ?? status}</span>
}

export default StatusTag
