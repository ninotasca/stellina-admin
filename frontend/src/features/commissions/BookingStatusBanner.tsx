import { formatDate } from '../../platform/ui/date'
import { calendarDaysSince, type BookingLifecycleStage } from './booking-lifecycle'
import { STAGE_COLOR } from './status-colors'

function bannerContent(stage: BookingLifecycleStage, startDate: string | null, today: Date, hasOutstandingPoints: boolean) {
  if (stage === 'operating') return {
    text: 'Booking is currently operating', color: '#6d28d9',
    icon: <>
      <path d="M10 2.5h4l.5 2.5 1.5.6 2.3-1.4 1.5 1.5-1.4 2.3.6 1.5 2.5.5v4l-2.5.5-.6 1.5 1.4 2.3-1.5 1.5-2.3-1.4-1.5.6-.5 2.5h-4l-.5-2.5-1.5-.6-2.3 1.4-1.5-1.5 1.4-2.3-.6-1.5-2.5-.5v-4l2.5-.5.6-1.5-1.4-2.3 1.5-1.5 2.3 1.4 1.5-.6z" />
      <circle cx="12" cy="12" r="3" />
    </>,
  }
  if (stage === 'completed' && !hasOutstandingPoints) return {
    text: 'Booking is complete with all invoices paid', color: '#047857', icon: <path d="m5 12 4 4L19 6" />,
  }
  if (stage !== 'coming_soon' && stage !== 'booked') return null

  const age = calendarDaysSince(startDate, today)
  if (age === null) return null
  const days = -age
  if (days < 30) return {
    text: `Booking is coming soon, starting in ${days} ${days === 1 ? 'day' : 'days'}`,
    color: 'var(--ta-action-gold)',
    icon: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  }
  return {
    text: `Booking is ready, starting on ${formatDate(startDate)}`, color: STAGE_COLOR.booked, textColor: 'text-emerald-950',
    icon: <path d="M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 11 2 2 4-4" />,
  }
}

export function BookingStatusBanner({ stage, startDate, today, hasOutstandingPoints }: {
  stage: BookingLifecycleStage
  startDate: string | null
  today: Date
  hasOutstandingPoints: boolean
}) {
  const banner = bannerContent(stage, startDate, today, hasOutstandingPoints)
  if (!banner) return null

  return <section aria-label={banner.text} style={{ backgroundColor: banner.color }}
    className={`flex items-center gap-3 rounded-2xl px-4 py-4 shadow-sm sm:gap-4 sm:px-6 sm:py-5 ${banner.textColor ?? 'text-white'}`}>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 sm:h-12 sm:w-12">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[30px] w-[30px] sm:h-10 sm:w-10" fill="none" stroke="currentColor"
        strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{banner.icon}</svg>
    </span>
    <h2 className="text-lg font-semibold leading-tight sm:text-xl">{banner.text}</h2>
  </section>
}
