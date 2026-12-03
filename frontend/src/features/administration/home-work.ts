import {
  BOOKING_LIFECYCLE_STAGES, bookingLifecycleStage, bookingLocation, invoiceParty, isAwaitingInvoicePayment, matchesInvoiceLifecycle,
  outstandingBookingPoints, type CommissionEventWithLineItems, type OutstandingPointsEntry,
} from '../commissions'
import { dateOrder } from '../../platform/ui/TailAdmin'

export type HomeQueue = 'needs_invoice' | 'awaiting_payment' | 'in_pipeline'
export const HOME_QUEUES = ['needs_invoice', 'awaiting_payment', 'in_pipeline'] as const

export const homeQueue = {
  needs_invoice: { action: 'Review invoice', empty: 'No invoices to send.', href: '/invoices?lifecycle=needs_invoice' },
  awaiting_payment: { action: 'Review payment', empty: 'No payments to follow up.', href: '/invoices?lifecycle=awaiting_payment' },
  in_pipeline: { action: 'Open booking', empty: 'No future pipeline bookings.', href: '/commissions/list?lifecycle=in_pipeline' },
}

export function homeQueueStage(queue: HomeQueue) {
  return BOOKING_LIFECYCLE_STAGES.find(stage => stage.key === queue)!
}

export type HomeItem = {
  id: string
  eventId?: string
  queue: HomeQueue
  title: string
  context: string
  location: string
  date: string | null
  age?: number
  amount?: number
  stage?: 'Prospect' | 'Tentative'
  client?: string
  meetingEndDate?: string | null
  invoiceDate?: string | null
}

export type UpcomingHomeBooking = Pick<HomeItem, 'title' | 'context' | 'location' | 'date'> & { eventId: string }

export type HomePointsBooking = Pick<HomeItem, 'title' | 'context' | 'date'> & {
  eventId: string
  points: OutstandingPointsEntry[]
}

export function homeOutstandingPoints(events: CommissionEventWithLineItems[], today: Date): HomePointsBooking[] {
  return events.flatMap(event => {
    const points = outstandingBookingPoints(event, today)
    return points.length ? [{
      eventId: event.id, title: event.meeting_name, context: event.client_company_name ?? '',
      date: event.depart_date, points,
    }] : []
  }).sort((a, b) => dateOrder(a.date) - dateOrder(b.date) || a.title.localeCompare(b.title))
}

const awaitingInvoice = new Set<HomeQueue>(['needs_invoice'])
const dayMillis = 86_400_000
const dateKey = (day: Date) => Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())
const ageInDays = (date: string, day: Date) => Math.floor((dateKey(day) - dateOrder(date.slice(0, 10))) / dayMillis)

export function homeWork(events: CommissionEventWithLineItems[], today: Date): HomeItem[] {
  const items: HomeItem[] = []
  for (const event of events) {
    const common = { eventId: event.id, title: event.meeting_name, location: bookingLocation(event) }
    if (bookingLifecycleStage(event, today) === 'in_pipeline') {
      items.push({
        ...common, id: event.id, queue: 'in_pipeline', date: event.arrival_date,
        context: event.client_company_name || '', stage: event.booking_status === 'tentative' ? 'Tentative' : 'Prospect',
      })
    }
    if (event.booking_status !== 'definite') continue
    for (const line of event.line_items) {
      const invoiceDate = line.invoice_sent_date
      const needsInvoice = matchesInvoiceLifecycle(event, line, today, awaitingInvoice)
      const awaitingPayment = isAwaitingInvoicePayment(line)
      if (!needsInvoice && !awaitingPayment) continue
      const date = needsInvoice ? event.depart_date : invoiceDate
      items.push({
        ...common, id: line.id, queue: needsInvoice ? 'needs_invoice' : 'awaiting_payment',
        context: invoiceParty(line).name, client: event.client_company_name || undefined, date,
        meetingEndDate: event.depart_date ?? line.depart_date, invoiceDate,
        age: date ? ageInDays(date, today) : undefined,
        amount: line.commission_amount ? Number(line.commission_amount) : undefined,
      })
    }
  }
  return items.sort((a, b) => (dateOrder(a.date) - dateOrder(b.date)) || a.title.localeCompare(b.title))
}

export function upcomingHomeBookings(events: CommissionEventWithLineItems[], today: Date): UpcomingHomeBooking[] {
  return events.filter(event => {
    const stage = bookingLifecycleStage(event, today)
    return stage === 'booked' || stage === 'coming_soon'
  }).sort((a, b) => dateOrder(a.arrival_date) - dateOrder(b.arrival_date) || a.meeting_name.localeCompare(b.meeting_name))
    .slice(0, 5)
    .map(event => ({
      eventId: event.id, title: event.meeting_name, context: event.client_company_name || '',
      location: bookingLocation(event), date: event.arrival_date,
    }))
}

export function demoHomeWork(today: Date): HomeItem[] {
  const entries = [
    { queue: 'needs_invoice', title: 'Sales Leadership Retreat', context: 'Copper House Resort', location: 'Scottsdale, AZ', offset: -24, amount: 4800 },
    { queue: 'needs_invoice', title: 'Regional Managers Summit', context: 'Vista Events DMC', location: 'San Diego, CA', offset: -8, amount: 1850 },
    { queue: 'needs_invoice', title: 'Partner Advisory Forum', context: 'Harbor Grand Hotel', location: 'Boston, MA', offset: -2, amount: 3200 },
    { queue: 'awaiting_payment', title: 'Client Advisory Board', context: 'Coastal Meetings DMC', location: 'Cancún, Mexico', offset: -47, amount: 6250 },
    { queue: 'awaiting_payment', title: 'Field Team Conference', context: 'Juniper Lodge', location: 'Denver, CO', offset: -35, amount: 2400 },
    { queue: 'awaiting_payment', title: 'Operations Offsite', context: 'Cityline Hotel', location: 'Chicago, IL', offset: -11, amount: 1250 },
    { queue: 'in_pipeline', title: 'Annual Board Meeting', context: 'Northstar Labs', location: 'Miami, FL', offset: 18, stage: 'Tentative' },
    { queue: 'in_pipeline', title: 'Channel Partner Summit', context: 'Juniper Systems', location: 'Austin, TX', offset: 44, stage: 'Prospect' },
    { queue: 'in_pipeline', title: 'Incentive Program', context: 'Harbor Works', location: 'Riviera Maya, Mexico', offset: 79, stage: 'Tentative' },
    { queue: 'in_pipeline', title: 'Strategy Retreat', context: 'Aspen & Co.', location: 'Nashville, TN', offset: 101, stage: 'Prospect' },
  ] as const
  const dayAt = (offset: number) => new Date(dateKey(today) + offset * dayMillis).toISOString().slice(0, 10)
  return entries.map(({ offset, ...item }, index) => ({
    ...item, id: `example-${index}`, date: dayAt(offset), age: offset < 0 ? -offset : undefined,
    ...(item.queue !== 'in_pipeline' && {
      client: ['Northstar Labs', 'Juniper Systems', 'Harbor Works'][index % 3],
      meetingEndDate: dayAt(item.queue === 'awaiting_payment' ? offset - 9 : offset),
      invoiceDate: item.queue === 'awaiting_payment' ? dayAt(offset) : null,
    }),
  }))
}
