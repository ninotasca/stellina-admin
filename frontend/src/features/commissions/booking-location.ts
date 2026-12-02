import type { CommissionEventWithLineItems } from './types'

type BookingDestination = Pick<CommissionEventWithLineItems, 'destinations' | 'destination'>
type BookingLocation = BookingDestination & Pick<CommissionEventWithLineItems, 'hotels_considered'>

export function bookingDestination(booking: BookingDestination): string {
  return booking.destinations?.filter(Boolean).join(' · ') || booking.destination || ''
}

export function bookingLocation(booking: BookingLocation): string {
  const winner = booking.hotels_considered?.find(hotel => hotel.status === 'winner' && hotel.name.trim())
  const selected = winner ?? booking.hotels_considered?.find(hotel =>
    hotel.is_selected && hotel.status !== 'no_longer_considered' && hotel.name.trim())
  return selected?.name.trim() || bookingDestination(booking)
}
