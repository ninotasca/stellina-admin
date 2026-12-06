import { useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../platform/http'
import { formatEnteredDollars } from '../../platform/ui/currency'
import { COMMISSION_ICON_PATH } from '../../platform/ui/icon-paths'
import CurrencyInput from '../../platform/ui/CurrencyInput'
import { hasActualCommission, LINE_FINANCIAL_LABEL, type LineFinancialValues } from './commission-amounts'
import { BookingCommissionEditor } from './BookingCommissionEditor'
import { BookingBreakdownFields } from './BookingBreakdownFields'
import { BookingEditIcon } from './BookingEditIcon'
import { invoiceParty } from './invoice-party'
import { compareLineTypes } from './line-types'
import { PipelineLineIcon } from './PipelineLineIcon'
import { isPipelineLinePlaceholder } from './planned-lines'
import type { CommissionEventWithLineItems, CommissionLineItem } from './types'

function CommissionLineBreakdown({ line }: { line: CommissionLineItem }) {
  const party = invoiceParty(line)
  const fields = [
    ...(line.total_contract_value == null ? [] : [
      { label: LINE_FINANCIAL_LABEL.total_contract_value, value: formatEnteredDollars(Number(line.total_contract_value)) },
    ]),
    { label: LINE_FINANCIAL_LABEL.revenue, value: line.revenue == null ? '—' : formatEnteredDollars(Number(line.revenue)) },
    { label: LINE_FINANCIAL_LABEL.commission_pct, value: line.commission_pct == null ? '—' : `${Number(line.commission_pct)}%` },
    { label: LINE_FINANCIAL_LABEL.commission_amount, value: line.commission_amount == null ? '—' : formatEnteredDollars(Number(line.commission_amount)) },
  ]

  return <article className="min-w-0 space-y-2 py-3" aria-label={`Commission for ${party.name}`}>
    <h3 className="flex items-start gap-2 text-sm font-semibold">
      <PipelineLineIcon type={line.line_type} className="mt-0.5 h-4 w-4 shrink-0 text-gray-600" />
      <span className="min-w-0 break-words">{party.name}
        {line.payment_status === 'cancelled' && <span className="ml-2 text-xs font-medium text-gray-500">Cancelled</span>}
      </span>
    </h3>
    <BookingBreakdownFields fields={fields} />
  </article>
}

export function BookingContractCard({ event, onSaveEstimate, onSaveFinancials }: {
  event: CommissionEventWithLineItems
  onSaveEstimate?: (amount: string | null) => Promise<string | null>
  onSaveFinancials: (line: CommissionLineItem, values: LineFinancialValues) => Promise<CommissionLineItem>
}) {
  const [editingEstimate, setEditingEstimate] = useState(false)
  const [editingFinancials, setEditingFinancials] = useState(false)
  const lines = event.line_items.filter(line => !isPipelineLinePlaceholder(line, event)).sort(compareLineTypes)
  const estimate = event.estimated_commission ?? null
  if (estimate === null && lines.length === 0) return null

  const actualLines = lines.filter(hasActualCommission)
  const actualCents = actualLines.reduce((total, line) => total + Math.round(Number(line.commission_amount) * 100), 0)
  const showEstimate = actualLines.length === 0 && estimate !== null
  const total = actualLines.length > 0 ? formatEnteredDollars(actualCents / 100)
    : showEstimate ? formatEnteredDollars(Number(estimate)) : '—'

  return <section className="ta-panel !p-0" aria-label="Booking summary">
    <header className="ta-card-header flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5" data-accent="muted-green">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/15">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={COMMISSION_ICON_PATH} /></svg>
        </span>
        <h2 className="min-w-0 text-xl font-semibold leading-tight [overflow-wrap:anywhere]">Commission</h2>
      </div>
      {lines.length > 0 && <button type="button" aria-label="Edit commission financials" aria-haspopup="dialog"
        className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/60 px-2.5 text-sm font-semibold text-white hover:bg-white/10"
        onClick={() => setEditingFinancials(true)}>
        <BookingEditIcon />
        Edit
      </button>}
    </header>
    <div className="px-4 py-3 sm:px-5">
      {editingEstimate && onSaveEstimate && showEstimate ? (
        <BookingCommissionEstimate estimate={estimate} onSave={onSaveEstimate}
          onCancel={() => setEditingEstimate(false)} onSaved={() => setEditingEstimate(false)} />
      ) : <div className="flex flex-wrap items-start justify-between gap-2">
        <dl aria-label="Commission total" className="min-w-0">
          <dt className="text-sm font-semibold text-gray-600">{showEstimate ? 'Estimated Commission' : 'Total Commission Owed'}</dt>
          <dd className="mt-1 text-3xl font-semibold leading-tight tabular-nums [overflow-wrap:anywhere] sm:text-4xl">{total}</dd>
        </dl>
        {showEstimate && onSaveEstimate && <button type="button"
          className="ta-control inline-flex !min-h-11 items-center gap-2 font-semibold hover:bg-brand-50 dark:hover:bg-gray-800"
          aria-label="Edit estimated commission" onClick={() => setEditingEstimate(true)}>
          <BookingEditIcon />
          Edit
        </button>}
      </div>}
      {lines.length > 0 && <section aria-label="Commission breakdown" className="mt-3 divide-y divide-gray-200 border-t border-gray-200">
        {lines.map(line => <CommissionLineBreakdown key={line.id} line={line} />)}
      </section>}
    </div>
    {editingFinancials && <BookingCommissionEditor lines={lines} onSave={onSaveFinancials} onClose={() => setEditingFinancials(false)} />}
  </section>
}

const editableEstimate = (amount: string | null) => String(amount ?? '').replace(/\.0+$/, '')

export function BookingCommissionEstimate({ estimate, onSave, onCancel, onSaved }: {
  estimate: string | null
  onSave: (amount: string | null) => Promise<string | null>
  onCancel?: () => void
  onSaved?: () => void
}) {
  const [draft, setDraft] = useState(() => editableEstimate(estimate))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const amount = draft.trim()
  const valid = !amount || /^(?:\d{1,12}(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)
  const changed = (amount === '' ? null : Number(amount)) !== (estimate === null ? null : Number(estimate))

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (!valid || !changed || saving) return
    setSaving(true)
    setError('')
    try {
      const saved = await onSave(amount || null)
      if (amount && saved === null) {
        setError('The estimate is no longer available for this booking. Refresh to see its current commission.')
      } else {
        setDraft(editableEstimate(saved))
        onSaved?.()
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the estimated commission. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return <form className={onCancel ? 'min-w-0 space-y-2' : 'ta-panel ta-card-accent min-w-0 space-y-2'}
    data-accent={onCancel ? undefined : 'green'} aria-label="Commission estimate" onSubmit={submit}>
    <div className={onCancel ? 'grid gap-2' : 'flex items-end gap-2'}>
      <label className="ta-field flex-1">Estimated Commission
        <span className="relative min-w-0">
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-600">$</span>
          <CurrencyInput value={draft} disabled={saving} placeholder="Enter amount" autoFocus={Boolean(onCancel)}
            className="ta-control w-full !pl-7 !text-xl font-semibold tabular-nums placeholder:text-base placeholder:font-normal placeholder:text-gray-400 dark:placeholder:text-gray-500"
            onChange={value => { setDraft(value); setError('') }} />
        </span>
      </label>
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" className="ta-control" disabled={saving} onClick={onCancel}>Cancel</button>}
        <button type="submit" className="ta-primary shrink-0" disabled={!valid || !changed || saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
    <p className="text-xs italic leading-5 text-gray-600">
      This is a high-level estimate for planning purposes and will be erased after actual commission is entered.
    </p>
    {!valid && <p className="text-sm text-red-700 dark:text-red-300">Enter a dollar amount with up to two decimal places.</p>}
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  </form>
}
