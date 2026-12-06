import type { ReactNode } from 'react'
import { formatEnteredDollars } from '../../platform/ui/currency'
import { formatDate } from '../../platform/ui/date'
import { CardNotesDisclosure } from './CardNotesDisclosure'
import { LineNotes, useLineNotes, type LineNotesScope } from './LineNotes'
import { LineSectionIcon, PipelineLineIcon } from './PipelineLineIcon'
import { BookingLifecycleLabel } from './BookingLifecycleLabel'
import { invoiceLifecycleStage } from './booking-lifecycle'
import { compareLineTypes } from './line-types'
import { isPipelineLinePlaceholder } from './planned-lines'
import { HOTEL_POINTS_STATUS_LABEL, pointsHotelId, resolvedHotelPointsStatus } from './hotel-points'
import { PAYMENT_STATUS_LABEL } from './payment-status'
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionNote, CommissionPoints } from './types'

const sectionColumns = 'grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 self-start'
const sectionDivider = 'border-t border-gray-200 pt-3'

function VendorNotes({ lineId, title, scope, bookingNotes, savedPointNotes = [], children }: {
  lineId: string
  title: string
  scope: LineNotesScope
  bookingNotes?: CommissionNote[]
  savedPointNotes?: CommissionPoints[]
  children: (notesButton: ReactNode) => ReactNode
}) {
  const pointsScope = scope === 'points'
  const parentType = pointsScope ? 'hotel_points' : 'line_item'
  const notes = useLineNotes(lineId, scope, bookingNotes?.filter(note => note.parent_id === lineId && note.parent_type === parentType))
  const section = pointsScope ? 'Points' : 'Financial'
  return <CardNotesDisclosure notes={{
    label: `${section} notes for ${title}`, count: (notes.data?.length ?? 0) + savedPointNotes.length,
    content: <LineNotes lineId={lineId} scope={scope} notes={notes} savedPointNotes={savedPointNotes} />,
  }}>{children}</CardNotesDisclosure>
}

function PipelineLineCard({ line, event, today, points, invoicesEligible, onEdit }: {
  line: CommissionLineItem
  event: CommissionEventWithLineItems
  today: Date
  points?: { hotel?: CommissionPoints; booking: CommissionPoints[] }
  invoicesEligible: boolean
  onEdit: (line: CommissionLineItem) => void
}) {
  const invoiceStage = invoiceLifecycleStage(event, line, today)
  const invoiceNeedsFollowUp = invoicesEligible && (invoiceStage === 'needs_invoice' || invoiceStage === 'awaiting_payment')
  const hotel = line.line_type === 'hotel'
  const paid = line.payment_status === 'paid'
  const showInvoice = invoicesEligible && !paid && line.payment_status !== 'pending_booking'
  const title = (hotel ? line.resort_hotel?.trim() || line.company_name.trim() : line.company_name.trim()) || 'Unnamed line'
  const subtitle = hotel ? line.hotel_flag : line.resort_hotel?.trim()
  const pointsStatus = resolvedHotelPointsStatus(line.hotel_points_status, points?.hotel)
  const knownPoints = pointsStatus === 'contracted_known' && points?.hotel?.points != null ? points.hotel : null

  return <article className="ta-panel w-full overflow-hidden !p-0">
    <header className="ta-card-header grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-2 sm:gap-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/15 sm:h-12 sm:w-12">
          <PipelineLineIcon type={line.line_type} className="h-[30px] w-[30px] sm:h-10 sm:w-10" />
          <span className="sr-only">{line.line_type}</span>
        </span>
        <div className="min-w-0 break-words">
          <h2 className="text-xl font-semibold leading-tight">{title}</h2>
          {subtitle && subtitle !== title && <p className="mt-0.5 text-sm text-white/90">{subtitle}</p>}
        </div>
      </div>
      <div role="group" aria-label="Vendor actions" className="flex items-center gap-1 sm:gap-2">
        <button type="button" aria-haspopup="dialog" aria-label={`Edit ${title}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/60 px-2.5 text-sm font-semibold text-white hover:bg-white/10"
          onClick={() => onEdit(line)}>
          <svg aria-hidden="true" className="hidden h-3.5 w-3.5 sm:block" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6 4 4M4 20l4.2-.8L20 7.4 16.6 4 4.8 15.8 4 20Z" /></svg>
          Edit
        </button>
        <VendorNotes lineId={line.id} title={title} scope="financials" bookingNotes={event.line_notes}>
          {notesButton => notesButton}
        </VendorNotes>
      </div>
    </header>
    {(paid || showInvoice || points) && <div className="space-y-3 px-4 py-3 sm:px-5">
      {paid && <div role="group" aria-label="Paid commission" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm tabular-nums">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor"
            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
          Paid
        </span>
        {line.commission_amount != null && <span className="font-semibold">{formatEnteredDollars(Number(line.commission_amount))}</span>}
        {line.paid_date && <time dateTime={line.paid_date}>{formatDate(line.paid_date)}</time>}
      </div>}
      {showInvoice && <div className={sectionColumns} role="group" aria-label="Invoice details">
        <LineSectionIcon section="invoices" />
        <dl className="flex flex-wrap gap-x-5 gap-y-2">
          <div>
            <dt className="text-xs text-gray-600">Invoice Status</dt>
            <dd className="mt-1 text-sm font-semibold">{invoiceNeedsFollowUp
              ? <BookingLifecycleLabel stage={invoiceStage} /> : PAYMENT_STATUS_LABEL[line.payment_status]}</dd>
          </div>
          {line.payment_status === 'invoiced' && <div>
            <dt className="text-xs text-gray-600">Invoice Sent</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums">{formatDate(line.invoice_sent_date)}</dd>
          </div>}
        </dl>
      </div>}
      {points && <VendorNotes lineId={line.id} title={title} scope="points" bookingNotes={event.line_notes}
        savedPointNotes={[...(points.hotel ? [points.hotel] : []), ...points.booking].filter(point => point.notes?.trim())}>
        {notesButton => <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4" role="group" aria-label="Points figures">
          <div className={paid || showInvoice ? `${sectionColumns} ${sectionDivider}` : sectionColumns}>
            <LineSectionIcon section="points" />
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
          </div>
          {notesButton}
        </div>}
      </VendorNotes>}
    </div>}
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
  const bookingPoints = points.filter(point => !hotelIds.has(pointsHotelId(point) ?? ''))

  return <section aria-label="Commission lines" className="grid gap-3">
    {lines.map(line => {
      const hotel = line.line_type === 'hotel' ? points.find(point => pointsHotelId(point) === line.id) : undefined
      const booking = line.id === bookingPointsHotelId ? bookingPoints : []
      const showPoints = line.line_type === 'hotel' && line.hotel_points_status !== 'unavailable' &&
        (line.hotel_points_status || hotel || booking.length)
      return <PipelineLineCard key={line.id} line={line} event={event} today={today} points={showPoints ? { hotel, booking } : undefined}
        invoicesEligible={invoicesEligible} onEdit={onEdit} />
    })}
  </section>
}
