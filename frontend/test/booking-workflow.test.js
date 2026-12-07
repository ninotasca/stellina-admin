import assert from 'node:assert/strict'
import test from 'node:test'
import { assessBooking, bookingActions, bookingBusinessDay, isUpcomingInvoice, MEETING_STATUS } from '../src/features/commissions/booking-workflow.ts'

const day = new Date(2026, 11, 6)
const hotel = { id: 'hotel', line_type: 'hotel', company_name: 'Harbor', resort_hotel: 'Harbor Hotel', commission_amount: '5600', payment_status: 'paid', invoice_sent_date: '2026-12-01', paid_date: '2026-12-04' }
const event = { booking_status: 'definite', arrival_date: '2026-11-27', depart_date: '2026-11-30', considerations: ['hotel'], line_items: [hotel] }
test('complete is independent of points and unresolved vendors block it', () => {
  assert.equal(assessBooking({ ...event, points: [{ received: false }] }, day).complete, 'paid')
  const missing = assessBooking({ ...event, considerations: ['hotel', 'dmc'] }, day)
  assert.equal(missing.complete, null)
  assert.deepEqual(missing.reasons, ['A04'])
  assert.equal(missing.invoices.get(hotel.id).status, 'completed')
  const unnamed = { id: 'dmc', line_type: 'dmc', company_name: '', commission_amount: '500', payment_status: 'upcoming' }
  assert.equal(assessBooking({ ...event, line_items: [hotel, unnamed] }, day).complete, null)
})
test('mixed vendor tasks coexist and stale sent status keeps the verified task', () => {
  const lines = [
    { ...hotel, payment_status: 'upcoming', invoice_sent_date: null, paid_date: null },
    { id: 'dmc', line_type: 'dmc', company_name: 'Coastal Events', commission_amount: '1800', payment_status: 'upcoming', invoice_sent_date: '2026-12-02' },
  ]
  const assessment = assessBooking({ ...event, line_items: lines }, day)
  assert.deepEqual(bookingActions(assessment, lines), ['needs_review', 'needs_invoice', 'awaiting_payment'])
  assert.deepEqual(bookingActions(assessment, [lines[0]]), ['needs_invoice'])
  assert.equal(MEETING_STATUS[assessment.status], 'Complete')
  assert.equal(assessment.complete, null)
})
test('calendar uses Pacific midnight and the meeting end date remains Operating', () => {
  const pacific = bookingBusinessDay(new Date('2026-12-06T06:00:00Z'))
  assert.equal(pacific.getDate(), 5)
  assert.equal(assessBooking({ ...event, depart_date: '2026-12-06' }, day).status, 'operating')
  assert.equal(assessBooking({ ...event, arrival_date: '2026-12-10', depart_date: null }, day).startsIn, null)
})
test('completed meetings use meeting dates for invoice readiness even with later legacy vendor dates', () => {
  const line = { ...hotel, resort_hotel: 'Sheraton San Diego', depart_date: '2026-12-10',
    payment_status: 'upcoming', invoice_sent_date: null, paid_date: null }
  const assessment = assessBooking({ ...event, line_items: [line] }, day)
  assert.deepEqual(assessment.reasons, [])
  assert.deepEqual(assessment.invoices.get(line.id), { status: 'needs_invoice', reasons: [] })
  assert.deepEqual(bookingActions(assessment, [line]), ['needs_invoice'])
})
test('financial review preserves real records but suppresses unsafe completion', () => {
  const missingDate = assessBooking({ ...event, line_items: [{ ...hotel, paid_date: null }] }, day)
  assert.equal(missingDate.complete, null)
  assert.deepEqual(missingDate.invoices.get('hotel'), { status: 'needs_review', reasons: ['A06'] })
  assert.equal(assessBooking({ ...event, line_items: [{ ...hotel, commission_amount: '0', payment_status: 'upcoming', invoice_sent_date: null, paid_date: null }] }, day).complete, 'no_commission')
})

test('upcoming invoices include unsent obligations on Definite and Operating bookings', () => {
  const unpaid = { ...hotel, payment_status: 'upcoming', invoice_sent_date: null, paid_date: null }
  const future = { ...event, arrival_date: '2026-12-10', depart_date: '2026-12-12' }
  const isUpcoming = (booking, line = unpaid) => {
    const record = { ...booking, line_items: [line] }
    return isUpcomingInvoice(record, line, assessBooking(record, day))
  }

  assert.equal(isUpcoming(future), true)
  assert.equal(isUpcoming({ ...event, depart_date: '2026-12-06' }), true)
  assert.equal(isUpcoming(event), false)
  assert.equal(isUpcoming({ ...future, booking_status: 'tentative' }), false)
  assert.equal(isUpcoming({ ...future, depart_date: null }), false)
  assert.equal(isUpcoming(future, hotel), false)
  assert.equal(isUpcoming(future, { ...unpaid, invoice_sent_date: '2026-12-05' }), false)
  assert.equal(isUpcoming(future, { ...unpaid, payment_status: 'on_hold' }), false)
  assert.equal(isUpcoming(future, { ...unpaid, commission_amount: '0' }), false)
  assert.equal(isUpcoming(future, { ...unpaid, company_name: 'Hotel', resort_hotel: null, commission_amount: null, revenue: null }), false)
})
