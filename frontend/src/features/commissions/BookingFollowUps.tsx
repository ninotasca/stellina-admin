import { useRef, useState } from 'react'
import { getApiErrorMessage } from '../../platform/http'
import { formatEnteredDollars } from '../../platform/ui/currency'
import { formatDate, formatDateInputValue } from '../../platform/ui/date'
import { BookingLabDialog } from './BookingLabDialog'
import { calendarDaysSince, isAwaitingInvoicePayment } from './booking-lifecycle'
import { invoiceParty } from './invoice-party'
import { compareLineTypes } from './line-types'
import { outstandingBookingPoints, outstandingPointsLabel, type OutstandingPointsEntry } from './hotel-points'
import { isPipelineLinePlaceholder } from './planned-lines'
import { INVOICE_ICON_PATH } from '../../platform/ui/icon-paths'
import type { CommissionEventWithLineItems, CommissionLineItem } from './types'

const invoiceActions = {
  invoiced: { title: 'Needs Invoice', action: 'Mark Invoice Sent', dateLabel: 'Invoice Sent Date', error: 'Could not mark the invoice as sent.' },
  paid: { title: 'Awaiting Payment', action: 'Mark Payment Received', dateLabel: 'Payment Received Date', error: 'Could not record the payment.' },
} as const

type InvoiceAction = keyof typeof invoiceActions

export function BookingInvoiceActions({ event, status, onSave }: {
  event: CommissionEventWithLineItems
  status: InvoiceAction
  onSave: (line: CommissionLineItem, status: InvoiceAction, date: string) => Promise<void>
}) {
  const [selected, setSelected] = useState<CommissionLineItem | null>(null)
  const [date, setDate] = useState('')
  const [saving, setSaving] = useState(false)
  const saveInProgress = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const { title, action, dateLabel, error: saveError } = invoiceActions[status]
  const receivingPayment = status === 'paid'
  const today = new Date()
  const lines = event.line_items.filter(receivingPayment ? isAwaitingInvoicePayment : line =>
    line.payment_status !== 'paid' && line.payment_status !== 'cancelled' &&
    !isAwaitingInvoicePayment(line) && !isPipelineLinePlaceholder(line, event)).sort(compareLineTypes)

  return <>
    {lines.length > 0 && <section aria-label={title} className="ta-panel overflow-hidden !p-0">
      <header data-accent="red" className="ta-card-header flex items-center gap-3 px-4 py-3 sm:px-5">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor"
          strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={INVOICE_ICON_PATH} /></svg>
        <h2 className="text-xl font-semibold">{title}</h2>
      </header>
      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {lines.map(line => {
          const party = invoiceParty(line)
          const age = receivingPayment ? calendarDaysSince(line.invoice_sent_date, today) : null
          return <li key={line.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:px-5">
            <div className="min-w-0 flex-auto basis-36 sm:contents">
              <div className="min-w-0 break-words">
                <p className="font-semibold">{party.name}</p>
                {party.context && <p className="text-xs text-gray-600 dark:text-gray-300">{party.context}</p>}
                {age !== null && <p className="text-xs text-gray-600 dark:text-gray-300">
                  Sent {formatDate(line.invoice_sent_date)} · {Math.max(0, age)} {age === 1 ? 'day' : 'days'}
                  {line.payment_status === 'on_hold' && ' · On Hold'}
                </p>}
              </div>
              <p className="text-sm tabular-nums text-gray-700 dark:text-gray-300">
                {line.commission_amount == null ? 'Commission amount unavailable' : `${formatEnteredDollars(Number(line.commission_amount))} commission`}
              </p>
            </div>
            <button type="button" className="ta-primary" aria-haspopup="dialog" onClick={() => {
              setDate(formatDateInputValue(new Date()))
              setError(null)
              setSelected(line)
            }}>{action}</button>
          </li>
        })}
      </ul>
    </section>}
    {selected && <BookingLabDialog title={action} tealHeader hideClose busy={saving} onClose={() => setSelected(null)}>
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault()
        if (!date || saveInProgress.current) return
        saveInProgress.current = true
        setSaving(true)
        setError(null)
        try {
          await onSave(selected, status, date)
          setSelected(null)
        } catch (err) {
          setError(getApiErrorMessage(err, saveError))
        } finally {
          saveInProgress.current = false
          setSaving(false)
        }
      }}>
        <p className="break-words font-semibold">{invoiceParty(selected).name}</p>
        <label className="block space-y-1 text-sm font-medium">
          <span>{dateLabel}</span>
          <input type="date" required disabled={saving} value={date} onChange={event => setDate(event.target.value)} className="ta-control w-full" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="ta-control" disabled={saving} onClick={() => setSelected(null)}>Cancel</button>
          <button type="submit" className="ta-primary" disabled={saving}>{saving ? 'Saving…' : 'Confirm'}</button>
        </div>
      </form>
    </BookingLabDialog>}
  </>
}

function OutstandingPoints({ outstanding }: { outstanding: OutstandingPointsEntry[] }) {
  return <section aria-label="Outstanding points" className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
    <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 21V4m0 1c5-5 9 4 14 0v10c-5 4-9-4-14 0" /></svg>
      Outstanding Points
    </h2>
    <ul className="divide-y divide-gray-200">
      {outstanding.map(point => <li key={point.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5 text-sm">
        <span className="min-w-0 break-words">
          <span className="font-semibold">{point.name}</span>{point.flag && <span className="text-xs"> · {point.flag}</span>}
        </span>
        <span className="ml-auto text-right">{outstandingPointsLabel(point)}</span>
      </li>)}
    </ul>
  </section>
}

export function BookingFollowUps({ event }: { event: CommissionEventWithLineItems }) {
  const outstanding = outstandingBookingPoints(event, new Date())
  if (!outstanding.length) return null

  return <section className="ta-panel space-y-3" aria-label="Booking follow-ups">
    <OutstandingPoints outstanding={outstanding} />
  </section>
}
