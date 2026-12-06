import type { CommissionLineItem } from './types'

export const LINE_FINANCIAL_LABEL = {
  total_contract_value: 'Total Contract Value',
  revenue: 'Commissionable Revenue',
  commission_pct: 'Commission Rate',
  commission_amount: 'Commission Owed',
} as const

export type LineFinancialValues = Record<keyof typeof LINE_FINANCIAL_LABEL, string | null>

export function calculatedLineCommission(revenue: string | null = '', percentage: string | null = '') {
  if (!revenue || !percentage) return ''
  const amount = Number(revenue)
  const rate = Number(percentage)
  return Number.isFinite(amount) && Number.isFinite(rate) ? (amount * rate / 100).toFixed(2) : ''
}

export function hasActualCommission(line: CommissionLineItem): boolean {
  return line.payment_status !== 'cancelled' && line.commission_amount != null
}
