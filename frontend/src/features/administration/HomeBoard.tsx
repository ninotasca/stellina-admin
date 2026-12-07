import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BOOKING_LIFECYCLE_STAGES, outstandingPointsLabel } from '../commissions'
import { formatDate } from '../../platform/ui/date'
import { formatWholeDollars } from '../../platform/ui/currency'
import { HOURGLASS_ICON_PATH, WARNING_ICON_PATH } from '../../platform/ui/icon-paths'
import { homeQueue, homeQueueStage, type HomeItem, type HomePointsBooking, type UpcomingHomeBooking } from './home-work'

const dateFormat = { month: 'short', day: 'numeric', year: 'numeric' } as const
const cardClass = 'ta-card-accent ta-home-queue-card block w-full rounded-lg border border-gray-200 bg-white p-3 text-left focus-visible:border-brand-500'
const queueFrameColors = { in_pipeline: 'var(--ta-action-gold)', needs_invoice: 'var(--ta-needs-invoice)', awaiting_payment: 'var(--ta-awaiting-payment)' } as const
const upcomingColor = BOOKING_LIFECYCLE_STAGES.find(stage => stage.key === 'booked')!.color
const workQueueIcons = { needs_invoice: WARNING_ICON_PATH, awaiting_payment: HOURGLASS_ICON_PATH,
  outstanding: HOURGLASS_ICON_PATH, needs_review: WARNING_ICON_PATH } as const

function HomeCard({ record, onOpen, children }: {
  record: { eventId?: string }; onOpen?: () => void; children: ReactNode
}) {
  return record.eventId
    ? <Link className={cardClass} to={`/commissions/${record.eventId}`}>{children}</Link>
    : <button type="button" className={cardClass} onClick={onOpen}>{children}</button>
}

function QueueSection({ title, label, color, lightText, workQueue, href, linkLabel, children }: {
  title: string; label?: string; color: string; lightText?: boolean; workQueue?: keyof typeof workQueueIcons
  href: string; linkLabel: string; children: ReactNode
}) {
  return <section className="ta-panel !p-0" aria-label={label ?? title}
    style={{ '--ta-home-frame': color, '--ta-home-frame-text': lightText ? '#fff' : '#030712' } as CSSProperties}>
    <header data-work-action={workQueue} className="ta-home-frame-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
      <h2 className="flex items-center gap-2.5 font-semibold">
        {workQueue && <svg aria-hidden="true" data-home-queue-icon viewBox="0 0 24 24" className="size-8 shrink-0"
          fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d={workQueueIcons[workQueue]} />
        </svg>}
        {title}
      </h2>
      <Link className="rounded-md border border-current px-2.5 py-1 text-sm font-semibold hover:underline" to={href}>
        {linkLabel}
      </Link>
    </header>
    <div className="p-4 sm:p-5">{children}</div>
  </section>
}

function BookingCardDetails({ item, stage }: { item: Pick<HomeItem, 'title' | 'context' | 'location' | 'date'>; stage?: HomeItem['stage'] }) {
  return <>
    <span className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <span className="min-w-0 break-words">
        <span className="block font-semibold text-gray-900">{item.context || 'Company not recorded'}</span>
        <span className="block text-sm font-medium text-brand-700">{item.title}</span>
      </span>
      {stage && <span data-pipeline-status={stage}
        className={`inline-flex items-center gap-1.5 justify-self-end whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${stage === 'Tentative'
          ? 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100'
          : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100'}`}>
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
        {stage}
      </span>}
    </span>
    <span className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 text-xs text-gray-600">
      <span className="break-words">{item.location || '—'}</span>
      <time dateTime={item.date ?? undefined} className="whitespace-nowrap text-right tabular-nums">Starts {formatDate(item.date, dateFormat)}</time>
    </span>
  </>
}

function InvoiceCardDetails({ item }: { item: HomeItem }) {
  const age = item.age == null ? '' : `${item.age} ${item.age === 1 ? 'day' : 'days'}`
  const amount = typeof item.amount === 'number' && Number.isFinite(item.amount) ? formatWholeDollars(item.amount) : null
  return <>
    <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
      <span className="min-w-0 break-words">
        <span className="block text-base font-semibold text-gray-900">{item.title}</span>
        <span className="block text-sm font-medium text-brand-700">{item.context || 'Payer not recorded'}</span>
      </span>
      {amount && <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-gray-900">{amount}</span>}
    </span>
    <span className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 border-t border-gray-100 pt-2 text-xs">
      <span>
        <span className="block font-medium text-gray-600">Meeting end</span>
        <time className="block text-gray-900" dateTime={item.meetingEndDate ?? undefined}>{formatDate(item.meetingEndDate, dateFormat)}</time>
      </span>
      <span>
        <span className="block font-medium text-gray-600">Invoiced</span>
        <time className="block text-gray-900" dateTime={item.invoiceDate ?? undefined}>{formatDate(item.invoiceDate, dateFormat)}</time>
      </span>
      <span className="whitespace-nowrap text-right tabular-nums">
        <span className="block font-medium text-gray-600">Age</span>
        <span className="block text-gray-900">{age || '—'}</span>
      </span>
    </span>
  </>
}

function OutstandingPointsCard({ booking }: { booking: HomePointsBooking }) {
  return <HomeCard record={booking}>
    <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
      <span className="min-w-0 break-words">
        {booking.context && <span className="block font-semibold text-gray-900">{booking.context}</span>}
        <span className="block text-sm font-medium text-brand-700">{booking.title}</span>
      </span>
      <time dateTime={booking.date ?? undefined} className="whitespace-nowrap text-xs text-gray-600">
        Ended {formatDate(booking.date, dateFormat)}
      </time>
    </span>
    <span className="mt-2 block space-y-1 border-t border-gray-100 pt-2">
      {booking.points.map(point => <span key={point.id} className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="min-w-0 break-words">
          {point.name}{point.flag && <span className="text-xs text-gray-600"> · {point.flag}</span>}
        </span>
        <span className="ml-auto text-right font-semibold">{outstandingPointsLabel(point)}</span>
      </span>)}
    </span>
  </HomeCard>
}

export default function HomeBoard({ items, upcoming, outstandingPoints = [], inspect, bookingSearch }: {
  items: HomeItem[]; upcoming: UpcomingHomeBooking[]; outstandingPoints?: HomePointsBooking[];
  inspect?: (item: HomeItem) => void; bookingSearch?: ReactNode
}) {
  const pipeline = items.filter(item => item.queue === 'in_pipeline')
  const needsAttention = items.filter(item => item.queue === 'needs_review')
  const invoiceQueues = (['needs_invoice', 'awaiting_payment'] as const).map(queue => ({ queue, rows: items.filter(item => item.queue === queue) }))
    .filter(({ rows }) => rows.length > 0)

  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <QueueSection title="In Pipeline" label="Pipeline bookings" color={queueFrameColors.in_pipeline} lightText
      href={homeQueue.in_pipeline.href} linkLabel="See all Bookings">
      {pipeline.length ? <ul className="space-y-2">
        {pipeline.map(item => <li key={item.id}><HomeCard record={item} onOpen={() => inspect?.(item)}>
          <BookingCardDetails item={item} stage={item.stage} />
        </HomeCard></li>)}
      </ul> : <p className="text-sm text-gray-600">{homeQueue.in_pipeline.empty}</p>}
    </QueueSection>
    <div className="grid gap-4" aria-label="Invoice follow-ups" role="group">
      {bookingSearch}
      {invoiceQueues.length ? invoiceQueues.map(({ queue, rows }) => {
        const { label } = homeQueueStage(queue)
        return <QueueSection key={queue} title={label} color={queueFrameColors[queue]}
          workQueue={queue} href={homeQueue[queue].href} linkLabel="See all invoices">
          <ul className="space-y-2">{rows.map(item => <li key={item.id}>
            <HomeCard record={item} onOpen={() => inspect?.(item)}><InvoiceCardDetails item={item} /></HomeCard>
          </li>)}</ul>
        </QueueSection>
      }) : <QueueSection title="Upcoming meetings" color={upcomingColor} href="/commissions/list?lifecycle=booked"
        linkLabel="See all Bookings">
        {upcoming.length ? <ul className="space-y-2">{upcoming.map(item => <li key={item.eventId}>
          <HomeCard record={item}><BookingCardDetails item={item} /></HomeCard>
        </li>)}</ul> : <p className="text-sm text-gray-600">No booked meetings are coming up.</p>}
      </QueueSection>}
      {outstandingPoints.length > 0 && <QueueSection title="Outstanding Points" color="var(--ta-needs-invoice)" workQueue="outstanding" href="/points" linkLabel="See all points">
        <ul className="space-y-2">{outstandingPoints.map(booking => <li key={booking.eventId}>
          <OutstandingPointsCard booking={booking} />
        </li>)}</ul>
      </QueueSection>}
      <QueueSection title={homeQueueStage('needs_review').label} color="var(--ta-needs-review)" workQueue="needs_review"
        href={homeQueue.needs_review.href} linkLabel="See all Bookings">
        {needsAttention.length ? <ul className="space-y-2">{needsAttention.map(item => <li key={item.id}>
          <HomeCard record={item} onOpen={() => inspect?.(item)}>
            <BookingCardDetails item={item} />
            {item.attentionReasons?.map(reason => <span key={reason} className="mt-1 block text-xs text-gray-700">{reason}</span>)}
          </HomeCard>
        </li>)}</ul> : <p className="text-sm text-gray-600">{homeQueue.needs_review.empty}</p>}
      </QueueSection>
    </div>
  </div>
}
