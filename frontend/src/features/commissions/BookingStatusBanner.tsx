import type { ReactNode } from 'react'
import { formatDate } from '../../platform/ui/date'
import { WARNING_ICON_PATH } from '../../platform/ui/icon-paths'
import type { MeetingStatus } from './booking-workflow'

export function BookingStatusBanner({ status, startDate, startsIn, complete, ready }: {
  status: MeetingStatus
  startDate: string | null
  startsIn: number | null
  complete: 'paid' | 'no_commission' | null
  ready: boolean
}) {
  const message = complete === 'paid' ? 'Booking is complete with all invoices paid'
    : complete === 'no_commission' ? 'Booking is complete. No commission expected'
      : status === 'operating' ? 'Booking is currently operating'
        : ready && startsIn !== null && startsIn < 30
          ? `Booking is coming soon, starting in ${startsIn} ${startsIn === 1 ? 'day' : 'days'}`
          : ready && startsIn !== null ? `Booking is ready, starting on ${formatDate(startDate)}` : null
  if (!message) return null

  if (status === 'operating') return <section aria-label={message} style={{ backgroundColor: '#6d28d9' }}
    className="flex items-center gap-3 rounded-2xl px-4 py-4 text-white shadow-sm sm:gap-4 sm:px-6 sm:py-5">
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 sm:h-12 sm:w-12">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[30px] w-[30px] sm:h-10 sm:w-10" fill="none"
        stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 2.5h4l.5 2.5 1.5.6 2.3-1.4 1.5 1.5-1.4 2.3.6 1.5 2.5.5v4l-2.5.5-.6 1.5 1.4 2.3-1.5 1.5-2.3-1.4-1.5.6-.5 2.5h-4l-.5-2.5-1.5-.6-2.3 1.4-1.5-1.5 1.4-2.3-.6-1.5-2.5-.5v-4l2.5-.5.6-1.5-1.4-2.3 1.5-1.5 2.3 1.4 1.5-.6z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </span>
    <h2 className="text-lg font-semibold leading-tight sm:text-xl">{message}</h2>
  </section>

  return <BookingBanner title={message} />
}

export function BookingAttentionBanner({ children }: { children: ReactNode }) {
  return <BookingBanner title="Needs Attention" attention>{children}</BookingBanner>
}

function BookingBanner({ title, attention = false, children }: {
  title: string
  attention?: boolean
  children?: ReactNode
}) {
  const tone = attention
    ? 'ta-attention-banner'
    : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
  return <section aria-label={title} data-work-action={attention ? 'needs_review' : undefined}
    className={`flex items-start gap-3 rounded-xl border border-s-4 px-4 py-3 ${tone}`}>
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={attention ? WARNING_ICON_PATH : 'm5 12 4 4L19 6'} />
    </svg>
    <div className="min-w-0">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </div>
  </section>
}
