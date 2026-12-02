import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BOOKING_LIFECYCLE_STAGES } from '../commissions'
import { formatDate } from '../../platform/ui/date'
import { formatWholeDollars } from '../../platform/ui/currency'
import { homeQueue, homeQueueStage, type HomeItem, type UpcomingHomeBooking } from './home-work'

const dateFormat = { month: 'short', day: 'numeric', year: 'numeric' } as const
const cardClass = 'block w-full rounded-lg border border-gray-200 bg-white p-3 text-left hover:border-brand-500 focus-visible:border-brand-500'
const queueLinkClass = 'text-sm font-semibold text-brand-700 hover:underline'

function HomeCard({ record, onOpen, children }: {
  record: { eventId?: string }; onOpen?: () => void; children: ReactNode
}) {
  return record.eventId
    ? <Link className={cardClass} to={`/commissions/${record.eventId}`}>{children}</Link>
    : <button type="button" className={cardClass} onClick={onOpen}>{children}</button>
}

function QueueSection({ title, label, color, href, linkLabel, children }: {
  title: string; label?: string; color: string; href: string; linkLabel: string; children: ReactNode
}) {
  return <section className="ta-panel ta-lifecycle-card space-y-3" aria-label={label ?? title}
    style={{ '--ta-lifecycle-accent': color } as CSSProperties}>
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      <Link className={queueLinkClass} to={href}>{linkLabel}</Link>
    </header>
    {children}
  </section>
}

function BookingCardDetails({ item, stage }: { item: Pick<HomeItem, 'title' | 'context' | 'location' | 'date'>; stage?: HomeItem['stage'] }) {
  return <>
    <span className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <span className="min-w-0 break-words">
        <span className="block font-semibold text-gray-900">{item.context || 'Company not recorded'}</span>
        <span className="block text-sm font-medium text-brand-700">{item.title}</span>
      </span>
      {stage && <span className={`justify-self-end whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${
        stage === 'Tentative' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-800'
      }`}>{stage}</span>}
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
        <span className="block font-semibold text-gray-900">{item.context || 'Payer not recorded'}</span>
        <span className="block text-sm font-medium text-brand-700">{item.title}</span>
        {item.client && item.client !== item.context && (
          <span className="block text-xs text-gray-600">Client · {item.client}</span>
        )}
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

export default function HomeBoard({ items, upcoming, inspect }: {
  items: HomeItem[]; upcoming: UpcomingHomeBooking[]; inspect?: (item: HomeItem) => void
}) {
  const pipeline = items.filter(item => item.queue === 'in_pipeline')
  const attention = ['needs_invoice', 'awaiting_payment'] as const
  const invoiceQueues = attention.map(queue => ({ queue, rows: items.filter(item => item.queue === queue) }))
    .filter(({ rows }) => rows.length > 0)
  const upcomingStage = BOOKING_LIFECYCLE_STAGES.find(stage => stage.key === 'booked')!

  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <QueueSection title="In Pipeline" label="Pipeline bookings" color={homeQueueStage('in_pipeline').color}
      href={homeQueue.in_pipeline.href} linkLabel="See all Bookings">
      {pipeline.length ? <ul className="space-y-2">
        {pipeline.map(item => <li key={item.id}><HomeCard record={item} onOpen={() => inspect?.(item)}>
          <BookingCardDetails item={item} stage={item.stage} />
        </HomeCard></li>)}
      </ul> : <p className="text-sm text-gray-600">{homeQueue.in_pipeline.empty}</p>}
    </QueueSection>
    <div className="grid gap-4" aria-label="Invoice follow-ups" role="group">
      {invoiceQueues.length ? invoiceQueues.map(({ queue, rows }) => {
        const { label, color } = homeQueueStage(queue)
        return <QueueSection key={queue} title={label} color={color} href={homeQueue[queue].href} linkLabel="See all invoices">
          <ul className="space-y-2">{rows.map(item => <li key={item.id}>
            <HomeCard record={item} onOpen={() => inspect?.(item)}><InvoiceCardDetails item={item} /></HomeCard>
          </li>)}</ul>
        </QueueSection>
      }) : <QueueSection title="Upcoming meetings" color={upcomingStage.color} href="/commissions/list?lifecycle=booked"
        linkLabel="See all Bookings">
        {upcoming.length ? <ul className="space-y-2">{upcoming.map(item => <li key={item.eventId}>
          <HomeCard record={item}><BookingCardDetails item={item} /></HomeCard>
        </li>)}</ul> : <p className="text-sm text-gray-600">No booked meetings are coming up.</p>}
      </QueueSection>}
      <Link to="/commissions/new"
        className="flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-emerald-700 px-4 py-3 text-center font-semibold text-white hover:bg-emerald-800">
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-white/15">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="7" width="18" height="14" rx="2" />
            <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-4 4v6m-3-3h6" />
          </svg>
        </span>
        Create New Booking
      </Link>
    </div>
  </div>
}
