import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCommissionEvents } from '../commissions'
import { ViewState } from '../../platform/ui'
import { formatWholeDollars } from '../../platform/ui/currency'
import { formatDate } from '../../platform/ui/date'
import { TableFrame } from '../../platform/ui/TailAdmin'
import { demoHomeWork, HOME_QUEUES, homeQueue, homeQueueStage, homeWork, type HomeItem, type HomeQueue } from './home-work'

const concepts = [
  { key: 'board-desk', name: 'Board + Desk', description: 'Review pipeline bookings on the left and invoice follow-ups on the right.' },
  { key: 'actions', name: 'Action List', description: 'One list puts invoice work first and keeps pipeline bookings just below it.' },
  { key: 'split', name: 'Split Desk', description: 'Keep the action list and the pipeline visible side by side.' },
  { key: 'tabs', name: 'Tabbed Queues', description: 'Give each type of work the full width of the page.' },
  { key: 'board', name: 'Work Board', description: 'Scan three lanes of cards grouped by the next action.' },
  { key: 'agenda', name: 'Date Agenda', description: 'See older follow-ups and upcoming meetings in date order.' },
  { key: 'inbox', name: 'Inbox', description: 'Select an item to preview its context before opening the booking.' },
  { key: 'review', name: 'Guided Review', description: 'Work through one queue and one item at a time.' },
  { key: 'priority', name: 'Priority Grid', description: 'Separate invoices to send and older payment follow-ups from the rest.' },
  { key: 'register', name: 'Compact Register', description: 'Compare dates, payers, and amounts in one dense table.' },
  { key: 'tiles', name: 'Jump Pad', description: 'Start with three large shortcuts that open filtered live queues.' },
] as const
type Concept = typeof concepts[number]['key']
type InspectItem = (item: HomeItem) => void

const linkClass = 'text-sm font-semibold text-brand-700 hover:underline'
const queueLabel = (queue: HomeQueue) => homeQueueStage(queue).label
const amountLabel = (item: HomeItem) => typeof item.amount === 'number' && Number.isFinite(item.amount)
  ? formatWholeDollars(item.amount) : '—'

function dateLabel(item: HomeItem) {
  if (item.queue === 'in_pipeline') return item.date ? `Starts ${formatDate(item.date)}` : 'Dates pending'
  const action = item.queue === 'needs_invoice' ? 'Meeting ended' : 'Invoice sent'
  return item.age === undefined ? formatDate(item.date) : `${action} ${item.age}d ago`
}

function QueueBadge({ queue }: { queue: HomeQueue }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-2 py-1 text-xs font-semibold text-gray-700">
    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: homeQueueStage(queue).color }} />
    {queueLabel(queue)}
  </span>
}

function QueueLink({ queue }: { queue: HomeQueue }) {
  return <Link className={linkClass} to={homeQueue[queue].href}>
    {queue === 'in_pipeline' ? 'Open pipeline in Bookings' : `Open ${queueLabel(queue)} in Invoices`} <span aria-hidden="true">→</span>
  </Link>
}

function ItemLink({ item, inspect, action = false }: { item: HomeItem; inspect: InspectItem; action?: boolean }) {
  const label = action ? homeQueue[item.queue].action : item.title
  return item.eventId
    ? <Link className={linkClass} to={`/commissions/${item.eventId}`}>{label}</Link>
    : <button className={`${linkClass} text-left`} type="button" onClick={() => inspect(item)}>{label}</button>
}

function ItemList({ items, inspect, empty = 'No items in this queue.', showQueue = false }: {
  items: HomeItem[]; inspect: InspectItem; empty?: string; showQueue?: boolean
}) {
  if (!items.length) return <p className="py-3 text-sm text-gray-600">{empty}</p>
  return <ul className="divide-y divide-gray-100">
    {items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 break-words">
        <ItemLink item={item} inspect={inspect} />
        <p className="text-xs text-gray-600">{[item.context, item.location].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
        {showQueue && <QueueBadge queue={item.queue} />}
        {item.stage && <span className="font-medium">{item.stage}</span>}
        <span>{dateLabel(item)}</span>
      </div>
    </li>)}
  </ul>
}

function QueuePanel({ queue, items, inspect, tinted = false }: {
  queue: HomeQueue; items: HomeItem[]; inspect: InspectItem; tinted?: boolean
}) {
  return <section className={`ta-panel space-y-2 ${tinted ? 'ta-lifecycle-card' : ''}`}
    style={tinted ? { '--ta-lifecycle-accent': homeQueueStage(queue).color } as CSSProperties : undefined}
    aria-label={queueLabel(queue)}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{queueLabel(queue)} <span className="text-sm font-normal text-gray-600">({items.length})</span></h3>
      <QueueLink queue={queue} />
    </div>
    <ItemList items={items} inspect={inspect} empty={homeQueue[queue].empty} />
  </section>
}

function PipelineBookingCard({ item, inspect }: { item: HomeItem; inspect: InspectItem }) {
  return <li className="rounded-lg border border-gray-200 bg-white p-3">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <div className="min-w-0 break-words">
        <h4 className="font-semibold text-gray-900">{item.context || 'Company not recorded'}</h4>
        <ItemLink item={item} inspect={inspect} />
      </div>
      {item.stage && <span className={`justify-self-end whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${
        item.stage === 'Tentative' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-800'
      }`}>{item.stage}</span>}
    </div>
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 text-xs text-gray-600">
      <span className="break-words">{item.location || '—'}</span>
      <time dateTime={item.date ?? undefined} className="whitespace-nowrap text-right tabular-nums">{dateLabel(item)}</time>
    </div>
  </li>
}

function BoardDesk({ items, inspect }: WorkProps) {
  const pipeline = inQueue(items, 'in_pipeline')
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <section className="ta-panel ta-lifecycle-card space-y-3" aria-label="Pipeline bookings"
      style={{ '--ta-lifecycle-accent': homeQueueStage('in_pipeline').color } as CSSProperties}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">In Pipeline <span className="text-sm font-normal text-gray-600">({pipeline.length})</span></h3>
        <QueueLink queue="in_pipeline" />
      </div>
      {pipeline.length
        ? <ul className="space-y-2">{pipeline.map(item => <PipelineBookingCard key={item.id} item={item} inspect={inspect} />)}</ul>
        : <p className="text-sm text-gray-600">{homeQueue.in_pipeline.empty}</p>}
    </section>
    <div className="grid gap-4" aria-label="Invoice follow-ups" role="group">
      <QueuePanel queue="needs_invoice" items={inQueue(items, 'needs_invoice')} inspect={inspect} tinted />
      <QueuePanel queue="awaiting_payment" items={inQueue(items, 'awaiting_payment')} inspect={inspect} tinted />
    </div>
  </div>
}

function WorkCard({ item, inspect }: { item: HomeItem; inspect: InspectItem }) {
  return <article className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
    <ItemLink item={item} inspect={inspect} />
    <p className="text-sm text-gray-600">{[item.context, item.location].filter(Boolean).join(' · ')}</p>
    <div className="flex flex-wrap justify-between gap-1 text-xs text-gray-600">
      <span>{dateLabel(item)}</span>
      <span className="font-semibold tabular-nums">{item.stage ?? amountLabel(item)}</span>
    </div>
  </article>
}

function ItemDetails({ item, inspect, showAction = true }: { item: HomeItem; inspect: InspectItem; showAction?: boolean }) {
  return <div className="space-y-3 break-words">
    <QueueBadge queue={item.queue} />
    <h3 className="text-xl font-semibold">{item.title}</h3>
    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      {[
        [item.queue === 'in_pipeline' ? 'Client' : 'Who owes you', item.context],
        ['Location', item.location], ['Timing', dateLabel(item)],
        item.stage ? ['Booking status', item.stage] : ['Commission', amountLabel(item)],
      ].map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="text-gray-600">{value || '—'}</dd></div>)}
    </dl>
    {showAction && <ItemLink item={item} inspect={inspect} action />}
  </div>
}

type WorkProps = { items: HomeItem[]; inspect: InspectItem }
const inQueue = (items: HomeItem[], queue: HomeQueue) => items.filter(item => item.queue === queue)

function QueuePicker({ items, selected, onChange }: { items: HomeItem[]; selected: HomeQueue; onChange: (queue: HomeQueue) => void }) {
  return <div role="group" aria-label="Work queues" className="flex flex-wrap gap-2">
    {HOME_QUEUES.map(queue => <button type="button" key={queue} className="ta-chip" aria-pressed={queue === selected}
      onClick={() => onChange(queue)}>{queueLabel(queue)} ({inQueue(items, queue).length})</button>)}
  </div>
}

function TabbedQueues({ items, inspect }: WorkProps) {
  const [queue, setQueue] = useState<HomeQueue>('needs_invoice')
  return <div className="space-y-3">
    <QueuePicker items={items} selected={queue} onChange={setQueue} />
    <QueuePanel queue={queue} items={inQueue(items, queue)} inspect={inspect} />
  </div>
}

function Inbox({ items, inspect }: WorkProps) {
  const [selected, setSelected] = useState<string>()
  const item = items.find(candidate => candidate.id === selected) ?? items[0]
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
    <section className="ta-panel max-h-72 space-y-3 overflow-y-auto lg:max-h-[36rem]" aria-label="Inbox items">
      {HOME_QUEUES.map(queue => (
        <div key={queue}>
          <h3 className="mb-1 text-sm font-semibold">{queueLabel(queue)}</h3>
          {inQueue(items, queue).length ? <ul className="space-y-1">
            {inQueue(items, queue).map(entry => <li key={entry.id}>
              <button type="button" aria-pressed={entry.id === item?.id} onClick={() => setSelected(entry.id)}
                className={`w-full break-words rounded-md border px-3 py-2 text-left text-sm ${entry.id === item?.id
                  ? 'border-brand-700 bg-brand-50 font-semibold text-brand-700' : 'border-gray-200 text-gray-700 hover:underline'}`}>
                {entry.title} <span className="block text-xs font-normal">{dateLabel(entry)}</span>
              </button>
            </li>)}
          </ul> : <p className="text-sm text-gray-600">{homeQueue[queue].empty}</p>}
        </div>
      ))}
    </section>
    <section className="ta-panel space-y-4" aria-label="Selected item preview">
      {item ? <><ItemDetails item={item} inspect={inspect} /><QueueLink queue={item.queue} /></>
        : <p className="text-sm text-gray-600">Nothing to review.</p>}
    </section>
  </div>
}

function GuidedReview({ items, inspect }: WorkProps) {
  const [queue, setQueue] = useState<HomeQueue>('needs_invoice')
  const [index, setIndex] = useState(0)
  const current = inQueue(items, queue)
  const position = Math.min(index, current.length - 1)
  const item = current[position]
  return <div className="mx-auto max-w-2xl space-y-3">
    <QueuePicker items={items} selected={queue} onChange={next => { setQueue(next); setIndex(0) }} />
    <section className="ta-panel space-y-4">
      {item && <div role="status" className="text-sm text-gray-600">Item {position + 1} of {current.length}</div>}
      {item ? <ItemDetails item={item} inspect={inspect} /> : <p className="text-sm text-gray-600">{homeQueue[queue].empty}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button className="ta-control" type="button" disabled={position < 1} onClick={() => setIndex(position - 1)}>Previous item</button>
          <button className="ta-control" type="button" disabled={!item || position >= current.length - 1}
            onClick={() => setIndex(position + 1)}>Next item</button>
        </div>
        <QueueLink queue={queue} />
      </div>
    </section>
  </div>
}

function DateAgenda({ items, inspect }: WorkProps) {
  const byDay = new Map<string | null, HomeItem[]>()
  for (const item of items) byDay.set(item.date, [...(byDay.get(item.date) ?? []), item])
  const days = [...byDay].sort(([left], [right]) => (left ?? '9999').localeCompare(right ?? '9999'))
  return <section className="ta-panel space-y-3" aria-label="Work by date">
    {days.length ? <ol className="space-y-2">
      {days.map(([day, entries]) => <li key={day ?? 'unscheduled'} className="grid gap-1 border-s-2 border-brand-500 ps-3 sm:grid-cols-[8rem_1fr]">
        <span className="pt-3 text-sm font-semibold">{formatDate(day, { month: 'short', day: 'numeric', year: 'numeric' }, 'Unscheduled')}</span>
        <ItemList items={entries} inspect={inspect} showQueue />
      </li>)}
    </ol> : <p className="text-sm text-gray-600">No work scheduled.</p>}
  </section>
}

function PriorityGrid({ items, inspect }: WorkProps) {
  const payments = inQueue(items, 'awaiting_payment')
  const quadrants = [
    { label: 'Invoices to send', queue: 'needs_invoice', items: inQueue(items, 'needs_invoice') },
    { label: 'Payments older than 30 days', queue: 'awaiting_payment', items: payments.filter(item => (item.age ?? 0) > 30) },
    { label: 'Other payment follow-ups', queue: 'awaiting_payment', items: payments.filter(item => (item.age ?? 0) <= 30) },
    { label: 'Pipeline bookings', queue: 'in_pipeline', items: inQueue(items, 'in_pipeline') },
  ] as const
  return <div className="grid items-start gap-4 md:grid-cols-2">
    {quadrants.map(group => <section className="ta-panel space-y-2" key={group.label}>
      <h3 className="font-semibold">{group.label} <span className="text-sm font-normal text-gray-600">({group.items.length})</span></h3>
      <ItemList items={group.items} inspect={inspect} />
      <QueueLink queue={group.queue} />
    </section>)}
  </div>
}

function CompactRegister({ items, inspect }: WorkProps) {
  if (!items.length) return <p className="ta-panel text-sm text-gray-600">Nothing to review.</p>
  return <TableFrame label="Home work register">
    <table className="ta-table" role="table">
      <thead role="rowgroup"><tr role="row">
        {['Work', 'Meeting', 'Client or payer', 'Timing', 'Commission'].map(label =>
          <th key={label} scope="col" role="columnheader" className={label === 'Commission' ? 'text-right' : ''}>{label}</th>)}
      </tr></thead>
      <tbody role="rowgroup">
        {items.map(item => <tr role="row" key={item.id}>
          <td role="cell" data-label="Work"><QueueBadge queue={item.queue} /></td>
          <th role="rowheader" scope="row" data-label="Meeting"><ItemLink item={item} inspect={inspect} /></th>
          <td role="cell" data-label="Client or payer">{item.context || '—'}</td>
          <td role="cell" data-label="Timing">{dateLabel(item)}</td>
          <td role="cell" data-label="Commission" className="text-right tabular-nums">{amountLabel(item)}</td>
        </tr>)}
      </tbody>
    </table>
  </TableFrame>
}

function LayoutPreview({ concept, items, inspect }: WorkProps & { concept: Concept }) {
  switch (concept) {
    case 'board-desk': return <BoardDesk items={items} inspect={inspect} />
    case 'actions':
      return <div className="space-y-4">
        <section className="ta-panel space-y-2"><h3 className="font-semibold">Needs Attention</h3>
          <ItemList items={items.filter(item => item.queue !== 'in_pipeline')} inspect={inspect} showQueue empty="All clear." />
        </section>
        <QueuePanel queue="in_pipeline" items={inQueue(items, 'in_pipeline')} inspect={inspect} />
      </div>
    case 'split':
      return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <QueuePanel queue="needs_invoice" items={inQueue(items, 'needs_invoice')} inspect={inspect} />
          <QueuePanel queue="awaiting_payment" items={inQueue(items, 'awaiting_payment')} inspect={inspect} />
        </div>
        <section className="ta-panel space-y-3">
          <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">In Pipeline</h3><QueueLink queue="in_pipeline" /></div>
          {inQueue(items, 'in_pipeline').length
            ? inQueue(items, 'in_pipeline').map(item => <WorkCard key={item.id} item={item} inspect={inspect} />)
            : <p className="text-sm text-gray-600">{homeQueue.in_pipeline.empty}</p>}
        </section>
      </div>
    case 'tabs': return <TabbedQueues items={items} inspect={inspect} />
    case 'board':
      return <div className="grid items-start gap-3 lg:grid-cols-3">
        {HOME_QUEUES.map(queue => <section key={queue} className="ta-panel ta-lifecycle-card space-y-3"
          style={{ '--ta-lifecycle-accent': homeQueueStage(queue).color } as CSSProperties}>
          <div className="flex flex-wrap justify-between gap-2"><QueueBadge queue={queue} /><QueueLink queue={queue} /></div>
          {inQueue(items, queue).length ? inQueue(items, queue).map(item => <WorkCard key={item.id} item={item} inspect={inspect} />)
            : <p className="text-sm text-gray-600">{homeQueue[queue].empty}</p>}
        </section>)}
      </div>
    case 'agenda': return <DateAgenda items={items} inspect={inspect} />
    case 'inbox': return <Inbox items={items} inspect={inspect} />
    case 'review': return <GuidedReview items={items} inspect={inspect} />
    case 'priority': return <PriorityGrid items={items} inspect={inspect} />
    case 'register': return <CompactRegister items={items} inspect={inspect} />
    case 'tiles':
      return <div className="grid gap-4 md:grid-cols-3">
        {HOME_QUEUES.map(queue => <section key={queue} className="ta-panel ta-lifecycle-card flex flex-col gap-3"
          style={{ '--ta-lifecycle-accent': homeQueueStage(queue).color } as CSSProperties}>
          <h3 className="font-semibold">{queueLabel(queue)}</h3>
          <p className="text-3xl font-bold tabular-nums">{inQueue(items, queue).length}</p>
          <QueueLink queue={queue} />
          <ItemList items={inQueue(items, queue).slice(0, 2)} inspect={inspect} empty={homeQueue[queue].empty} />
        </section>)}
      </div>
  }
}

function LivePreview({ concept, inspect }: { concept: Concept; inspect: InspectItem }) {
  const resource = useCommissionEvents()
  const today = new Date().setHours(0, 0, 0, 0)
  const items = useMemo(() => homeWork(resource.data ?? [], new Date(today)), [resource.data, today])
  if (resource.error) return <ViewState kind="unavailable" title="Live booking data is unavailable"
    action={<button type="button" onClick={resource.refetch}>Try again</button>} />
  if (!resource.data) return <ViewState kind="loading" title="Loading live bookings" />
  return <LayoutPreview key={concept} concept={concept} items={items} inspect={inspect} />
}

function ExampleDialog({ item, onClose }: { item: HomeItem; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal() }, [])
  return <dialog ref={dialog} className="ta-lab-dialog bg-white" onClose={onClose} aria-label="Example booking details">
    <div className="space-y-4 p-5">
      <ItemDetails item={item} inspect={() => {}} showAction={false} />
      <button className="ta-control" type="button" onClick={() => dialog.current?.close()}>Close example</button>
    </div>
  </dialog>
}

export default function HomeDesignLab() {
  const [params, setParams] = useSearchParams()
  const concept = concepts.find(item => item.key === params.get('concept')) ?? concepts[0]
  const [source, setSource] = useState('example')
  const [sample, setSample] = useState<HomeItem | null>(null)
  const [examples] = useState(() => demoHomeWork(new Date()))
  return <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-6 sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">Home Design Lab</h1>
        <p className="mt-1 text-sm text-gray-600">Compare layouts for pipeline bookings and invoice follow-up.</p>
      </div>
      <label className="ta-field"><span>Preview data</span>
        <select className="ta-control" value={source} onChange={event => setSource(event.target.value)}>
          <option value="example">Example data</option><option value="live">Live bookings</option>
        </select>
      </label>
    </header>
    <nav aria-label="Home design concepts" className="flex flex-wrap gap-2">
      {concepts.map(item => <button type="button" key={item.key} className="ta-chip" aria-pressed={item.key === concept.key}
        onClick={() => setParams({ concept: item.key }, { replace: true })}>{item.name}</button>)}
    </nav>
    <section aria-labelledby="home-concept-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="home-concept-title" className="text-xl font-semibold">{concept.name}</h2>
          <p className="text-sm text-gray-600">{concept.description}</p>
        </div>
        {concept.key !== 'tiles' && concept.key !== 'board-desk' && <div className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Live work queues" role="group">
          {HOME_QUEUES.map(queue => <QueueLink key={queue} queue={queue} />)}
        </div>}
      </div>
      {source === 'live' ? <LivePreview concept={concept.key} inspect={setSample} />
        : <LayoutPreview key={concept.key} concept={concept.key} items={examples} inspect={setSample} />}
    </section>
    {sample && <ExampleDialog item={sample} onClose={() => setSample(null)} />}
  </div>
}
