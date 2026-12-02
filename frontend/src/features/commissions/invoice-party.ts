import type { CommissionLineItem } from './types'

export function invoiceParty(line: CommissionLineItem): { name: string; context: string | null } {
  if (line.line_type === 'hotel') {
    return { name: line.resort_hotel || line.company_name || 'Unnamed hotel', context: null }
  }
  const name = line.company_name || line.resort_hotel || `Unnamed ${line.line_type.toUpperCase()}`
  const property = line.resort_hotel?.trim()
  const context = property && property.toLowerCase() !== name.trim().toLowerCase() ? property : null
  return { name, context }
}
