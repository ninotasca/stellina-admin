import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultCommissionYears } from '../src/features/commissions/grouping.ts'

test('commission year defaults select the current year and every populated future year explicitly', () => {
  assert.deepEqual([...defaultCommissionYears(2026, [2025, 2026, 2028, 2030])], ['2026', '2028', '2030'])
  assert.deepEqual([...defaultCommissionYears(2027, [2025, 2026, 2028, 2030])], ['2027', '2028', '2030'])
  assert.deepEqual([...defaultCommissionYears(2028, [2025, 2026, 2028])], ['2028'])
})
