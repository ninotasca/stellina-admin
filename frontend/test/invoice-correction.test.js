import assert from 'node:assert/strict'
import test from 'node:test'
import { invoiceCorrectionErrors } from '../src/features/commissions/booking-workflow.ts'

const today = new Date(2026, 11, 6)
const validate = (status, invoice, payment) => invoiceCorrectionErrors(status, invoice, payment, today)
for (const status of ['paid', 'invoiced', 'on_hold', 'upcoming', 'pending_booking', 'cancelled']) {
  test(`${status}: all blank/present combinations follow destination rules`, () => {
    for (const invoice of ['', '2026-12-01']) for (const payment of ['', '2026-12-04']) {
      const errors = validate(status, invoice, payment)
      const invoiceValid = status === 'paid' || status === 'invoiced' ? Boolean(invoice)
        : status === 'on_hold' || !invoice
      const paymentValid = status === 'paid' ? Boolean(payment && invoice) : !payment
      assert.equal(!errors.invoice, invoiceValid)
      assert.equal(!errors.payment, paymentValid)
    }
  })
}
test('actual calendar dates, business-day cutoff and payment ordering', () => {
  for (const bad of ['2026-02-30', 'garbage', '2026-12-07']) {
    assert.ok(validate('invoiced', bad, '').invoice)
    assert.ok(validate('paid', '2026-12-01', bad).payment)
    assert.ok(validate('on_hold', bad, '').invoice)
  }
  assert.ok(validate('paid', '2026-12-04', '2026-12-01').payment)
  assert.deepEqual(validate('paid', '2026-12-06', '2026-12-06'), {})
})
