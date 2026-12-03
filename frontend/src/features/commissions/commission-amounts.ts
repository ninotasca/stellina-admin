import type { CommissionLineItem } from './types'

export const LINE_FINANCIAL_LABEL = {
  total_contract_value: 'Total Contract Value',
  revenue: 'Commissionable Revenue',
  commission_pct: 'Commission Rate',
  commission_amount: 'Commission Owed',
} as const

export function hasActualCommission(line: CommissionLineItem): boolean {
  return line.payment_status !== 'cancelled' && line.commission_amount != null
}
