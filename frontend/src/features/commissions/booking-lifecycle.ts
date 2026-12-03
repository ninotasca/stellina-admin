import { STAGE_COLOR } from './status-colors'
import type { CommissionEventWithLineItems, CommissionLineItem } from './types'

export const BOOKING_LIFECYCLE_STAGES = [
  {
    key: 'completed',
    label: 'Completed',
    color: STAGE_COLOR.paid,
    rule: 'The booking is Definite, the meeting has ended, and every required commission invoice is paid. An ended Definite booking can also be Completed if no invoices are required.',
  },
  {
    key: 'awaiting_payment',
    label: 'Awaiting Payment',
    color: STAGE_COLOR.invoiced,
    rule: 'The booking is Definite, the meeting has ended, and every unpaid invoice has a recorded sent date. At least one invoice is still unpaid.',
  },
  {
    key: 'needs_invoice',
    label: 'Needs Invoice',
    color: '#dc2626',
    rule: 'The booking is Definite, the meeting has ended, and at least one unpaid commission line has no recorded invoice sent date. This stage takes precedence even if another invoice is awaiting payment.',
  },
  {
    key: 'operating',
    label: 'Operating',
    color: '#7c3aed',
    rule: 'The booking is Definite and today falls between the meeting start and end dates, including both dates.',
  },
  {
    key: 'coming_soon',
    label: 'Coming Soon',
    color: '#0d9488',
    rule: 'The booking is Definite and starts in 1–30 calendar days. It also qualifies for the Booked filter.',
  },
  {
    key: 'booked',
    label: 'Booked',
    color: STAGE_COLOR.booked,
    rule: 'The booking is Definite and starts more than 30 calendar days from today. The Booked filter covers all future Definite meetings, including Coming Soon.',
  },
  {
    key: 'in_pipeline',
    label: 'In Pipeline',
    color: STAGE_COLOR.tentative,
    rule: 'The booking is a Prospect or Tentative and the meeting start date is in the future.',
  },
  {
    key: 'on_hold',
    label: 'On Hold',
    color: STAGE_COLOR.on_hold,
    rule: 'The booking status is On Hold, regardless of the meeting dates or invoice activity.',
  },
  {
    key: 'lost',
    label: 'Lost',
    color: STAGE_COLOR.lost,
    rule: 'The booking status is Cancelled or Lost, regardless of the meeting dates or invoice activity.',
  },
  {
    key: 'needs_review',
    label: 'Needs Review',
    color: '#7f1538',
    rule: 'The booking cannot be classified reliably. Examples include missing or conflicting dates, a Prospect or Tentative meeting whose start date has passed, or an ended meeting with no commission lines and no confirmation that invoices are unnecessary.',
  },
] as const

export type BookingLifecycleStage = typeof BOOKING_LIFECYCLE_STAGES[number]['key']
export const QUICK_BOOKING_LIFECYCLE_STAGES = BOOKING_LIFECYCLE_STAGES.filter(({ key }) =>
  key !== 'on_hold' && key !== 'lost' && key !== 'needs_review')

export function initialLifecycleSelection(value: string | null, defaults: readonly BookingLifecycleStage[]): Set<BookingLifecycleStage> {
  const stage = BOOKING_LIFECYCLE_STAGES.find(item => item.key === value)
  return new Set(stage ? [stage.key] : defaults)
}
type LifecycleBooking = Pick<CommissionEventWithLineItems, 'booking_status' | 'arrival_date' | 'depart_date' | 'line_items'>
const DAY_MS = 86_400_000

export function matchesBookingLifecycle(stage: BookingLifecycleStage, selection: ReadonlySet<BookingLifecycleStage>): boolean {
  return selection.has(stage) || (stage === 'coming_soon' && selection.has('booked'))
}

export function isAwaitingInvoicePayment(line: CommissionLineItem): boolean {
  return line.payment_status !== 'paid' && line.payment_status !== 'cancelled' &&
    calendarDay(line.invoice_sent_date) !== null
}

function invoicePaymentStage(line: CommissionLineItem): BookingLifecycleStage | null {
  if (line.payment_status === 'cancelled') return 'lost'
  if (line.payment_status === 'paid') return 'completed'
  return isAwaitingInvoicePayment(line) ? 'awaiting_payment' : null
}

export function invoiceLifecycleStage(booking: LifecycleBooking, line: CommissionLineItem, today: Date): BookingLifecycleStage {
  return invoicePaymentStage(line) ?? bookingLifecycleStage({ ...booking, line_items: [line] }, today)
}

export function matchesInvoiceLifecycle(booking: LifecycleBooking, line: CommissionLineItem, today: Date,
  selection: ReadonlySet<BookingLifecycleStage>): boolean {
  const paymentStage = invoicePaymentStage(line)
  if (paymentStage === 'lost') return selection.has(paymentStage)
  return (paymentStage !== null && selection.has(paymentStage)) ||
    matchesBookingLifecycle(bookingLifecycleStage({ ...booking, line_items: [line] }, today), selection)
}

function calendarDay(value: string | null): number | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return null
  return timestamp
}

export function calendarDaysSince(value: string | null, today: Date): number | null {
  const day = calendarDay(value)
  if (day === null) return null
  const currentDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return (currentDay - day) / DAY_MS
}

export function canInvoiceBooking(booking: Pick<LifecycleBooking, 'booking_status' | 'depart_date'>, today = new Date()): boolean {
  const age = calendarDaysSince(booking.depart_date, today)
  return booking.booking_status === 'definite' && age !== null && age > 0
}

export function bookingLifecycleStage(booking: LifecycleBooking, today: Date): BookingLifecycleStage {
  const { booking_status: status, arrival_date, depart_date, line_items } = booking
  if (status === 'cancelled' || status === 'lost') return 'lost'
  if (status === 'on_hold') return 'on_hold'

  const start = calendarDay(arrival_date)
  const end = calendarDay(depart_date)
  const currentDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  if (start === null || (depart_date && end === null) || (end !== null && end < start)) return 'needs_review'
  if (status === 'prospect' || status === 'tentative') return start > currentDay ? 'in_pipeline' : 'needs_review'
  if (end === null) return 'needs_review'

  if (start > currentDay) return start - currentDay <= 30 * DAY_MS ? 'coming_soon' : 'booked'
  if (end >= currentDay) return 'operating'

  const requiredLines = line_items.filter(line => line.payment_status !== 'cancelled')
  if (!requiredLines.length) return 'needs_review'
  const unpaid = requiredLines.filter(line => line.payment_status !== 'paid')
  if (!unpaid.length) return 'completed'
  return unpaid.some(line => !isAwaitingInvoicePayment(line))
    ? 'needs_invoice'
    : 'awaiting_payment'
}
