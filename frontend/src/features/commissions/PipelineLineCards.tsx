import type { ReactNode } from 'react'
import { formatEnteredDollars } from '../../platform/ui/currency'
import { formatDate } from '../../platform/ui/date'
import { CardNotesDisclosure } from './CardNotesDisclosure'
import { LineNotes, useLineNotes, type LineNotesScope } from './LineNotes'
import { LineSectionIcon, PipelineLineIcon } from './PipelineLineIcon'
import { BookingLifecycleLabel } from './BookingLifecycleLabel'
import { invoiceLifecycleStage } from './booking-lifecycle'
import { compareLineTypes } from './line-types'
import { LINE_FINANCIAL_LABEL } from './commission-amounts'
import { HOTEL_POINTS_STATUS_LABEL, outstandingBookingPoints, pointsHotelId, resolvedHotelPointsStatus } from './hotel-points'
import { PAYMENT_STATUS_LABEL } from './payment-status'
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionNote, CommissionPoints } from './types'

function hasLineDateOverrides(line: CommissionLineItem, event: CommissionEventWithLineItems) {
  return Boolean((line.arrival_date && line.arrival_date !== event.arrival_date) ||
    (line.depart_date && line.depart_date !== event.depart_date))
}

export function isPipelineLinePlaceholder(line: CommissionLineItem, event: CommissionEventWithLineItems) {
  const vendor = line.company_name.trim()
  return !line.resort_hotel?.trim() &&
    (!vendor || (line.line_type === 'hotel' && (vendor === event.client_company_name?.trim() || vendor === 'Hotel'))) &&
    !hasLineDateOverrides(line, event) &&
    line.revenue == null && line.commission_pct == null && line.commission_amount == null && line.total_contract_value == null &&
    !line.hotel_flag && !line.hotel_points_status &&
    !line.invoice_sent_date && !line.paid_date && (line.payment_status === 'upcoming' || line.payment_status === 'pending_booking')
}

const rowColumns = 'grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 sm:gap-x-4'
const sectionColumns = 'grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 self-start'
const sectionDivider = 'border-t border-gray-200 pt-3'

function LineSectionNotes({ lineId, title, scope, bookingNotes, savedPointNotes = [], children }: {
  lineId: string
  title: string
  scope: LineNotesScope
  bookingNotes?: CommissionNote[]
  savedPointNotes?: CommissionPoints[]
  children: ReactNode
}) {
  const pointsScope = scope === 'points'
  const parentType = pointsScope ? 'hotel_points' : 'line_item'
  const notes = useLineNotes(lineId, scope, bookingNotes?.filter(note => note.parent_id === lineId && note.parent_type === parentType))
  const section = pointsScope ? 'Points' : 'Financial'
  return <CardNotesDisclosure notes={{
    label: `${section} notes for ${title}`, count: (notes.data?.length ?? 0) + savedPointNotes.length,
    content: <LineNotes lineId={lineId} scope={scope} notes={notes} savedPointNotes={savedPointNotes} />,
  }}>
    {notesButton => <div className={rowColumns} role="group" aria-label={pointsScope ? 'Points figures' : 'Financial figures'}>
      <div className={pointsScope ? `${sectionColumns} ${sectionDivider}` : sectionColumns}>
        <LineSectionIcon section={scope} />
        {children}
      </div>
      <div className="justify-self-end">{notesButton}</div>
    </div>}
  </CardNotesDisclosure>
}

function PipelineLineCard({ line, event, today, points, hasOutstandingPoints, invoicesEligible, onEdit }: {
  line: CommissionLineItem
  event: CommissionEventWithLineItems
  today: Date
  points?: { hotel?: CommissionPoints; booking: CommissionPoints[] }
  hasOutstandingPoints: boolean
  invoicesEligible: boolean
  onEdit: (line: CommissionLineItem) => void
}) {
  const invoiceStage = invoiceLifecycleStage(event, line, today)
  const invoiceNeedsFollowUp = invoiceStage === 'needs_invoice' || invoiceStage === 'awaiting_payment'
  const hotel = line.line_type === 'hotel'
  const showInvoice = invoicesEligible && line.payment_status !== 'pending_booking'
  const title = (hotel ? line.resort_hotel?.trim() || line.company_name.trim() : line.company_name.trim()) || 'Unnamed line'
  const subtitle = hotel ? line.hotel_flag : line.resort_hotel?.trim()
  const pointsStatus = resolvedHotelPointsStatus(line.hotel_points_status, points?.hotel)
  const knownPoints = pointsStatus === 'contracted_known' && points?.hotel?.points != null ? points.hotel : null
  const amounts = [
    { label: LINE_FINANCIAL_LABEL.revenue, value: line.revenue == null ? null : formatEnteredDollars(Number(line.revenue)) },
    { label: LINE_FINANCIAL_LABEL.commission_pct, value: line.commission_pct == null ? null : `${Number(line.commission_pct)}%` },
    { label: LINE_FINANCIAL_LABEL.commission_amount, value: line.commission_amount == null ? null : formatEnteredDollars(Number(line.commission_amount)) },
  ].filter(field => field.value !== null)

  return <article className="ta-panel w-full !p-0">
    <header className={`ta-card-header ${rowColumns} px-4 py-3 sm:px-5`}
      data-accent={invoiceNeedsFollowUp || hasOutstandingPoints ? 'red' : 'slate'}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/15">
            <PipelineLineIcon type={line.line_type} className="h-5 w-5" />
            <span className="sr-only">{line.line_type}</span>
          </span>
          <div className="min-w-0 break-words">
            <h2 className="text-xl font-semibold leading-tight">{title}</h2>
            {subtitle && subtitle !== title && <p className="mt-0.5 text-sm text-white/90">{subtitle}</p>}
          </div>
        </div>
        {line.total_contract_value != null && <dl className="min-w-0">
          <dt className="text-xs text-white/90">{LINE_FINANCIAL_LABEL.total_contract_value}</dt>
          <dd className="mt-1 break-words text-sm font-semibold tabular-nums">{formatEnteredDollars(Number(line.total_contract_value))}</dd>
        </dl>}
      </div>
      <button type="button" aria-haspopup="dialog" aria-label={`Edit ${title}`}
        className="inline-flex min-h-11 items-center gap-2 justify-self-end rounded-lg border border-white/60 px-3 text-sm font-semibold text-white hover:bg-white/10"
        onClick={() => onEdit(line)}>
        <svg aria-hidden="true" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6 4 4M4 20l4.2-.8L20 7.4 16.6 4 4.8 15.8 4 20Z" /></svg>
        Edit
      </button>
    </header>
    <div className="space-y-3 px-4 py-3 sm:px-5">
      <LineSectionNotes lineId={line.id} title={title} scope="financials" bookingNotes={event.line_notes}>
        {amounts.length > 0 ? <dl className="grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
          {amounts.map(field => <div key={field.label} className="min-w-0">
            <dt className="text-xs text-gray-600">{field.label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold tabular-nums">{field.value}</dd>
          </div>)}
        </dl> : <p className="text-xs text-gray-600">Financials</p>}
      </LineSectionNotes>
      {showInvoice && <div className={rowColumns} role="group" aria-label="Invoice details">
        <div className={`${sectionColumns} ${sectionDivider}`}>
          <LineSectionIcon section="invoices" />
          <dl className="flex flex-wrap gap-x-5 gap-y-2">
            <div>
              <dt className="text-xs text-gray-600">Invoice Status</dt>
              <dd className="mt-1 text-sm font-semibold">{invoiceNeedsFollowUp
                ? <BookingLifecycleLabel stage={invoiceStage} /> : PAYMENT_STATUS_LABEL[line.payment_status]}</dd>
            </div>
            {(line.payment_status === 'invoiced' || line.payment_status === 'paid') && <div>
              <dt className="text-xs text-gray-600">Invoice Sent</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums">{formatDate(line.invoice_sent_date)}</dd>
            </div>}
            {line.payment_status === 'paid' && <div>
              <dt className="text-xs text-gray-600">Payment Received Date</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums">{formatDate(line.paid_date)}</dd>
            </div>}
          </dl>
        </div>
      </div>}
      {points && <LineSectionNotes lineId={line.id} title={title} scope="points" bookingNotes={event.line_notes}
        savedPointNotes={[...(points.hotel ? [points.hotel] : []), ...points.booking].filter(point => point.notes?.trim())}>
        <dl aria-label="Available points" className="flex flex-wrap gap-x-5 gap-y-2">
          <div>
            <dt className="text-xs text-gray-600">Hotel Points</dt>
            <dd className="mt-1 break-words text-sm font-semibold tabular-nums">
              {HOTEL_POINTS_STATUS_LABEL[pointsStatus]}
            </dd>
          </div>
          {knownPoints && <>
            <div>
              <dt className="text-xs text-gray-600">Number of Points</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums">{knownPoints.points?.toLocaleString('en-US')}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-600">Received</dt>
              <dd className="mt-1">
                <span className="inline-flex px-2 py-0.5 text-xs font-semibold text-gray-700">
                  {knownPoints.received ? 'Yes' : 'No'}
                </span>
              </dd>
            </div>
          </>}
        </dl>
      </LineSectionNotes>}
    </div>
  </article>
}

export function PipelineLineCards({ event, invoicesEligible, onEdit }: {
  event: CommissionEventWithLineItems
  invoicesEligible: boolean
  onEdit: (line: CommissionLineItem) => void
}) {
  const today = new Date()
  const lines = event.line_items.filter(line => !isPipelineLinePlaceholder(line, event)).sort(compareLineTypes)
  if (!lines.length) return null

  const hotelIds = new Set(lines.filter(line => line.line_type === 'hotel').map(line => line.id))
  const bookingPointsHotelId = lines.find(line => line.line_type === 'hotel' && line.hotel_points_status !== 'unavailable')?.id
  const points = event.points ?? []
  const outstandingPoints = new Set(outstandingBookingPoints(event, today).map(point => point.id))
  const bookingPoints = points.filter(point => !hotelIds.has(pointsHotelId(point) ?? ''))

  return <section aria-label="Commission lines" className="grid gap-3">
    {lines.map(line => {
      const hotel = line.line_type === 'hotel' ? points.find(point => pointsHotelId(point) === line.id) : undefined
      const booking = line.id === bookingPointsHotelId ? bookingPoints : []
      const showPoints = line.line_type === 'hotel' && line.hotel_points_status !== 'unavailable' &&
        (line.hotel_points_status || hotel || booking.length)
      return <PipelineLineCard key={line.id} line={line} event={event} today={today} points={showPoints ? { hotel, booking } : undefined}
        hasOutstandingPoints={outstandingPoints.has(line.id) ||
          Boolean(showPoints && booking.some(point => outstandingPoints.has(`booking:${point.id}`)))}
        invoicesEligible={invoicesEligible} onEdit={onEdit} />
    })}
  </section>
}
