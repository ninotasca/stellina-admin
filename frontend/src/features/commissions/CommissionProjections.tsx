import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../../platform/http'
import { useRemoteResource } from '../../platform/state'
import { ViewState } from '../../platform/ui'
import { CollectionFilter, CollectionFilterBar, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin'
import { formatWholeDollars } from '../../platform/ui/currency'
import { commissionApi } from './api'
import { periodLabel, type Grouping } from './grouping'
import { QuietSelect } from './GroupingControls'
import type { BookingStatus, ProjectionBucket } from './types'

const stageOptions = [
  { value: 'definite', label: 'Definite' },
  { value: 'tentative', label: 'Tentative' },
  { value: 'prospect', label: 'Prospect' },
] satisfies { value: BookingStatus; label: string }[]
const defaults = { definite: 100, tentative: 50, prospect: 20 }
type Weights = typeof defaults
const weightsKeys = ['definite', 'tentative', 'prospect'] as const
const periods = [{ value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'year', label: 'Year' }] satisfies { value: Grouping; label: string }[]
const columns = [
  ['period', 'Period', ''], ['line_item_count', 'Lines', ''], ['revenue_total', 'Revenue', ''],
  ['revenue_weighted', 'Revenue (W)', 'ta-projection-weighted'], ['commission_total', 'Commission', ''],
  ['commission_weighted', 'Commission (W)', 'ta-projection-weighted'], ['paid_total', 'Paid', 'ta-projection-paid'],
  ['outstanding_total', 'Outstanding', 'ta-projection-outstanding'],
] as const
type Column = typeof columns[number][0]
const fmt = (value: string) => formatWholeDollars(Number(value))

function sortProjection(left: ProjectionBucket, right: ProjectionBucket, key: Column, dir: SortDirection) {
  const direction = dir === 'asc' ? 1 : -1
  if (key !== 'period') return (Number(left[key]) - Number(right[key])) * direction
  if (left.period === right.period) return 0
  if (left.period === 'Unscheduled') return 1
  if (right.period === 'Unscheduled') return -1
  // API keys are year-first, with zero-padded months and Q1–Q4.
  return left.period.localeCompare(right.period, 'en', { numeric: true }) * direction
}

export default function CommissionProjections() {
  const [grouping, setGrouping] = useState<Grouping>('quarter')
  const [statuses, setStatuses] = useState<Set<BookingStatus> | null>(null)
  const [draft, setDraft] = useState<Weights>(defaults)
  const [weights, setWeights] = useState<Weights>(defaults)
  const [sort, setSort] = useState<{ key: Column; dir: SortDirection }>({ key: 'period', dir: 'asc' })
  const active = stageOptions.filter(({ value }) => statuses === null || statuses.has(value)).map(({ value }) => value)
  const resource = useRemoteResource(`commissions:projections:protected:${grouping}:${active.join(',')}:${JSON.stringify(weights)}`,
    signal => active.length === 0 ? Promise.resolve(null) : commissionApi.projections({
      grouping, statuses: active, weight_definite: weights.definite / 100,
      weight_tentative: weights.tentative / 100, weight_prospect: weights.prospect / 100,
    }, signal))
  const data = resource.data
  const rows = [...(data?.buckets ?? [])].sort((a, b) => sortProjection(a, b, sort.key, sort.dir))
  const weightsChanged = weightsKeys.some(key => draft[key] !== weights[key])
  const settingsChanged = weightsKeys.some(key => draft[key] !== defaults[key] || weights[key] !== defaults[key])

  function toggleStatus(status: BookingStatus) {
    const next = new Set<BookingStatus>(active)
    if (next.has(status)) next.delete(status)
    else next.add(status)
    setStatuses(next.size === stageOptions.length ? null : next)
  }

  return <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
    <header>
      <Link to="/commissions" className="text-sm font-medium text-brand-700 hover:underline">Commission Tracker</Link>
      <h1 className="mt-1 text-2xl font-bold text-gray-900">Commission Projections</h1>
    </header>
    <section className="ta-panel" aria-label="Projection filters">
      <CollectionFilterBar filters={stageOptions.map(({ value, label }) => ({
        label, active: active.includes(value), changed: !active.includes(value), onClick: () => toggleStatus(value),
      }))} advancedActive={statuses !== null || settingsChanged} onClear={() => {
        setStatuses(null); setDraft(defaults); setWeights(defaults)
      }} advanced={<>
        <CollectionFilter label="Deal Stage" options={stageOptions} selected={statuses} onChange={setStatuses} />
        <form className="space-y-2" onSubmit={event => { event.preventDefault(); setWeights(draft) }}>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Probability weights (%)</legend>
            {weightsKeys.map(key => <label key={key} className="ta-field">
              <span>{stageOptions.find(option => option.value === key)?.label}</span>
              <input className="ta-control w-full" type="number" min="0" max="100" value={draft[key]}
                onChange={event => setDraft(previous => ({ ...previous, [key]: Math.max(0, Math.min(100, Number(event.target.value))) }))} />
            </label>)}
          </fieldset>
          <button className="ta-primary" type="submit" disabled={!weightsChanged}>Apply weights</button>
        </form>
      </>} />
    </section>
    {resource.error ? <ViewState kind="unavailable" title="Commission projections are unavailable"
      message={getApiErrorMessage(resource.error, 'Failed to load projections.')}
      action={<button type="button" onClick={resource.refetch}>Try again</button>} />
      : active.length === 0 ? <ViewState kind="empty" title="No deal stages selected" message="Select a deal stage to see projections." />
      : resource.status === 'loading' ? <ViewState kind="loading" title="Computing projections" />
      : data && <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total Commission" value={data.grand_total.commission_total} />
          <Stat label="Weighted Commission" value={data.grand_total.commission_weighted} tone="ta-projection-weighted" />
          <Stat label="Paid to Date" value={data.grand_total.paid_total} tone="ta-projection-paid" />
          <Stat label="Outstanding" value={data.grand_total.outstanding_total} tone="ta-projection-outstanding" />
        </div>
        <TableFrame label="Projection periods" wide>
          <table className="ta-table" role="table">
            <thead role="rowgroup"><tr role="row">{columns.map(([key, label]) => <SortHeader key={key} active={sort.key === key} right={key !== 'period'} dir={sort.dir}
              onClick={() => setSort(previous => ({ key, dir: previous.key === key && previous.dir === 'asc' ? 'desc' : 'asc' }))}>{label}</SortHeader>)}</tr></thead>
            <tbody role="rowgroup">{rows.length === 0 ? <tr role="row"><td className="ta-empty" colSpan={columns.length}>No projections match these filters.</td></tr>
              : rows.map(row => <tr key={row.period} role="row">
                <th scope="row" role="rowheader" data-label="Period">{periodLabel(row.period, data.grouping)}</th>
                <ProjectionAmounts row={row} />
              </tr>)}</tbody>
            {rows.length > 0 && <tfoot role="rowgroup"><tr role="row" className="bg-gray-50 font-semibold"><td role="cell">Total</td><ProjectionAmounts row={data.grand_total} /></tr></tfoot>}
          </table>
        </TableFrame>
      </>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-2">
      <p className="text-sm text-gray-500">(W) means weighted by booking probability. Periods use line-item arrival dates.</p>
      <QuietSelect label="Period" icon="calendar" options={periods} value={grouping} onChange={setGrouping} />
    </div>
  </div>
}

function ProjectionAmounts({ row }: { row: ProjectionBucket }) {
  return <>{columns.slice(1).map(([key, label, color]) => <td key={key} role="cell" data-label={label} className={`text-right tabular-nums ${color}`}>
    {key === 'line_item_count' ? row[key] : fmt(String(row[key]))}
  </td>)}</>
}

function Stat({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return <div className="ta-panel">
    <p className="text-sm text-gray-600">{label}</p>
    <p className={`mt-1 break-words text-xl font-semibold tabular-nums ${tone}`}>{fmt(value)}</p>
  </div>
}
