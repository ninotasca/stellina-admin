import { bookingDestination } from './booking-location'
import type { CommissionEventWithLineItems, CommissionLineItem } from './types'

export function bookingSearchText(booking: CommissionEventWithLineItems): string {
  return [
    booking.meeting_name,
    booking.client_company_name,
    booking.primary_contact_name,
    bookingDestination(booking),
  ].filter(Boolean).join(' ').toLowerCase()
}

export function matchesBookingLineSearch(query: string, bookingText: string, line: CommissionLineItem): boolean {
  return `${bookingText} ${line.company_name ?? ''} ${line.line_type === 'hotel' && line.payment_status !== 'cancelled' ? line.resort_hotel ?? '' : ''}`
    .toLowerCase().includes(query)
}

export function matchesBookingSearch(query: string, booking: CommissionEventWithLineItems): boolean {
  const text = bookingSearchText(booking)
  return text.includes(query) || booking.line_items.some(line => matchesBookingLineSearch(query, text, line))
}
