import { formatEnteredDollars } from '../../platform/ui/currency'
import { formatDate } from '../../platform/ui/date'
import { STAR_ICON_PATH } from '../../platform/ui/icon-paths'
import { BookingEditIcon } from './BookingEditIcon'
import { VendorNotes } from './VendorNotes'
import { LineSectionIcon, PipelineLineIcon } from './PipelineLineIcon'
import { BookingLifecycleLabel } from './BookingLifecycleLabel'
import { invoiceLifecycleStage } from './booking-lifecycle'
import { compareLineTypes } from './line-types'
import { pointsHotelId } from './hotel-points'
import { isPipelineLinePlaceholder } from './planned-lines'
import { PAYMENT_STATUS_LABEL } from './payment-status'
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionPoints } from './types'

const sectionColumns = 'grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 self-start'

function VendorReceiptRow({ kind, amount, date }: { kind: 'invoice' | 'points'; amount?: string; date?: string | null }) {
  const invoice = kind === 'invoice'
  return <div role="group" aria-label={invoice ? 'Paid commission' : 'Received points'}
    className="grid min-w-0 grid-cols-[1.75rem_5.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 text-sm tabular-nums sm:gap-3">
    {invoice ? <LineSectionIcon section="financials" /> : <span aria-hidden="true" className="grid h-7 w-7 place-items-center text-gray-600">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={STAR_ICON_PATH} /></svg>
    </span>}
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor"
        strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
      {invoice ? 'Paid' : 'Received'}
    </span>
    <span className="font-semibold [overflow-wrap:anywhere]">{amount ?? '—'}</span>
    {date && <time dateTime={date}>{formatDate(date)}</time>}
  </div>
}

function PipelineLineCard({ line, event, today, bookingPoints, invoicesEligible, onEdit }: {
  line: CommissionLineItem
  event: CommissionEventWithLineItems
  today: Date
  bookingPoints?: CommissionPoints[]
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
  const hotelPoint = hotel ? event.points?.find(point => pointsHotelId(point) === line.id) : undefined
  const receivedPoints = [...(hotelPoint ? [hotelPoint] : []), ...(bookingPoints ?? [])].filter(point => point.received)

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
          <BookingEditIcon className="hidden h-3.5 w-3.5 sm:block" />
          Edit
        </button>
        <VendorNotes lineId={line.id} title={title} bookingNotes={event.line_notes}>
          {notesButton => notesButton}
        </VendorNotes>
      </div>
    </header>
    {(paid || showInvoice || receivedPoints.length > 0) && <div className="space-y-3 px-4 py-3 sm:px-5">
      {paid && <VendorReceiptRow kind="invoice" date={line.paid_date}
        amount={line.commission_amount == null ? undefined : formatEnteredDollars(Number(line.commission_amount))} />}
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
      {receivedPoints.map(point => <VendorReceiptRow key={point.id} kind="points" date={point.received_date}
        amount={point.points?.toLocaleString('en-US')} />)}
    </div>}
  </article>
}

export function PipelineLineCards({ event, bookingPointsByHotel, invoicesEligible, onEdit }: {
  event: CommissionEventWithLineItems
  bookingPointsByHotel: ReadonlyMap<string | null, CommissionPoints[]>
  invoicesEligible: boolean
  onEdit: (line: CommissionLineItem) => void
}) {
  const today = new Date()
  const lines = event.line_items.filter(line => !isPipelineLinePlaceholder(line, event)).sort(compareLineTypes)
  if (!lines.length) return null

  return <section aria-label="Commission lines" className="grid gap-3">
    {lines.map(line => <PipelineLineCard key={line.id} line={line} event={event} today={today}
      bookingPoints={bookingPointsByHotel.get(line.id)} invoicesEligible={invoicesEligible} onEdit={onEdit} />)}
  </section>
}
