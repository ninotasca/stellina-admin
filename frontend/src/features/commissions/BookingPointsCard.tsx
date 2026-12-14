import { useState } from 'react'
import { formatDate } from '../../platform/ui/date'
import { STAR_ICON_PATH } from '../../platform/ui/icon-paths'
import { BookingBreakdownFields } from './BookingBreakdownFields'
import { BookingEditIcon } from './BookingEditIcon'
import { BookingPointsEditor, type BookingPointsValues } from './BookingPointsEditor'
import { usePointsCommentCounts } from './points-comment-counts'
import { PointsRecordComments } from './PointsRecordComments'
import { PipelineLineIcon } from './PipelineLineIcon'
import { HOTEL_POINTS_STATUS_LABEL, pointsHotelId, resolvedHotelPointsStatus, type BookingPointsTarget } from './hotel-points'
import { invoiceParty } from './invoice-party'
import { isPipelineLinePlaceholder } from './planned-lines'
import { pointTypeDraft, pointTypeValue } from './point-types'
import type { CommissionEventWithLineItems, CommissionPoints, HotelPointsStatus } from './types'

function PointsBreakdown({ status, flag, point, label }: {
  status: HotelPointsStatus
  flag: string
  point?: CommissionPoints
  label?: string
}) {
  const amount = status === 'contracted_known' ? point?.points : null
  return <BookingBreakdownFields label={label} fields={[
    { label: 'Status', value: HOTEL_POINTS_STATUS_LABEL[status] },
    { label: 'Flag', value: flag || '—' },
    { label: 'Number of Points', value: amount?.toLocaleString('en-US') ?? '—' },
    { label: 'Received', value: point ? (point.received ? 'Yes' : 'No') : '—' },
    ...(point?.received ? [{ label: 'Received Date', value: formatDate(point.received_date) }] : []),
  ]} />
}

function BookingPointsRows({ points, counts, onCommentsChanged }: { points: CommissionPoints[]; counts?: Record<string, number> | null; onCommentsChanged: () => void }) {
  return <section aria-label="Booking points" className="space-y-1 text-sm">
    <h3 className="text-sm font-semibold">Booking Points</h3>
    <ul className="divide-y divide-gray-200">
      {points.map(point => <li key={point.id} className="py-2">
        <PointsBreakdown status={resolvedHotelPointsStatus(null, point)} flag={pointTypeValue(pointTypeDraft(point.point_type))} point={point} />
        <PointsRecordComments onCommentsChanged={onCommentsChanged} pointId={point.id} savedCount={counts?.[point.id]} title={point.point_type || 'Booking points'} />
      </li>)}
    </ul>
  </section>
}

export function BookingPointsCard({ event, bookingPointsByHotel, onSave }: {
  event: CommissionEventWithLineItems
  bookingPointsByHotel: ReadonlyMap<string | null, CommissionPoints[]>
  onSave: (target: BookingPointsTarget, values: BookingPointsValues) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const lines = event.line_items.filter(line => !isPipelineLinePlaceholder(line, event))
  const hotels = lines.filter(line => line.line_type === 'hotel')
  const eligibleHotels = hotels.filter(line => line.hotel_points_status !== 'unavailable' && line.payment_status !== 'cancelled')
  const points = event.points ?? []
  const commentCounts = usePointsCommentCounts(points.map(point => point.id))
  const unassigned = bookingPointsByHotel.get(null)
  const hotelRows = eligibleHotels.flatMap(line => {
    const point = points.find(record => pointsHotelId(record) === line.id)
    const booking = bookingPointsByHotel.get(line.id) ?? []
    return line.hotel_points_status || point || booking.length ? [{ line, point, booking }] : []
  })
  if (!hotelRows.length && !unassigned?.length && !editing) return null
  const targets: BookingPointsTarget[] = [
    ...hotelRows.flatMap(({ line, point, booking }) => [
      ...(line.hotel_points_status || point ? [{ line, point }] : []),
      ...booking.map(record => ({ point: record })),
    ]),
    ...(unassigned ?? []).map(point => ({ point })),
  ]
  const amounts = targets.flatMap(({ line, point }) => point?.points != null &&
    (!line || resolvedHotelPointsStatus(line.hotel_points_status, point) === 'contracted_known') ? [point.points] : [])
  const total = amounts.length > 0 ? amounts.reduce((sum, amount) => sum + amount, 0).toLocaleString('en-US') : '—'

  return <section aria-label="Points summary" className="ta-panel !p-0">
    <header data-accent="slate" className="ta-card-header flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/15">
        <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={STAR_ICON_PATH} /></svg>
      </span>
      <h2 className="text-xl font-semibold">Points</h2>
      <button type="button" aria-label="Edit booking points" aria-haspopup="dialog"
        className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/60 px-2.5 text-sm font-semibold text-white hover:bg-white/10"
        onClick={() => setEditing(true)}><BookingEditIcon /> Edit</button>
    </header>
    <div className="px-4 py-3 sm:px-5">
      <dl aria-label="Points total">
        <dt className="text-sm font-semibold text-gray-600">Total Points</dt>
        <dd className="mt-1 text-3xl font-semibold leading-tight tabular-nums [overflow-wrap:anywhere] sm:text-4xl">{total}</dd>
      </dl>
      <section aria-label="Points breakdown" className="mt-3 divide-y divide-gray-200 border-t border-gray-200">
        {hotelRows.map(({ line, point, booking }) => {
          const { name } = invoiceParty(line)
          const flag = line.hotel_flag || pointTypeValue(pointTypeDraft(point?.point_type ?? ''))
          const status = resolvedHotelPointsStatus(line.hotel_points_status, point)
          const hasHotelPoints = Boolean(line.hotel_points_status || point)
          return <article key={line.id} aria-label={`Points for ${name}`} className="min-w-0 space-y-2 py-3">
            <h3 className="flex min-w-0 items-start gap-2 text-sm font-semibold">
              <PipelineLineIcon type="hotel" className="mt-0.5 h-4 w-4 shrink-0 text-gray-600" />
              <span className="min-w-0 break-words">{name}</span>
            </h3>
            {hasHotelPoints && <>
              <PointsBreakdown label="Available points" status={status} flag={flag} point={point} />
              <PointsRecordComments onCommentsChanged={commentCounts.refetch} pointId={point?.id} savedCount={point ? commentCounts.data?.[point.id] : undefined} title={name} details={event.meeting_name} />
            </>}
            {booking.length > 0 && <BookingPointsRows points={booking} counts={commentCounts.data} onCommentsChanged={commentCounts.refetch} />}
          </article>
        })}
        {unassigned && <div className="py-3"><BookingPointsRows points={unassigned} counts={commentCounts.data} onCommentsChanged={commentCounts.refetch} /></div>}
      </section>
    </div>
    {editing && <BookingPointsEditor targets={targets} onSave={onSave} onClose={() => setEditing(false)} />}
  </section>
}
