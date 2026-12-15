import { calendarDaysSince } from './booking-lifecycle'
import { countPlannedLines } from './planned-lines'
import type { CommissionEventWithLineItems, CommissionLineItem, LineType, PaymentStatus } from './types'

export const MEETING_STATUS = {
  prospect: 'Prospect', tentative: 'Tentative', definite: 'Definite', operating: 'Operating',
  ended: 'Complete', on_hold: 'On Hold', cancelled: 'Cancelled', lost: 'Lost',
} as const
export type MeetingStatus = keyof typeof MEETING_STATUS

export const INVOICE_STATUS = {
  needs_invoice: 'Needs Invoice', awaiting_payment: 'Awaiting Payment', completed: 'Paid',
  needs_review: 'Needs Attention', on_hold: 'On Hold', cancelled: 'Cancelled',
  not_due: 'Not due', no_commission: 'No commission',
} as const
export type InvoiceStatus = keyof typeof INVOICE_STATUS
export type WorkAction = 'needs_invoice' | 'awaiting_payment' | 'needs_review'

export const ATTENTION_RULES = {
  A01: 'Correct the meeting date range.',
  A02: 'Add the missing meeting date.',
  A03: 'The scheduled start has arrived. Confirm, reschedule or close the booking.',
  A04: 'Add the planned vendor or remove it from the booking plan.',
  A05: 'Confirm the payee and commission, or record a verified zero amount.',
  A06: 'Verify the missing invoice or receipt date.',
  A07: 'Reconcile the payment status with the recorded dates.',
  A08: 'Verify the invoice and receipt dates.',
  A09: 'Check whether these vendor lines represent the same invoice.',
  A10: 'Review the scheduled dates for this held booking.',
  A11: 'Review the remaining financial activity on this cancelled or lost booking.',
  A12: 'Verify the advance against the agreed deal terms before following up.',
  A16: 'Verify the financial activity recorded against zero commission.',
} as const
export type AttentionRule = keyof typeof ATTENTION_RULES

const pacificDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
})

// Use a calendar date value compatible with the existing date-only helpers.
export function bookingBusinessDay(now = new Date()): Date {
  const [month, day, year] = pacificDate.format(now).split('/').map(Number)
  return new Date(year, month - 1, day)
}

function namedVendor(event: CommissionEventWithLineItems, line: CommissionLineItem) {
  const excludedNames = new Set([event.client_company_name?.trim().toLowerCase(), line.line_type, 'tbd', 'unknown', '—'])
  return [line.company_name, line.resort_hotel].some(name => {
    const normalized = name?.trim().toLowerCase()
    return Boolean(normalized && !excludedNames.has(normalized))
  })
}

type InvoiceResult = { status: InvoiceStatus; reasons: AttentionRule[] }
type BookingResult = {
  status: MeetingStatus; startsIn: number | null; inPipeline: boolean
  reasons: AttentionRule[]; meetingReasons: AttentionRule[]; missingVendors: LineType[]; invoices: Map<string, InvoiceResult>; complete: 'paid' | 'no_commission' | null
}

export function assessBooking(event: CommissionEventWithLineItems, today = bookingBusinessDay()): BookingResult {
  const start = calendarDaysSince(event.arrival_date, today)
  const end = calendarDaysSince(event.depart_date, today)
  const invalid = Boolean((event.arrival_date && start === null) || (event.depart_date && end === null) ||
    (start !== null && end !== null && end > start))
  const saved = event.booking_status
  const closed = saved === 'cancelled' || saved === 'lost'
  const pipeline = saved === 'prospect' || saved === 'tentative'
  const dateReady = !invalid && start !== null && end !== null
  const status = saved === 'definite' && dateReady && start >= 0
    ? end > 0 ? 'ended' : 'operating'
    : saved
  const reasons: AttentionRule[] = []
  if (!closed && invalid) reasons.push('A01')
  if (saved === 'definite' && !invalid && !dateReady) reasons.push('A02')
  if (pipeline && start !== null && start >= 0) reasons.push('A03')
  if (saved === 'on_hold' && start !== null && start >= 0) reasons.push('A10')

  const active = event.line_items.filter(line => line.payment_status !== 'cancelled')
  const named = active.filter(line => namedVendor(event, line))
  const savedVendors = countPlannedLines(named.map(line => line.line_type))
  const missingVendors = [...countPlannedLines(event.considerations ?? [])]
    .flatMap(([type, count]) => Array<LineType>(Math.max(0, count - (savedVendors.get(type) ?? 0))).fill(type))
  if (saved === 'definite' && dateReady && start >= -7 && missingVendors.length) reasons.push('A04')
  if (status === 'ended' && named.length === 0 && !missingVendors.length) reasons.push('A05')

  const financialKey = (line: CommissionLineItem) => [
    line.line_type, line.company_name?.trim().toLowerCase(), line.resort_hotel?.trim().toLowerCase(),
    line.arrival_date, line.depart_date, line.commission_amount, line.invoice_sent_date, line.paid_date,
  ].join('|')
  const duplicates = new Map<string, number>()
  for (const line of named) {
    const key = financialKey(line)
    duplicates.set(key, (duplicates.get(key) ?? 0) + 1)
  }

  const invoices = new Map<string, InvoiceResult>()
  for (const line of event.line_items) {
    const lineReasons: AttentionRule[] = []
    const sent = calendarDaysSince(line.invoice_sent_date, today)
    const paid = calendarDaysSince(line.paid_date, today)
    const cancelled = line.payment_status === 'cancelled'
    const hasFacts = Boolean(line.invoice_sent_date || line.paid_date || line.payment_status === 'invoiced' || line.payment_status === 'paid')
    const hasVendor = namedVendor(event, line)
    const amount = String(line.commission_amount ?? '').trim() ? Number(line.commission_amount) : null
    if ((closed || cancelled) && hasFacts) lineReasons.push('A11')
    if (hasFacts && (!hasVendor || amount === null || !Number.isFinite(amount) || amount < 0)) lineReasons.push('A05')
    const financialInputs = [line.revenue, line.commission_amount, line.commission_pct, line.total_contract_value]
      .some(value => value !== null && value !== undefined && String(value).trim() !== '')
    if (!cancelled && !closed && !hasVendor && financialInputs && !lineReasons.includes('A05')) lineReasons.push('A05')
    if (amount === 0 && hasFacts) lineReasons.push('A16')
    if ((line.payment_status === 'invoiced' && sent === null) ||
      (line.payment_status === 'paid' && paid === null)) lineReasons.push('A06')
    if (paid !== null && line.payment_status !== 'paid') lineReasons.push('A07')
    if ((line.invoice_sent_date && sent === null) || (line.paid_date && paid === null) ||
      (sent !== null && sent < 0) || (paid !== null && (paid < 0 || sent === null || paid > sent))) lineReasons.push('A08')
    if (pipeline && hasFacts) lineReasons.push('A12')
    if (!cancelled && hasVendor && (duplicates.get(financialKey(line)) ?? 0) > 1) lineReasons.push('A09')
    if (!cancelled && hasVendor && status === 'ended' && (amount === null || !Number.isFinite(amount) || amount < 0) &&
      !lineReasons.includes('A05')) lineReasons.push('A05')

    const staleSentStatus = sent !== null && !lineReasons.length &&
      (line.payment_status === 'upcoming' || line.payment_status === 'pending_booking')
    let invoiceStatus: InvoiceStatus = 'not_due'
    if (lineReasons.length) invoiceStatus = 'needs_review'
    else if (cancelled || closed) invoiceStatus = 'cancelled'
    else if (line.payment_status === 'on_hold') invoiceStatus = 'on_hold'
    else if (line.payment_status === 'paid') invoiceStatus = 'completed'
    else if (sent !== null) invoiceStatus = 'awaiting_payment'
    else if (hasVendor && amount === 0) invoiceStatus = 'no_commission'
    else if (status === 'ended' && hasVendor) invoiceStatus = 'needs_invoice'
    if (staleSentStatus) lineReasons.push('A07')
    invoices.set(line.id, { status: invoiceStatus, reasons: lineReasons })
  }

  const allReasons = [...new Set([...reasons, ...[...invoices.values()].flatMap(result => result.reasons)])]
  const hasPayments = named.some(line => invoices.get(line.id)?.status === 'completed')
  const settled = status === 'ended' && named.length > 0 && allReasons.length === 0 &&
    named.every(line => ['completed', 'no_commission'].includes(invoices.get(line.id)!.status))
  return {
    status, startsIn: status === 'definite' && dateReady && start < 0 ? -start : null,
    inPipeline: pipeline && !invalid && (start === null || start < 0),
    reasons: allReasons, meetingReasons: reasons, missingVendors, invoices, complete: settled ? hasPayments ? 'paid' : 'no_commission' : null,
  }
}

export function isUpcomingInvoice(event: CommissionEventWithLineItems, line: CommissionLineItem, assessment: BookingResult) {
  return (assessment.startsIn !== null || assessment.status === 'operating') &&
    assessment.invoices.get(line.id)?.status === 'not_due' && namedVendor(event, line)
}

export function bookingActions(assessment: BookingResult, lines: readonly CommissionLineItem[]): WorkAction[] {
  const states = lines.map(line => assessment.invoices.get(line.id)?.status)
  const actions: WorkAction[] = []
  if (assessment.meetingReasons.length || lines.some(line => assessment.invoices.get(line.id)?.reasons.length)) actions.push('needs_review')
  if (states.includes('needs_invoice')) actions.push('needs_invoice')
  if (states.includes('awaiting_payment')) actions.push('awaiting_payment')
  return actions
}

// Correction-only checks: callers activate these after a status/date edit so
// unrelated edits can preserve historical records without rewriting facts.
export function invoiceCorrectionErrors(status: PaymentStatus, invoice: string, payment: string, today = bookingBusinessDay()) {
  const errors: { invoice?: string; payment?: string } = {}
  const needsInvoice = status === 'invoiced' || status === 'paid'
  const allowsInvoice = needsInvoice || status === 'on_hold'
  if (needsInvoice && !invoice) errors.invoice = 'Enter the actual Invoice Sent date.'
  else if (!allowsInvoice && invoice) errors.invoice = 'Clear the invoice sent date or choose a status that reflects a sent invoice.'
  if (status === 'paid' && !payment) errors.payment = 'Enter the actual Payment Received Date.'
  else if (status !== 'paid' && payment) errors.payment = 'Clear the payment date or change the status back to Paid.'
  for (const [field, value] of [['invoice', invoice], ['payment', payment]] as const) {
    if (!value || errors[field]) continue
    const age = calendarDaysSince(value, today)
    if (age === null) errors[field] = 'Enter a valid calendar date.'
    else if (age < 0) errors[field] = 'Use an actual date, not a future date.'
  }
  if (payment && !errors.payment && (!invoice || (!errors.invoice && payment < invoice))) {
    errors.payment = 'Payment must be on or after the invoice date.'
  }
  return errors
}
