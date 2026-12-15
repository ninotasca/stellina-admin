import assert from 'node:assert/strict'
import test from 'node:test'
import { AxiosError } from 'axios'
import { createApiClient, getInvoiceFieldErrors } from '../src/platform/http/index.ts'

function rejectingClient(status, detail) {
  return createApiClient({ adapter: async config => {
    throw new AxiosError('Rejected', 'ERR_BAD_REQUEST', config, undefined,
      { status, statusText: 'Rejected', config, headers: {}, data: { detail } })
  } })
}
test('invoice API errors preserve reviewed field identity and discard untrusted text', async () => {
  const client = rejectingClient(422, { code: 'invoice_correction_invalid', message: 'private provider text',
    field_errors: [{ field: 'paid_date', code: 'ordering', message: 'private database text' }] })
  await assert.rejects(client.put('/commissions/line-items/fixture', {}), error => {
    assert.equal(error.message, 'Payment must be on or after the invoice date.')
    assert.deepEqual(getInvoiceFieldErrors(error), { payment: error.message })
    assert.ok(!JSON.stringify(error.response.data).includes('private'))
    return true
  })
})
test('unknown correction fields and codes fail closed; conflicts explain recovery', async () => {
  for (const field_errors of [[{ field: 'private', code: 'required' }], [{ field: 'paid_date', code: 'unknown' }]]) {
    const client = rejectingClient(422, { code: 'invoice_correction_invalid', field_errors })
    await assert.rejects(client.put('/fixture', {}), error => {
      assert.deepEqual(getInvoiceFieldErrors(error), {})
      assert.equal(error.message, 'Please check your entries and try again.')
      return true
    })
  }
  await assert.rejects(rejectingClient(409, { code: 'invoice_correction_conflict' }).put('/fixture', {}), error => {
    assert.match(error.message, /Reopen the category/)
    assert.equal(error.status, 409)
    return true
  })
})

test('provider contract covers every recognized invoice field/code message', async () => {
  const { readFileSync } = await import('node:fs')
  const contractPath = process.env.UNOVENTI_INVOICE_CORRECTION_CONTRACT || new URL('../../../unoventi-api/tests/contracts/stellina-invoice-correction-v1.json', import.meta.url)
  const cases = JSON.parse(readFileSync(contractPath, 'utf8'))
  assert.equal(cases.length, 7)
  for (const item of cases) {
    await assert.rejects(rejectingClient(422, {
      code: 'invoice_correction_invalid', message: 'Review the invoice dates.', field_errors: [item],
    }).put('/fixture', {}), error => {
      assert.deepEqual(getInvoiceFieldErrors(error), { [item.field === 'paid_date' ? 'payment' : 'invoice']: item.message })
      assert.equal(error.message, item.message)
      return true
    })
  }
})
