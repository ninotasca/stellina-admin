import { useRef, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../platform/http'
import { BookingLabDialog } from './BookingLabDialog'
import { calculatedLineCommission, LINE_FINANCIAL_LABEL, type LineFinancialValues } from './commission-amounts'
import { invoiceParty } from './invoice-party'
import { CommissionRateField, MoneyField } from './LineFinancialFields'
import { PipelineLineIcon } from './PipelineLineIcon'
import type { CommissionLineItem } from './types'

type SaveFinancials = (line: CommissionLineItem, values: LineFinancialValues) => Promise<CommissionLineItem>
type FinancialField = keyof LineFinancialValues
type FinancialDraft = Record<FinancialField, string>

const fields = Object.keys(LINE_FINANCIAL_LABEL) as FinancialField[]
const validDollarAmount = /^(?:\d{1,12}(?:\.\d{0,2})?|\.\d{1,2})$/
const validRate = /^(?:\d{1,3}(?:\.\d{0,2})?|\.\d{1,2})$/

function financialDraft(line: CommissionLineItem): FinancialDraft {
  return {
    total_contract_value: line.total_contract_value ?? '',
    revenue: line.revenue ?? '',
    commission_pct: line.commission_pct?.replace(/\.0+$/, '') ?? '',
    commission_amount: line.commission_amount ?? '',
  }
}

export function BookingCommissionEditor({ lines, onSave, onClose }: {
  lines: CommissionLineItem[]
  onSave: SaveFinancials
  onClose: () => void
}) {
  const activeSave = useRef(false)
  const [savingLine, setSavingLine] = useState<string | null>(null)

  async function save(line: CommissionLineItem, values: LineFinancialValues) {
    if (activeSave.current) return null
    activeSave.current = true
    setSavingLine(line.id)
    try {
      return await onSave(line, values)
    } finally {
      activeSave.current = false
      setSavingLine(null)
    }
  }

  return <BookingLabDialog title="Edit Commission" tealHeader hideClose busy={savingLine !== null} onClose={onClose}>
    <div className="space-y-4">
      {lines.map(line => <CommissionLineForm key={line.id} line={line} onSave={save}
        busy={savingLine !== null} saving={savingLine === line.id} />)}
      <div className="flex justify-end">
        <button type="button" className="ta-control" disabled={savingLine !== null} onClick={onClose}>Done</button>
      </div>
    </div>
  </BookingLabDialog>
}

function CommissionLineForm({ line, onSave, busy, saving }: {
  line: CommissionLineItem
  onSave: (line: CommissionLineItem, values: LineFinancialValues) => Promise<CommissionLineItem | null>
  busy: boolean
  saving: boolean
}) {
  const [draft, setDraft] = useState(() => financialDraft(line))
  const [manualAmount, setManualAmount] = useState(() => line.commission_amount != null &&
    Number(line.commission_amount) !== Number(calculatedLineCommission(line.revenue, line.commission_pct) || NaN))
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const { name, context } = invoiceParty(line)
  const subtitle = line.line_type === 'hotel' ? line.hotel_flag : context
  const changedFields = fields.filter(field => {
    const value = draft[field]
    const original = line[field] ?? null
    return (value === '' ? null : Number(value)) !== (original === null ? null : Number(original))
  })

  function change(field: FinancialField, value: string) {
    setError('')
    setSaved(false)
    if (field === 'commission_amount') setManualAmount(true)
    setDraft(previous => {
      const next = { ...previous, [field]: value }
      if (!manualAmount && (field === 'revenue' || field === 'commission_pct')) {
        next.commission_amount = calculatedLineCommission(next.revenue, next.commission_pct)
      }
      return next
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !changedFields.length) return
    const invalidField = changedFields.find(field => draft[field] && !(field === 'commission_pct' ? validRate : validDollarAmount).test(draft[field]))
    if (invalidField) {
      setError(`Enter a valid ${LINE_FINANCIAL_LABEL[invalidField].toLowerCase()} with up to two decimal places.`)
      return
    }
    setError('')
    const values = Object.fromEntries(fields.map(field => [field, changedFields.includes(field) ? draft[field] || null : line[field] ?? null])) as LineFinancialValues
    try {
      const updated = await onSave(line, values)
      if (updated) {
        setDraft(financialDraft(updated))
        setSaved(true)
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save this commission line. Please try again.'))
    }
  }

  return <form aria-label={`Financials for ${name}`} onSubmit={submit} className="space-y-3 rounded-xl border border-gray-200 p-3 sm:p-4">
    <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 break-words font-semibold">
      <PipelineLineIcon type={line.line_type} className="h-5 w-5 shrink-0 text-gray-600" />
      <span className="min-w-0">{name}</span>
      {subtitle && subtitle !== name && <span className="text-sm font-normal text-gray-600">{subtitle}</span>}
    </h3>
    <fieldset disabled={saving} className="grid min-w-0 gap-3 min-[480px]:grid-cols-2">
      {fields.map(field => field === 'commission_pct'
        ? <CommissionRateField key={field} value={draft[field]} onChange={value => change(field, value)} />
        : <MoneyField key={field} label={LINE_FINANCIAL_LABEL[field]} value={draft[field]} onChange={value => change(field, value)} />)}
    </fieldset>
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex items-center justify-end gap-3">
      {saved && <span role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Saved</span>}
      <button type="submit" className="ta-primary" aria-label={`Save financials for ${name}`} disabled={busy || !changedFields.length}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  </form>
}
