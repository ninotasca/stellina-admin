import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCrmPhone } from '../src/features/nimble/phone.ts'

test('U.S. numbers use domestic notation and retain extensions', () => {
  assert.deepEqual(formatCrmPhone('+1 415 555 0100 ext 5'), { text: '(415) 555-0100 ext. 5' })
  assert.deepEqual(formatCrmPhone('2125550199'), { text: '(212) 555-0199' })
})

test('international numbers use country-specific grouping and identify the country', () => {
  assert.deepEqual(formatCrmPhone('+52 55 1234 5678'), { text: '+52 55 1234 5678', country: 'MX' })
  assert.deepEqual(formatCrmPhone('529981234567'), { text: '+52 998 123 4567', country: 'MX' })
  assert.deepEqual(formatCrmPhone('+52 1 998 123 4567'), { text: '+52 998 123 4567', country: 'MX' })
  assert.deepEqual(formatCrmPhone('0044 20 7946 0958'), { text: '+44 20 7946 0958', country: 'GB' })
  assert.deepEqual(formatCrmPhone('+1 416 555 0100'), { text: '+1 416 555 0100', country: 'CA' })
})

test('unclear or incomplete numbers stay readable without a guessed country', () => {
  assert.deepEqual(formatCrmPhone('Call assistant at ext 19'), { text: 'Call assistant at ext 19' })
  assert.deepEqual(formatCrmPhone('+1 415 555'), { text: '+1 415 555' })
  assert.deepEqual(formatCrmPhone(''), { text: '' })
})
