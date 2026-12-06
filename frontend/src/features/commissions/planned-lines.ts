import type { CommissionEventWithLineItems, CommissionLineItem, ConsiderationType } from './types'

export function isPipelineLinePlaceholder(line: CommissionLineItem, event: CommissionEventWithLineItems) {
  const vendor = line.company_name.trim()
  const hasDateOverrides = (line.arrival_date && line.arrival_date !== event.arrival_date) ||
    (line.depart_date && line.depart_date !== event.depart_date)
  return !line.resort_hotel?.trim() &&
    (!vendor || (line.line_type === 'hotel' && (vendor === event.client_company_name?.trim() || vendor === 'Hotel'))) &&
    !hasDateOverrides &&
    line.revenue == null && line.commission_pct == null && line.commission_amount == null && line.total_contract_value == null &&
    !line.hotel_flag && !line.hotel_points_status &&
    !line.invoice_sent_date && !line.paid_date && (line.payment_status === 'upcoming' || line.payment_status === 'pending_booking')
}

// Each occurrence in the booking's considerations represents one planned line.
export function countPlannedLines(considerations: readonly ConsiderationType[]) {
  const counts = new Map<ConsiderationType, number>()
  for (const type of considerations) counts.set(type, (counts.get(type) ?? 0) + 1)
  return counts
}
