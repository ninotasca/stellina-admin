import { STAGE_COLOR } from './status-colors'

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
    rule: 'The booking is Definite, the meeting has ended, and every required invoice has been sent or paid. At least one sent invoice is still unpaid.',
  },
  {
    key: 'needs_invoice',
    label: 'Needs Invoice',
    color: STAGE_COLOR.tentative,
    rule: 'The booking is Definite, the meeting has ended, and at least one required invoice has not been sent. This stage takes precedence even if another invoice is awaiting payment.',
  },
  {
    key: 'running',
    label: 'Running',
    color: '#0d9488',
    rule: 'The booking is Definite and today falls between the meeting start and end dates, including both dates.',
  },
  {
    key: 'coming_soon',
    label: 'Coming Soon',
    color: '#0891b2',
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
    color: '#9333ea',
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
    color: STAGE_COLOR.cancelled,
    rule: 'The booking status is Cancelled or Lost, regardless of the meeting dates or invoice activity.',
  },
  {
    key: 'needs_review',
    label: 'Needs Review',
    color: '#64748b',
    rule: 'The booking cannot be classified reliably. Examples include missing or conflicting dates, a Prospect or Tentative meeting whose start date has passed, or an ended meeting with no commission lines and no confirmation that invoices are unnecessary.',
  },
] as const
