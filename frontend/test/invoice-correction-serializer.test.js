import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('database rehearsal bridge uses the frontend PUT/GET serializers and preserves explicit null', () => {
  const frontend = fileURLToPath(new URL('..', import.meta.url))
  const call = input => {
    const result = spawnSync(process.execPath, ['--import', './test/register.mjs', './scripts/invoice-correction-contract.mjs'], {
      cwd: frontend, input: JSON.stringify(input), encoding: 'utf8', timeout: 20000,
    })
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }
  const payload = { line_type: 'hotel', company_name: 'Synthetic', payment_status: 'invoiced', invoice_sent_date: '2020-01-01', paid_date: null, expected_invoice: { payment_status: 'paid', invoice_sent_date: '2020-01-01', paid_date: '2020-01-03' } }
  const response = { id: 'synthetic-line', ...payload }
  const saved = call({ method: 'put', id: response.id, payload, response })
  assert.deepEqual(saved.request, { method: 'put', path: '/api/v1/stellina/commissions/line-items/synthetic-line', body: payload })
  assert.deepEqual(saved.result, response)
  const reopened = call({ method: 'get', id: 'synthetic-event', response: { line_items: [response] } })
  assert.equal(reopened.request.method, 'get')
  assert.deepEqual(reopened.result.line_items, [response])
})
