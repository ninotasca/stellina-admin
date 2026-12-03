import type { PaymentStatus } from './types'

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending_booking: 'Pending Booking',
  upcoming: 'Upcoming',
  invoiced: 'Invoiced',
  paid: 'Paid',
  on_hold: 'On Hold',
  cancelled: 'Cancelled',
}

export const PAYMENT_STATUS_OPTIONS = (Object.keys(PAYMENT_STATUS_LABEL) as PaymentStatus[])
  .map(value => ({ value, label: PAYMENT_STATUS_LABEL[value] }))
