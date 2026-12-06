import { Link } from 'react-router-dom'

export const NEW_BOOKING_PATH = '/bookings/new'

type Props =
  | { type?: 'link' }
  | { type: 'submit'; disabled: boolean; saving: boolean }

export function CreateBookingAction(props: Props) {
  const submit = props.type === 'submit'
  const icon = <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-md bg-white/15 ${submit ? 'h-8 w-8' : 'h-6 w-6'}`}>
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="7" width="18" height="14" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-4 4v6m-3-3h6" />
    </svg>
  </span>

  if (props.type === 'submit') {
    return <button type="submit" disabled={props.disabled}
      className="ta-action-color inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-1.5 text-center font-semibold disabled:opacity-50">
      {icon}{props.saving ? 'Creating…' : 'Create Booking'}
    </button>
  }

  return <Link to={NEW_BOOKING_PATH} aria-label="Create New Booking" title="Create New Booking"
    className="ta-create-action inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-2 text-sm font-semibold whitespace-nowrap min-[440px]:px-3">
    <span className="inline-flex items-center gap-1 min-[440px]:hidden">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5"
        strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      Booking
    </span>
    <span className="hidden items-center gap-2 min-[440px]:inline-flex">{icon}Create New Booking</span>
  </Link>
}
