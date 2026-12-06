import CurrencyInput from '../../platform/ui/CurrencyInput'
import { LINE_FINANCIAL_LABEL } from './commission-amounts'

export function MoneyField({ label, value, onChange }: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return <label className="ta-field min-w-0">
    <span>{label}</span>
    <span className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-gray-500">$</span>
      <CurrencyInput value={value} onChange={onChange} className="ta-control w-full !pl-7 tabular-nums" />
    </span>
  </label>
}

export function CommissionRateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="ta-field min-w-0">{LINE_FINANCIAL_LABEL.commission_pct}
    <span className="relative">
      <input type="text" inputMode="decimal" value={value} className="ta-control w-full !pr-8 tabular-nums"
        onChange={event => { if (/^\d*(?:\.\d*)?$/.test(event.target.value)) onChange(event.target.value) }} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-gray-500">%</span>
    </span>
  </label>
}
