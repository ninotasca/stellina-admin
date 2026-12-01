import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCommissionYears } from '../src/features/commissions/grouping.ts'

test('commission year defaults include next year from October 1 until January 1', () => {
  assert.deepEqual([...defaultCommissionYears(new Date(2026, 8, 30, 23, 59))], ['2026'])
  assert.deepEqual([...defaultCommissionYears(new Date(2026, 9, 1))], ['2026', '2027'])
  assert.deepEqual([...defaultCommissionYears(new Date(2026, 11, 31, 23, 59))], ['2026', '2027'])
  assert.deepEqual([...defaultCommissionYears(new Date(2027, 0, 1))], ['2027'])
})
