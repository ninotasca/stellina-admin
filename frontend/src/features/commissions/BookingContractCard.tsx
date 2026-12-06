import { useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../platform/http'
import { formatEnteredDollars } from '../../platform/ui/currency'
import { formatDate } from '../../platform/ui/date'
import { COMMISSION_ICON_PATH } from '../../platform/ui/icon-paths'
import CurrencyInput from '../../platform/ui/CurrencyInput'
import { hasActualCommission } from './commission-amounts'
import { bookingLifecycleStage, calendarDaysSince, isAwaitingInvoicePayment } from './booking-lifecycle'
import { invoiceParty } from './invoice-party'
import { compareLineTypes } from './line-types'
import { LineTypeBadge } from './LineTypeBadge'
import { outstandingBookingPoints, outstandingPointsLabel } from './hotel-points'
import { BookingLifecycleLabel } from './BookingLifecycleLabel'
import type { CommissionEventWithLineItems } from './types'

function InvoiceFollowUps({ event, today }: { event: CommissionEventWithLineItems; today: Date }) {
  const lines = event.line_items.filter(line => line.payment_status !== 'paid' && line.payment_status !== 'cancelled')
    .sort(compareLineTypes)

  return <section aria-label="Invoice follow-ups" className="space-y-2 border-t border-gray-200 pt-3">
    <h3 className="text-sm font-semibold">Invoice follow-ups</h3>
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-2">
      {lines.map(line => {
        const party = invoiceParty(line)
        const awaitingPayment = isAwaitingInvoicePayment(line)
        const age = calendarDaysSince(awaitingPayment ? line.invoice_sent_date : event.depart_date, today)
        return <li key={line.id} className="min-w-0 rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold">{party.name}</p>
              {party.context && <p className="break-words text-xs text-gray-600 dark:text-gray-300">{party.context}</p>}
              <LineTypeBadge type={line.line_type} compact />
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-600 dark:text-gray-300">Commission Owed</p>
              <p className="font-semibold tabular-nums">
                {line.commission_amount == null ? '—' : formatEnteredDollars(Number(line.commission_amount))}
              </p>
            </div>
          </div>
          <dl className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-2 border-t border-gray-100 pt-2 text-xs dark:border-gray-800">
            <div>
              <dt className="text-gray-600 dark:text-gray-300">Payment Status</dt>
              <dd className="mt-0.5">
                <BookingLifecycleLabel stage={awaitingPayment ? 'awaiting_payment' : 'needs_invoice'} />
                {line.payment_status === 'on_hold' && <span className="ml-1 text-gray-600 dark:text-gray-300">On Hold</span>}
              </dd>
            </div>
            <div>
              <dt className="text-gray-600 dark:text-gray-300">Invoice Sent</dt>
              <dd className="mt-0.5 font-medium">{formatDate(line.invoice_sent_date)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-gray-600 dark:text-gray-300">Age</dt>
              <dd className="mt-0.5 whitespace-nowrap font-semibold tabular-nums">
                {age === null ? '—' : `${Math.max(0, age)} ${age === 1 ? 'day' : 'days'}`}
              </dd>
            </div>
          </dl>
        </li>
      })}
    </ul>
  </section>
}

function OutstandingPoints({ event, today }: { event: CommissionEventWithLineItems; today: Date }) {
  const outstanding = outstandingBookingPoints(event, today)
  if (!outstanding.length) return null

  return <section aria-label="Outstanding points" className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
    <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 21V4m0 1c5-5 9 4 14 0v10c-5 4-9-4-14 0" /></svg>
      Outstanding Points
    </h3>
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

export function BookingContractCard({ event, onSave }: {
  event: CommissionEventWithLineItems
  onSave: (amount: string | null) => Promise<string | null>
}) {
  const estimate = event.estimated_commission ?? null
  const today = new Date()
  const stage = bookingLifecycleStage(event, today)
  const [draft, setDraft] = useState(estimate ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const actualLines = event.line_items.filter(hasActualCommission)
  const hasActual = actualLines.length > 0
  const actualCents = actualLines.reduce((total, line) => total + Math.round(Number(line.commission_amount) * 100), 0)
  const canEstimate = event.booking_status === 'prospect' && !hasActual
  const amount = draft.trim()
  const valid = !amount || /^(?:\d{1,12}(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)
  const changed = (amount === '' ? null : Number(amount)) !== (estimate === null ? null : Number(estimate))

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (!canEstimate || !valid || !changed || saving) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const saved = await onSave(amount || null)
      if (amount && saved === null) {
        setError('The estimate is no longer available for this booking. Refresh to see its current commission.')
      } else {
        setDraft(saved ?? '')
        setMessage('Estimate saved.')
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the estimated commission. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return <section className="ta-panel !p-0" aria-label="Booking summary">
    <header className="ta-card-header flex items-center gap-3 px-4 py-3 sm:px-5" data-accent="green">
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/15">
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={COMMISSION_ICON_PATH} /></svg>
      </span>
      <h2 className="text-xl font-semibold leading-tight">{canEstimate || hasActual || estimate === null ? 'Commission' : 'Estimated Commission'}</h2>
    </header>
    <div className="space-y-3 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        {canEstimate ? <form className="order-2 min-w-0 flex-[1_1_15rem] space-y-2 sm:order-none" onSubmit={submit}>
          <div className="flex items-end gap-2">
            <label className="ta-field flex-1">Estimated Commission
              <span className="relative min-w-0">
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-600">$</span>
                <CurrencyInput value={draft} disabled={saving} placeholder="Enter amount"
                  className="ta-control w-full !pl-7 !text-xl font-semibold tabular-nums placeholder:text-base placeholder:font-normal placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  onChange={value => { setDraft(value); setMessage(''); setError('') }} />
              </span>
            </label>
            <button type="submit" className="ta-primary shrink-0" disabled={!valid || !changed || saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
          <p className="text-xs italic leading-5 text-gray-600">
            This is a high-level estimate for planning purposes and will be erased after actual commission is entered.
          </p>
          {!valid && <p className="text-sm text-red-700 dark:text-red-300">Enter a dollar amount with up to two decimal places.</p>}
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
        </form> : <div className="min-w-0">
          <p className="text-3xl font-semibold leading-tight tabular-nums [overflow-wrap:anywhere] sm:text-4xl">
            {hasActual ? formatEnteredDollars(actualCents / 100)
              : estimate !== null ? formatEnteredDollars(Number(estimate)) : '—'}
          </p>
        </div>}
        <span role="group" aria-label="Booking lifecycle" className="ml-auto text-base font-semibold">
          <BookingLifecycleLabel stage={stage} />
        </span>
      </div>
      {(stage === 'needs_invoice' || stage === 'awaiting_payment') && <InvoiceFollowUps event={event} today={today} />}
      <OutstandingPoints event={event} today={today} />
    </div>
  </section>
}
