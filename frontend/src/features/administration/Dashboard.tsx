import { useMemo } from 'react'
import { BookingQuickSearch, useBookingBusinessDay, useCommissionEvents } from '../commissions'
import { ViewState } from '../../platform/ui'
import HomeBoard from './HomeBoard'
import { homeOutstandingPoints, homeWork, upcomingHomeBookings } from './home-work'

export default function Dashboard() {
  const resource = useCommissionEvents()
  const today = useBookingBusinessDay()
  const { items, upcoming, outstandingPoints } = useMemo(() => {
    const events = resource.data ?? []
    const date = new Date(today)
    return {
      items: homeWork(events, date),
      upcoming: upcomingHomeBookings(events, date),
      outstandingPoints: homeOutstandingPoints(events, date),
    }
  }, [resource.data, today])

  return <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
    <h1 className="sr-only">Home</h1>
    {resource.error
      ? <ViewState kind="unavailable" title="Home could not load booking and invoice data"
          action={<button type="button" onClick={resource.refetch}>Try again</button>} />
      : resource.data ? <HomeBoard items={items} upcoming={upcoming} outstandingPoints={outstandingPoints}
        bookingSearch={<BookingQuickSearch bookings={resource.data} />} />
        : <ViewState kind="loading" title="Loading bookings and invoices" />}
  </div>
}
