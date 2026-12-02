import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCommissionYears } from '../src/features/commissions/grouping.ts'

test('commission year defaults always include the current year and Future', () => {
  assert.deepEqual([...defaultCommissionYears(new Date(2026, 8, 30, 23, 59))], ['2026', 'future'])
  assert.deepEqual([...defaultCommissionYears(new Date(2026, 9, 1))], ['2026', 'future'])
  assert.deepEqual([...defaultCommissionYears(new Date(2026, 11, 31, 23, 59))], ['2026', 'future'])
  assert.deepEqual([...defaultCommissionYears(new Date(2027, 0, 1))], ['2027', 'future'])
})
