import { useId, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatWholeDollars, formatWholeDollarsCompact } from '../../platform/ui/currency'
import { GroupingFooter, GroupingIcon as Icon, QuietSelect, type Choices } from './GroupingControls'
import { DATE_BASIS_LABEL, periodKey, periodLabel, type DateBasis, type Grouping } from './grouping'

const concepts = [
  { id: 'icon-selects', label: 'Icon selects', description: 'Two understated controls beside the chart title.' },
  { id: 'date-scale', label: 'Date + scale', description: 'A date selector and a small scale switch for frequent period changes.' },
  { id: 'view-menu', label: 'View menu', description: 'One button with a checked list for each setting.' },
  { id: 'chart-footer', label: 'Chart footer', description: 'Keep the header clear and put both controls under the chart.' },
  { id: 'settings-drawer', label: 'Settings drawer', description: 'A sliders icon opens a side panel when you need to adjust the chart.' },
] as const

const bases = (Object.keys(DATE_BASIS_LABEL) as DateBasis[]).map(value => ({ value, label: DATE_BASIS_LABEL[value] }))
const periods: { value: Grouping; label: string }[] = [
  { value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'year', label: 'Year' },
]
const sampleBookings = [
  { start_date: '2026-02-08', end_date: '2026-02-12', booked_at: '2025-12-02', paid_date: '2026-04-10', commission: 1800 },
  { start_date: '2026-04-29', end_date: '2026-05-03', booked_at: '2026-01-14', paid_date: '2026-06-13', commission: 3900 },
  { start_date: '2026-06-30', end_date: '2026-07-02', booked_at: '2026-02-20', paid_date: '2026-09-18', commission: 2850 },
  { start_date: '2026-09-12', end_date: '2026-09-17', booked_at: '2026-05-01', paid_date: null, commission: 5100 },
  { start_date: '2026-12-27', end_date: '2027-01-03', booked_at: '2026-06-17', paid_date: null, commission: 2400 },
]

function QuietChoices<T extends string>({ label, options, value, onChange, scale = false }: Choices<T> & { scale?: boolean }) {
  const name = useId()
  return <fieldset className="min-w-0">
    <legend className={scale ? 'sr-only' : 'px-2 text-xs font-semibold text-gray-600'}>{label}</legend>
    <div className={scale ? 'inline-flex items-center' : 'grid'}>
      {options.map(option => <label key={option.value} className={scale
        ? 'flex min-h-10 cursor-pointer items-center border-b-2 border-transparent px-2 text-sm text-gray-600 hover:text-gray-900 has-[:checked]:border-brand-700 has-[:checked]:font-semibold has-[:checked]:text-brand-700 has-[:focus-visible]:outline has-[:focus-visible]:outline-2'
        : 'flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-md px-2 text-sm text-gray-700 hover:bg-gray-50 has-[:focus-visible]:outline has-[:focus-visible]:outline-2'}>
        <input className="sr-only" type="radio" name={name} checked={value === option.value}
          onChange={() => onChange(option.value)} />
        {option.label}
        {!scale && <span className="text-brand-700">{value === option.value && <Icon name="check" />}</span>}
      </label>)}
    </div>
  </fieldset>
}

function ViewMenu({ children }: { children: ReactNode }) {
  return <details onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
  }} onKeyDown={event => {
    if (event.key === 'Escape' && event.currentTarget.open) {
      event.preventDefault()
      event.currentTarget.open = false
      event.currentTarget.querySelector('summary')?.focus()
    }
  }}>
    <summary className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-gray-700 hover:bg-gray-100">
      <Icon name="sliders" /> View <Icon name="chevron" className="h-3 w-3" />
    </summary>
    <div className="absolute right-0 top-full z-10 mt-1 grid w-56 max-w-[calc(100vw-4rem)] gap-2 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
      {children}
    </div>
  </details>
}

function SettingsDrawer({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const title = useId()
  return <>
    <button ref={trigger} type="button" className="ta-icon-button" aria-label="Chart settings" title="Chart settings"
      aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); dialog.current?.showModal() }}><Icon name="sliders" /></button>
    <dialog ref={dialog} className="ta-crm-drawer" aria-labelledby={title} onClose={() => trigger.current?.focus()}>
      <div className="space-y-5 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 id={title} className="font-semibold">Chart settings</h3>
          <button type="button" className="ta-control" onClick={() => dialog.current?.close()}>Done</button>
        </div>
        {children}
      </div>
    </dialog>
  </>
}

export default function CommissionGroupingLab() {
  const [params, setParams] = useSearchParams()
  const concept = concepts.find(item => item.id === params.get('concept')) ?? concepts[0]
  const [basis, setBasis] = useState<DateBasis>('start_date')
  const [period, setPeriod] = useState<Grouping>('quarter')
  const periodTitle = periods.find(item => item.value === period)?.label ?? 'Quarter'
  const dateChoices = { label: 'Group Bookings By', options: bases, value: basis, onChange: setBasis }
  const periodChoices = { label: 'Period', options: periods, value: period, onChange: setPeriod }
  const totals = new Map<string, number>()
  for (const row of sampleBookings) {
    const key = periodKey(row[basis], period)
    if (key !== 'Unscheduled') totals.set(key, (totals.get(key) ?? 0) + row.commission)
  }
  const data = [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([key, commission]) => ({
    name: periodLabel(key, period), commission,
  }))

  return <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-6 sm:px-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Commission Grouping Lab</h1>
        <p className="mt-1 text-sm text-gray-600">Compare five controls using the same sample bookings and chart.</p></div>
      <Link to="/experimental/booking-designs" className="text-sm font-medium text-brand-700 hover:underline">Booking Design Lab</Link>
    </header>
    <nav className="flex flex-wrap gap-2" aria-label="Grouping design concepts">
      {concepts.map(item => <button key={item.id} type="button" className="ta-chip"
        aria-pressed={concept.id === item.id} onClick={() => setParams({ concept: item.id }, { replace: true })}>{item.label}</button>)}
    </nav>
    <section className="ta-panel space-y-4" aria-label="Grouping design preview">
      <p className="text-sm text-gray-600">{concept.description}</p>
      <div className="border-t border-gray-100 pt-3">
        <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">Commission</h2>
            <p className="text-sm text-gray-500">{DATE_BASIS_LABEL[basis]} · {periodTitle}</p>
          </div>
          {concept.id === 'icon-selects' && <div className="flex flex-wrap items-center gap-1">
            <QuietSelect icon="grouping" {...dateChoices} /><QuietSelect icon="calendar" {...periodChoices} />
          </div>}
          {concept.id === 'date-scale' && <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <QuietSelect icon="grouping" {...dateChoices} /><QuietChoices scale {...periodChoices} />
          </div>}
          {concept.id === 'view-menu' && <ViewMenu>
            <QuietChoices {...dateChoices} />
            <div className="border-t border-gray-100 pt-2"><QuietChoices {...periodChoices} /></div>
          </ViewMenu>}
          {concept.id === 'settings-drawer' && <SettingsDrawer>
            <QuietChoices {...dateChoices} />
            <QuietChoices {...periodChoices} />
          </SettingsDrawer>}
        </div>
        <div className="mt-2 min-w-0 overflow-hidden">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 10, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis width={48} tickFormatter={formatWholeDollarsCompact} tick={{ fontSize: 11 }} />
              <Tooltip formatter={value => formatWholeDollars(Number(value))} />
              <Bar dataKey="commission" name="Commission" fill="#487985" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {concept.id === 'chart-footer' && <GroupingFooter dateChoices={dateChoices} periodChoices={periodChoices} />}
        <p className="text-sm text-gray-600" role="status">{data.length} {periodTitle.toLowerCase()} {data.length === 1 ? 'bucket' : 'buckets'} · {formatWholeDollars(data.reduce((sum, item) => sum + item.commission, 0))} sample commission</p>
      </div>
    </section>
  </div>
}
