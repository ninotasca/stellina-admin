import { Link } from 'react-router-dom'

export const NEW_BOOKING_PATH = '/bookings/new'

type Props =
  | { type?: 'link'; fullWidth?: boolean; tone?: 'green' }
  | { type: 'submit'; disabled: boolean; saving: boolean }

export function CreateBookingAction(props: Props) {
  const fullWidth = props.type !== 'submit' && props.fullWidth
  const color = props.type !== 'submit' && props.tone === 'green'
    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
    : 'ta-action-color'
  const className = `inline-flex items-center justify-center gap-2 rounded-xl ${color} px-4 text-center font-semibold disabled:opacity-50 ${
    fullWidth ? 'min-h-14 w-full py-3' : 'min-h-11 py-1.5'
  }`
  const icon = <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-white/15">
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="7" width="18" height="14" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-4 4v6m-3-3h6" />
    </svg>
  </span>

  if (props.type === 'submit') {
    return <button type="submit" disabled={props.disabled} className={className}>
      {icon}{props.saving ? 'Creating…' : 'Create Booking'}
    </button>
  }

  return <Link to={NEW_BOOKING_PATH} className={className}>{icon}Create New Booking</Link>
}
