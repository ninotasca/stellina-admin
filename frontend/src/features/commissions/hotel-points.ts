import { calendarDaysSince } from './booking-lifecycle';
import { invoiceParty } from './invoice-party';
import { isPipelineLinePlaceholder } from './planned-lines';
import { pointTypeDraft, pointTypeValue } from './point-types';
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionPoints, HotelPointsStatus } from './types';

export type BookingPointsTarget = { line: CommissionLineItem; point?: CommissionPoints } | { line?: never; point: CommissionPoints };

export const HOTEL_POINTS_STATUS_LABEL: Record<HotelPointsStatus, string> = {
  unavailable: 'No points available',
  undetermined: 'To be determined',
  negotiating: 'In negotiations',
  contracted_tbd: 'Contracted · amount TBD',
  contracted_known: 'Contracted',
};

export function pointsHotelId(point: CommissionPoints) {
  // Older API responses omit the field. New responses explicitly identify unlinked records.
  return point.hotel_line_item_id === undefined ? point.id : point.hotel_line_item_id;
}

export function groupBookingPoints(event: CommissionEventWithLineItems) {
  const hotels = event.line_items.filter(line => line.line_type === 'hotel' && !isPipelineLinePlaceholder(line, event));
  const hotelIds = new Set(hotels.map(line => line.id));
  const eligibleHotels = hotels.filter(line => line.hotel_points_status !== 'unavailable' && line.payment_status !== 'cancelled');
  const points = event.points ?? [];
  const bookingPointsByHotel = new Map<string | null, CommissionPoints[]>();
  for (const point of points) {
    if (hotelIds.has(pointsHotelId(point) ?? '')) continue;
    // Only display legacy booking records beside a hotel when the match is clear.
    const flag = pointTypeValue(pointTypeDraft(point.point_type)).toLowerCase();
    const matchingHotels = eligibleHotels.filter(line => flag && line.hotel_flag &&
      pointTypeValue(pointTypeDraft(line.hotel_flag)).toLowerCase() === flag);
    const fallbackHotel = hotels.length === 1 ? eligibleHotels.find(line => !line.hotel_flag || !flag) : undefined;
    const hotel = matchingHotels.length === 1 ? matchingHotels[0] : fallbackHotel;
    const key = point.hotel_line_item_id ? null : hotel?.id ?? null;
    const group = bookingPointsByHotel.get(key) ?? [];
    group.push(point);
    bookingPointsByHotel.set(key, group);
  }
  return bookingPointsByHotel;
}

export function resolvedHotelPointsStatus(status?: HotelPointsStatus | null, point?: CommissionPoints): HotelPointsStatus {
  return status ?? (point?.points == null ? 'undetermined' : 'contracted_known');
}

export function hasKnownPointsAmount({ line, point }: BookingPointsTarget): boolean {
  return point?.points != null && (!line || resolvedHotelPointsStatus(line.hotel_points_status, point) === 'contracted_known');
}

export function pointsReceiptStatus(received: boolean, meetingEnd: string | null, today: Date): 'received' | 'outstanding' | 'pending' {
  if (received) return 'received';
  return (calendarDaysSince(meetingEnd, today) ?? 0) > 0 ? 'outstanding' : 'pending';
}

export interface OutstandingPointsEntry {
  id: string;
  name: string;
  flag: string;
  status: HotelPointsStatus;
  amount: number | null;
}

export function outstandingBookingPoints(event: CommissionEventWithLineItems, today: Date): OutstandingPointsEntry[] {
  if (event.booking_status === 'cancelled' || event.booking_status === 'lost' ||
    pointsReceiptStatus(false, event.depart_date, today) !== 'outstanding') return [];

  const points = event.points ?? [];
  const hotels = event.line_items.filter(line => line.line_type === 'hotel');
  const hotelIds = new Set(hotels.map(line => line.id));
  const hotelPoints = new Map(points.map(point => [pointsHotelId(point), point]));
  const outstanding = hotels.flatMap(line => {
    const point = hotelPoints.get(line.id);
    if (line.payment_status === 'cancelled' || line.hotel_points_status === 'unavailable' ||
      point?.received || (!line.hotel_points_status && !point)) return [];
    const status = resolvedHotelPointsStatus(line.hotel_points_status, point);
    return [{
      id: line.id,
      name: invoiceParty(line).name,
      flag: line.hotel_flag || pointTypeValue(pointTypeDraft(point?.point_type ?? '')),
      status,
      amount: status === 'contracted_known' ? point?.points ?? null : null,
    }];
  });

  if (event.can_earn_points) {
    outstanding.push(...points.filter(point => !point.received && !hotelIds.has(pointsHotelId(point) ?? ''))
      .map(point => ({
        id: `booking:${point.id}`, name: 'Booking points', flag: pointTypeValue(pointTypeDraft(point.point_type)),
        status: resolvedHotelPointsStatus(null, point), amount: point.points,
      })));
  }
  return outstanding;
}

export function outstandingPointsLabel(point: OutstandingPointsEntry) {
  return point.amount != null ? `${point.amount.toLocaleString('en-US')} points` : HOTEL_POINTS_STATUS_LABEL[point.status];
}
