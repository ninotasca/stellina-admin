import type { CommissionEventWithLineItems } from './types'

type BookingDestination = Pick<CommissionEventWithLineItems, 'destinations' | 'destination'>
type BookingLocation = BookingDestination & Pick<CommissionEventWithLineItems, 'line_items' | 'client_company_name'>

export function bookingDestination(booking: BookingDestination): string {
  return booking.destinations?.filter(Boolean).join(' · ') || booking.destination || ''
}

export function bookingLocation(booking: BookingLocation): string {
  const client = booking.client_company_name?.trim().toLowerCase()
  const names = new Map<string, string>()
  for (const line of booking.line_items) {
    if (line.line_type !== 'hotel' || line.payment_status === 'cancelled') continue
    const name = line.resort_hotel?.trim()
    const key = name?.toLowerCase()
    if (name && key && key !== client && key !== 'hotel' && key !== 'tbd' && !names.has(key)) {
      names.set(key, name)
    }
  }
  return [...names.values()].join(' · ') || bookingDestination(booking)
}
