import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { compareDates, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin'
import { ViewState } from '../../platform/ui'
import { useCommissionEvents } from './resources'
import type { BookingStatus } from './types'

const concepts = [
  { key: 'register', name: 'Register', view: 'Sortable booking table', entry: 'Full-page form' },
  { key: 'workbench', name: 'Workbench', view: 'List with a detail pane', entry: 'Side drawer' },
  { key: 'pipeline', name: 'Pipeline', view: 'Bookings by deal stage', entry: 'Guided wizard' },
  { key: 'agenda', name: 'Agenda', view: 'Bookings by arrival month', entry: 'Progressive sections' },
  { key: 'cards', name: 'Card gallery', view: 'Visual booking cards', entry: 'Inline quick capture' },
] as const
type Concept = typeof concepts[number]['key']
type Draft = { name: string; client: string; destination: string; arrival: string; departure: string; stage: BookingStatus; notes: string }
type Booking = Draft & { id: string; source: 'sample' | 'live' | 'draft' }
const stages: { value: BookingStatus; label: string }[] = [
  { value: 'prospect', label: 'Prospect' }, { value: 'tentative', label: 'Tentative' }, { value: 'definite', label: 'Booked' },
  { value: 'on_hold', label: 'On hold' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'lost', label: 'Lost' },
]
const emptyDraft: Draft = { name: '', client: '', destination: '', arrival: '', departure: '', stage: 'prospect', notes: '' }
const samples: Booking[] = [
  { id: 'sample-1', source: 'sample', name: 'Leadership Retreat', client: 'Northstar Labs', destination: 'Scottsdale, AZ', arrival: '2027-02-08', departure: '2027-02-11', stage: 'definite', notes: 'Confirm the private dining option with the venue.' },
  { id: 'sample-2', source: 'sample', name: 'Field Team Summit', client: 'Aspen & Co.', destination: 'Denver, CO', arrival: '2027-03-16', departure: '2027-03-19', stage: 'tentative', notes: 'Two venues shortlisted for the client.' },
  { id: 'sample-3', source: 'sample', name: 'Partner Forum', client: 'Juniper Systems', destination: 'Austin, TX', arrival: '2027-03-23', departure: '2027-03-26', stage: 'prospect', notes: 'Awaiting a final headcount.' },
  { id: 'sample-4', source: 'sample', name: 'Annual Strategy Meeting', client: 'Harbor Works', destination: 'Nashville, TN', arrival: '', departure: '', stage: 'on_hold', notes: 'Dates depend on the leadership calendar.' },
]

const stageLabel = (stage: BookingStatus) => stages.find(item => item.value === stage)?.label ?? stage
const day = (value: string) => Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(Date.parse(value)) : 'To be decided'

function Status({ stage }: { stage: BookingStatus }) {
  return <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{stageLabel(stage)}</span>
}

function Details({ booking }: { booking: Booking }) {
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="text-xl font-semibold">{booking.name}</h2><Status stage={booking.stage} /></div>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {([['Client', booking.client], ['Destination', booking.destination], ['Arrival', day(booking.arrival)], ['Departure', day(booking.departure)]] as const).map(([label, value]) =>
        <div key={label}><dt className="font-semibold text-gray-600">{label}</dt><dd className="mt-0.5">{value || '—'}</dd></div>)}
    </dl>
    {booking.notes && <p className="whitespace-pre-wrap break-words border-t border-gray-100 pt-3 text-sm text-gray-700">{booking.notes}</p>}
    {booking.source === 'live' && <Link className="inline-block font-semibold text-brand-700 hover:underline" to={`/commissions/${booking.id}`}>Open booking in Stellina</Link>}
  </div>
}

function LabDialog({ title, side, children, onClose }: { title: string; side?: boolean; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onClose={onClose}
    className={side ? 'ta-crm-drawer' : 'ta-lab-dialog'} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    }}>
    <div className="min-w-0 space-y-4 p-5">
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold" id={titleId}>{title}</h2>
        <button className="ta-control" type="button" onClick={() => ref.current?.close()}>Close</button>
      </header>
      {children}
    </div>
  </dialog>
}

function EntryForm({ mode, onSave, onCancel }: { mode: Concept; onSave: (draft: Draft) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(emptyDraft)
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const wizard = mode === 'pipeline'
  const quick = mode === 'cards'
  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(previous => ({ ...previous, [key]: value }))
    setError('')
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.name.trim()) {
      setStep(0)
      setError('Enter a booking name.')
      return
    }
    if (draft.arrival && draft.departure && draft.arrival > draft.departure) {
      setStep(1)
      setError('Departure must be on or after arrival.')
      return
    }
    if (wizard && step < 2) { setStep(value => value + 1); return }
    onSave({ ...draft, name: draft.name.trim() })
  }
  const name = <label className="ta-field"><span>Booking name</span><input required className="ta-control" value={draft.name} onChange={event => set('name', event.target.value)} /></label>
  const basics = <div className="grid gap-3 sm:grid-cols-2">
    {name}
    <label className="ta-field"><span>Client</span><input className="ta-control" value={draft.client} onChange={event => set('client', event.target.value)} /></label>
    <label className="ta-field"><span>Destination</span><input className="ta-control" value={draft.destination} onChange={event => set('destination', event.target.value)} /></label>
  </div>
  const dates = <div className="grid gap-3 sm:grid-cols-2">
    <label className="ta-field"><span>Arrival</span><input type="date" className="ta-control" value={draft.arrival} onChange={event => set('arrival', event.target.value)} /></label>
    <label className="ta-field"><span>Departure</span><input type="date" className="ta-control" value={draft.departure} onChange={event => set('departure', event.target.value)} /></label>
  </div>
  const stage = <label className="ta-field"><span>Deal stage</span><select className="ta-control" value={draft.stage}
    onChange={event => set('stage', event.target.value as BookingStatus)}>{stages.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
  const notes = <label className="ta-field"><span>Notes</span><textarea rows={3} className="ta-control" value={draft.notes}
    onChange={event => set('notes', event.target.value)} /></label>

  return <form className="space-y-4" onSubmit={submit}>
    {wizard ? <>
      <ol className="flex flex-wrap gap-2 text-sm font-semibold" aria-label="Entry steps">
        {['Booking details', 'Trip dates', 'Review'].map((label, index) =>
          <li key={label} className={index === step ? 'rounded-full bg-brand-50 px-3 py-1 text-brand-700' : 'px-3 py-1 text-gray-600'}
            aria-current={index === step ? 'step' : undefined}>{label}</li>)}
      </ol>
      {step === 0 && <>{basics}{stage}</>}
      {step === 1 && <>{dates}{notes}</>}
      {step === 2 && <Details booking={{ ...draft, id: 'review', source: 'draft' }} />}
    </> : mode === 'agenda' ? <>
      {basics}
      <details open className="rounded-lg border border-gray-200 p-3"><summary className="mb-3 cursor-pointer font-semibold">Schedule</summary>{dates}</details>
      <details className="space-y-3 rounded-lg border border-gray-200 p-3"><summary className="cursor-pointer font-semibold">Deal stage and notes</summary>{stage}{notes}</details>
    </> : quick ? <>
      <div className="grid items-end gap-3 sm:grid-cols-2">{name}{stage}</div>
      <details className="space-y-3 rounded-lg border border-gray-200 p-3">
        <summary className="cursor-pointer font-semibold">Add trip details</summary>
        <label className="ta-field"><span>Client</span><input className="ta-control" value={draft.client} onChange={event => set('client', event.target.value)} /></label>
        <label className="ta-field"><span>Destination</span><input className="ta-control" value={draft.destination} onChange={event => set('destination', event.target.value)} /></label>
        {dates}{notes}
      </details>
    </> : <>{basics}{dates}{stage}{notes}</>}
    {error && <p className="text-sm font-medium text-red-700" role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="ta-primary">{wizard && step < 2 ? 'Continue' : quick ? 'Add demo booking' : 'Save demo booking'}</button>
      {wizard && step > 0 && <button type="button" className="ta-control" onClick={() => setStep(value => value - 1)}>Back</button>}
      <button type="button" className="ta-control" onClick={onCancel}>Cancel</button>
    </div>
  </form>
}

function Register({ rows, onSelect }: { rows: Booking[]; onSelect: (booking: Booking) => void }) {
  const [sort, setSort] = useState<{ key: 'name' | 'destination' | 'arrival' | 'stage'; dir: SortDirection }>({ key: 'arrival', dir: 'asc' })
  const columns = [['name', 'Booking'], ['destination', 'Destination'], ['arrival', 'Arrival'], ['stage', 'Stage']] as const
  const ordered = [...rows].sort((a, b) => sort.key === 'arrival' ? compareDates(a.arrival, b.arrival, sort.dir) :
    (sort.key === 'stage' ? stageLabel(a.stage).localeCompare(stageLabel(b.stage)) : a[sort.key].localeCompare(b[sort.key])) * (sort.dir === 'asc' ? 1 : -1))
  return <TableFrame label="Booking register">
    <table role="table" className="ta-table">
      <thead role="rowgroup"><tr role="row">{columns.map(([key, label]) => <SortHeader key={key} active={sort.key === key} dir={sort.dir}
        onClick={() => setSort(previous => ({ key, dir: previous.key === key && previous.dir === 'asc' ? 'desc' : 'asc' }))}>{label}</SortHeader>)}</tr></thead>
      <tbody role="rowgroup">{ordered.map(row => <tr key={row.id} role="row">
        <th scope="row" role="rowheader" data-label="Booking"><BookingButton row={row} onSelect={onSelect} /></th>
        <td role="cell" data-label="Destination">{row.destination || '—'}</td>
        <td role="cell" data-label="Arrival">{day(row.arrival)}</td>
        <td role="cell" data-label="Stage"><Status stage={row.stage} /></td>
      </tr>)}</tbody>
    </table>
  </TableFrame>
}
function BookingButton({ row, onSelect }: { row: Booking; onSelect: (booking: Booking) => void }) {
  return <button type="button" className="break-words text-left font-semibold text-brand-700 hover:underline" onClick={() => onSelect(row)}>{row.name}</button>
}

function Collection({ mode, rows, picked, onSelect }: { mode: Concept; rows: Booking[]; picked: Booking | null; onSelect: (booking: Booking) => void }) {
  if (!rows.length) return <ViewState kind="empty" title="No bookings to preview" message="Change the source or search." />
  if (mode === 'register') return <Register rows={rows} onSelect={onSelect} />
  if (mode === 'workbench') return <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)]">
    <ul className="ta-panel max-h-[30rem] divide-y divide-gray-100 overflow-y-auto" aria-label="Bookings">
      {rows.map(row => <li key={row.id}><button type="button" aria-pressed={picked?.id === row.id} onClick={() => onSelect(row)}
        className={`w-full rounded-lg p-3 text-left ${picked?.id === row.id ? 'bg-brand-50' : 'hover:bg-gray-50'}`}>
        <strong className="block break-words text-sm">{row.name}</strong><span className="text-sm text-gray-600">{row.client || row.destination}</span>
      </button></li>)}
    </ul>
    <section className="ta-panel"><Details booking={picked ?? rows[0]} /></section>
  </div>
  if (mode === 'pipeline') return <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {stages.map(stage => {
      const matches = rows.filter(row => row.stage === stage.value)
      return <section key={stage.value} className="ta-panel max-h-[28rem] space-y-3 overflow-y-auto">
        <h2 className="font-semibold">{stage.label} <span className="text-sm font-normal text-gray-600">({matches.length})</span></h2>
        {matches.length ? <ul className="space-y-2">{matches.map(row => <li key={row.id} className="rounded-lg border border-gray-200 p-2">
          <BookingButton row={row} onSelect={onSelect} /><p className="text-sm text-gray-600">{row.destination || row.client}</p>
        </li>)}</ul> : <p className="text-sm text-gray-600">No bookings</p>}
      </section>
    })}
  </div>
  if (mode === 'agenda') {
    const groups = new Map<string, Booking[]>()
    for (const row of [...rows].sort((a, b) => compareDates(a.arrival, b.arrival, 'asc'))) {
      const month = Number.isFinite(Date.parse(row.arrival)) ? row.arrival.slice(0, 7) : ''
      groups.set(month, [...(groups.get(month) || []), row])
    }
    return <div className="space-y-4">{[...groups].map(([month, bookings]) => <section className="ta-panel" key={month}>
      <h2 className="mb-3 text-lg font-semibold">{month ? new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${month}-01`)) : 'Dates to be decided'}</h2>
      <ol className="divide-y divide-gray-100 border-l-2 border-brand-100 pl-3">{bookings.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <span className="text-sm text-gray-600">{day(row.arrival)}</span><BookingButton row={row} onSelect={onSelect} /><Status stage={row.stage} />
      </li>)}</ol>
    </section>)}</div>
  }
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(row => <article className="ta-panel space-y-3 border-t-4 border-t-brand-300" key={row.id}>
    <Status stage={row.stage} /><h2><BookingButton row={row} onSelect={onSelect} /></h2>
    <p className="text-sm text-gray-600">{[row.client, row.destination].filter(Boolean).join(' · ') || 'Details pending'}</p>
    <p className="text-sm font-medium">{day(row.arrival)}</p>
  </article>)}</div>
}

function LiveBookings({ children }: { children: (rows: Booking[]) => ReactNode }) {
  const resource = useCommissionEvents()
  if (resource.error) return <ViewState kind="unavailable" title="Live bookings are unavailable" action={<button type="button" onClick={resource.refetch}>Try again</button>} />
  if (!resource.data) return <ViewState kind="loading" title="Loading live bookings" />
  return children(resource.data.map(booking => ({
    id: booking.id, source: 'live', name: booking.meeting_name, client: booking.client_company_name ?? '',
    destination: booking.destinations?.join(', ') || booking.destination || '', arrival: booking.arrival_date ?? '', departure: booking.depart_date ?? '',
    stage: booking.booking_status, notes: '',
  })))
}

export default function BookingDesignLab() {
  const [params, setParams] = useSearchParams()
  const concept = concepts.find(item => item.key === params.get('concept')) ?? concepts[0]
  const mode = concept.key
  const [source, setSource] = useState<'sample' | 'live'>('sample')
  const [drafts, setDrafts] = useState<Booking[]>([])
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Booking | null>(null)
  const [composing, setComposing] = useState(false)
  const [saved, setSaved] = useState('')
  const headings = { register: 'New booking', workbench: 'New booking', pipeline: 'New booking wizard', agenda: 'Plan a booking', cards: 'Quick add booking' }
  const cancel = () => setComposing(false)
  const save = (draft: Draft) => {
    setDrafts(previous => [{ ...draft, id: crypto.randomUUID(), source: 'draft' }, ...previous])
    setSource('sample')
    setPicked(null)
    setQuery('')
    setSaved(`Added ${draft.name} to the demo bookings.`)
    cancel()
  }
  const entry = composing && <EntryForm mode={mode} onSave={save} onCancel={cancel} />
  const collection = (rows: Booking[]) => {
    const search = query.trim().toLowerCase()
    const matching = rows.filter(row => [row.name, row.client, row.destination].some(value => value.toLowerCase().includes(search)))
    return <Collection key={mode} mode={mode} rows={matching} picked={matching.find(row => row.id === picked?.id) ?? null} onSelect={setPicked} />
  }
  return <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-6 sm:px-6">
    <header className="space-y-1">
      <h1 className="text-2xl font-bold">Booking Design Lab</h1>
      <p className="text-sm text-gray-600">Try five ways to enter and review bookings. Demo entries disappear when you leave this page. Live bookings are read-only here.</p>
      <Link to="/experimental/commission-grouping" className="inline-block text-sm font-medium text-brand-700 hover:underline">Commission Grouping Lab</Link>
    </header>
    <nav aria-label="Booking design concepts" className="flex flex-wrap gap-2">
      {concepts.map(item => <button key={item.key} type="button" aria-pressed={item.key === mode} className="ta-chip" onClick={() => {
        setParams({ concept: item.key }, { replace: true }); setPicked(null); setComposing(false); setSaved('')
      }}>{item.name}</button>)}
    </nav>
    <div className="ta-panel flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="font-semibold">{concept.name}</h2><p className="text-sm text-gray-600">{concept.view} · {concept.entry}</p></div>
      <button className="ta-primary" type="button" onClick={() => { setSaved(''); setComposing(true) }}>{headings[mode]}</button>
    </div>
    {saved && <p role="status" className="text-sm font-medium text-brand-700">{saved}</p>}
    {composing && (mode === 'workbench' || mode === 'pipeline') && <LabDialog title={headings[mode]} side={mode === 'workbench'} onClose={cancel}>{entry}</LabDialog>}
    {composing && (mode === 'register' || mode === 'agenda' || mode === 'cards') && <section className="ta-panel space-y-3" aria-label={headings[mode]}>
      <h2 className="text-lg font-semibold">{headings[mode]}</h2>{entry}
    </section>}
    {!(composing && mode === 'register') && <>
      <div className="grid items-end gap-3 sm:grid-cols-2">
        <label className="ta-field"><span>Search bookings</span><input type="search" className="ta-control" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="ta-field"><span>Booking source</span><select className="ta-control" value={source} onChange={event => {
          setPicked(null); setSource(event.target.value === 'live' ? 'live' : 'sample')
        }}><option value="sample">Demo bookings</option><option value="live">Live bookings (read-only)</option></select></label>
      </div>
      {source === 'live' ? <LiveBookings>{collection}</LiveBookings> : collection([...drafts, ...samples])}
    </>}
    {picked && mode !== 'workbench' && <LabDialog title="Booking details" onClose={() => setPicked(null)}><Details booking={picked} /></LabDialog>}
  </div>
}
