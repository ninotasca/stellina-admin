import assert from 'node:assert/strict'
import test from 'node:test'
import { bookingLifecycleStage, canInvoiceBooking, matchesInvoiceLifecycle } from '../src/features/commissions/booking-lifecycle.ts'

const today = new Date(2026, 11, 1)
const ended = { booking_status: 'definite', arrival_date: '2026-11-15', depart_date: '2026-11-30' }
const line = (payment_status, invoice_sent_date = null) => ({ payment_status, invoice_sent_date })
const stage = (booking = {}, ...line_items) => bookingLifecycleStage({ ...ended, ...booking, line_items }, today)

test('hotel invoices require a definite booking whose meeting end date has passed', () => {
  assert.equal(canInvoiceBooking(ended, today), true)
  assert.equal(canInvoiceBooking({ ...ended, booking_status: 'tentative' }, today), false)
  assert.equal(canInvoiceBooking({ ...ended, depart_date: '2026-12-01' }, today), false)
  assert.equal(canInvoiceBooking({ ...ended, depart_date: '2026-12-02' }, today), false)
  assert.equal(canInvoiceBooking({ ...ended, depart_date: null }, today), false)
})

test('ended bookings use all active invoice lines and prioritize unsent invoices', () => {
  assert.equal(stage({}, line('paid'), line('cancelled')), 'completed')
  assert.equal(stage({}, line('paid'), line('invoiced', '2026-11-30')), 'awaiting_payment')
  assert.equal(stage({}, line('on_hold', '2026-11-20')), 'awaiting_payment')
  assert.equal(stage({}, line('paid'), line('invoiced', '2026-11-30'), line('upcoming')), 'needs_invoice')
  assert.equal(stage({}, line('paid'), line('invoiced')), 'needs_invoice')
  assert.equal(stage({}, line('cancelled')), 'needs_review')
  assert.equal(stage(), 'needs_review')
})

test('booking stages use calendar dates with inclusive Operating and 30-day boundaries', () => {
  assert.equal(stage({ depart_date: '2026-12-01' }), 'operating')
  assert.equal(stage({ arrival_date: '2026-12-01', depart_date: '2026-12-01' }), 'operating')
  assert.equal(stage({ arrival_date: '2026-12-31', depart_date: '2027-01-01' }), 'coming_soon')
  assert.equal(stage({ arrival_date: '2027-01-01', depart_date: '2027-01-01' }), 'booked')
  assert.equal(stage({ arrival_date: '2026-02-30' }), 'needs_review')
  assert.equal(stage({ arrival_date: '2026-12-02' }), 'needs_review')
  assert.equal(stage({ depart_date: null }), 'needs_review')
})

test('hold and loss take precedence and only future prospects or tentative meetings are in pipeline', () => {
  assert.equal(stage({ booking_status: 'on_hold', arrival_date: null }), 'on_hold')
  for (const status of ['lost', 'cancelled']) {
    assert.equal(stage({ booking_status: status, arrival_date: null }), 'lost')
  }
  assert.equal(stage({ booking_status: 'prospect', arrival_date: '2026-12-02', depart_date: null }), 'in_pipeline')
  assert.equal(stage({ booking_status: 'tentative' }, line('paid')), 'needs_review')
})

test('invoice filters group individual line items, including invoices sent before a meeting', () => {
  const paid = line('paid')
  const invoiced = line('invoiced', '2026-11-30')
  const missingSentDate = line('invoiced')
  const unbilled = line('upcoming')
  const booking = { ...ended, line_items: [paid, invoiced, unbilled] }
  const matches = (item, stages, event = booking) => matchesInvoiceLifecycle(event, item, today, new Set(stages))
  assert.equal(matches(unbilled, ['needs_invoice']), true)
  assert.equal(matches(invoiced, ['needs_invoice']), false)
  assert.equal(matches(missingSentDate, ['needs_invoice']), true)
  assert.equal(matches(missingSentDate, ['awaiting_payment']), false)
  assert.equal(matches(paid, ['needs_invoice']), false)
  assert.equal(matches(paid, ['completed']), true)
  const future = { ...booking, arrival_date: '2026-12-15', depart_date: '2026-12-16' }
  assert.equal(matches(invoiced, ['awaiting_payment'], future), true)
  assert.equal(matches(invoiced, ['booked'], future), true)
  assert.equal(matches(unbilled, ['needs_invoice'], future), false)
  assert.equal(matches(line('cancelled'), ['lost']), true)
})
