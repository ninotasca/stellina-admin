import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { getApiErrorMessage } from '../../platform/http'
import { ViewState } from '../../platform/ui'
import { dateOrder, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin'
import { formatWholeDollars } from '../../platform/ui/currency'
import { parseLocalDate } from '../../platform/ui/date'
import { nimbleEntityUrl, type NimbleContact, type NimbleDeal, type NimblePageMeta } from './api'
import { NimbleExternalLinkIcon } from './NimbleLink'
import { formatCrmPhone } from './phone'
import { useNimbleContacts, useNimbleDeals } from './resources'

const tabs = [['person', 'People'], ['company', 'Companies'], ['deals', 'Deals']] as const
type Tab = typeof tabs[number][0]
const perPage = 30

function field(contact: NimbleContact, ...keys: string[]) {
  for (const key of keys) {
    const value = contact.fields?.[key]?.find(entry => entry?.value?.trim())?.value
    if (value) return value
  }
  return ''
}

function employment(contact: NimbleContact) {
  const entries = contact.fields?.['contact employment'] ?? []
  const sorted = [...entries].sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)))
  for (const entry of sorted) {
    try {
      const value: unknown = JSON.parse(entry.value)
      if (value && typeof value === 'object' && ('company_name' in value || 'title' in value)) {
        return {
          company: 'company_name' in value && typeof value.company_name === 'string' ? value.company_name : '',
          title: 'title' in value && typeof value.title === 'string' ? value.title : '',
        }
      }
    } catch { /* some older contacts only have the flat fields */ }
  }
  return { company: '', title: '' }
}

const personName = (contact: NimbleContact) => [
  field(contact, 'first name'), field(contact, 'last name'),
].filter(Boolean).join(' ') || field(contact, 'name', 'email') || 'Unnamed person'
const companyName = (contact: NimbleContact) => field(contact, 'company name', 'name') || 'Unnamed company'

function NimbleContactLink({ id, name, showIcon }: { id: string; name: string; showIcon?: boolean }) {
  return <a className="text-[15px] font-semibold text-brand-700 hover:underline" href={nimbleEntityUrl('contact', id)}
    target="_blank" rel="noreferrer" aria-label={`${name} (opens in Nimble in a new tab)`}>
    {name}{showIcon && <NimbleExternalLinkIcon className="ml-1 inline-block align-[-0.125em]" />}
  </a>
}

const countryNames = new Intl.DisplayNames('en', { type: 'region' })
function ContactPhone({ value }: { value: string }) {
  const { text, country } = formatCrmPhone(value)
  if (!country) return text || '—'

  const flag = String.fromCodePoint(...[...country].map(letter => 0x1f1e6 + letter.charCodeAt(0) - 65))
  const countryName = countryNames.of(country) ?? country
  return <span className="inline-flex items-baseline gap-1.5">
    <span role="img" aria-label={countryName} title={countryName}>{flag}</span>
    <span>{text}</span>
  </span>
}

type Column<Row> = { label: string; value?: (row: Row) => string | number; render?: (row: Row) => ReactNode; right?: boolean }

const peopleColumns: Column<NimbleContact>[] = [
  { label: 'Name', value: personName, render: row => <NimbleContactLink id={row.id} name={personName(row)} showIcon /> },
  { label: 'Title', value: row => field(row, 'title') || employment(row).title },
  { label: 'Company', value: row => field(row, 'company name', 'company') || employment(row).company },
  { label: 'Email', value: row => field(row, 'email') },
  { label: 'Phone', value: row => field(row, 'phone'), render: row => <ContactPhone value={field(row, 'phone')} /> },
]

const companyColumns: Column<NimbleContact>[] = [
  { label: 'Company', value: companyName, render: row => <NimbleContactLink id={row.id} name={companyName(row)} /> },
  { label: 'Industry', value: row => field(row, 'industry') },
  { label: 'Website', value: row => field(row, 'url', 'website', 'domain') },
  { label: 'Phone', value: row => field(row, 'phone') },
]

function formatDate(value?: string | null) {
  return Number.isFinite(dateOrder(value)) && value
    ? parseLocalDate(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
}
const amount = (value?: string | null) => value && Number.isFinite(Number(value)) ? formatWholeDollars(Number(value)) : value || '—'
const dealCommission = (deal: NimbleDeal) => deal.anticipated_commission || deal.amount
const dealColumns: Column<NimbleDeal>[] = [
  { label: 'Meeting', value: deal => deal.meeting_name || deal.name, render: deal => <>
    <span className="text-[15px] font-semibold text-gray-900">{deal.meeting_name || deal.name}</span>
    <span className="block text-[13px] font-medium text-gray-500">{[deal.pipeline_name, typeof deal.stage === 'string' ? deal.stage : deal.stage?.name].filter(Boolean).join(' · ')}</span>
  </> },
  { label: 'Status', value: deal => deal.status || '', render: deal => deal.status
    ? <span className="ta-lifecycle-label ta-crm-status" data-pill>{deal.status}</span> : '—' },
  { label: 'Client', value: deal => deal.name },
  { label: 'Hotel / resort / DMC', value: deal => deal.hotel_resort_dmc || '' },
  { label: 'Destination', value: deal => deal.destination || '' },
  { label: 'Trip dates', value: deal => dateOrder(deal.start_date), render: deal => deal.start_date || deal.end_date
    ? `${formatDate(deal.start_date)} – ${formatDate(deal.end_date)}` : '—' },
  { label: 'Revenue', right: true, value: deal => Number(deal.total_revenue || 0), render: deal => amount(deal.total_revenue) },
  { label: 'Commission %', right: true, value: deal => parseFloat(deal.commission_pct || '0'), render: deal => deal.commission_pct || '—' },
  { label: 'Commission', right: true, value: deal => Number(dealCommission(deal) || 0), render: deal => amount(dealCommission(deal)) },
  { label: 'Actions', render: deal => <a className="text-brand-700 hover:underline" href={nimbleEntityUrl('deal', deal.deal_id)}
    target="_blank" rel="noreferrer">Open in Nimble</a> },
]

function ResultTable<Row>({ label, rows, columns, rowId }: {
  label: string; rows: Row[]; columns: Column<Row>[]; rowId: (row: Row) => string
}) {
  const [sort, setSort] = useState<{ column: number; dir: SortDirection } | null>(null)
  const orderedRows = [...rows]
  const value = sort ? columns[sort.column]?.value : undefined
  if (value && sort) {
    const direction = sort.dir === 'asc' ? 1 : -1
    orderedRows.sort((left, right) => {
      const a = value(left), b = value(right)
      if (typeof a === 'number' && typeof b === 'number') {
        if (a === b) return 0
        if (!Number.isFinite(a)) return 1
        if (!Number.isFinite(b)) return -1
        return (a - b) * direction
      }
      return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }) * direction
    })
  }
  return <TableFrame label={label} wide={columns.length > 8}>
    <table className="ta-table" role="table">
      <thead role="rowgroup"><tr role="row">{columns.map((column, index) => column.value
        ? <SortHeader key={column.label} active={sort?.column === index} dir={sort?.dir ?? 'asc'} right={column.right}
          onClick={() => setSort(previous => ({ column: index, dir: previous?.column === index && previous.dir === 'asc' ? 'desc' : 'asc' }))}>{column.label}</SortHeader>
        : <th key={column.label} scope="col" role="columnheader">{column.label}</th>)}</tr></thead>
      <tbody role="rowgroup">{orderedRows.map(row => <tr key={rowId(row)} role="row">
        {columns.map((column, index) => {
          const content = column.render?.(row) ?? (column.value?.(row) || '—')
          return index === 0 ? <th scope="row" role="rowheader" key={column.label} data-label={column.label}>{content}</th>
            : <td role="cell" key={column.label} data-label={column.label} className={column.right ? 'tabular-nums text-right' : ''}>{content}</td>
        })}
      </tr>)}</tbody>
    </table>
  </TableFrame>
}

function Pagination({ meta, page, count, onChange }: {
  meta?: NimblePageMeta; page: number; count: number; onChange: (page: number) => void
}) {
  const total = meta?.total == null ? null : Number(meta.total)
  const pages = Number(meta?.pages) || (total === null ? 0 : Math.max(1, Math.ceil(total / (Number(meta?.per_page) || perPage))))
  const hasNext = pages > 0 ? page < pages : meta?.has_more ?? count === perPage
  return <nav aria-label="Nimble results pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-sm sm:px-5">
    <span role="status">Page {page}{pages > 0 ? ` of ${pages}` : ''}{Number.isFinite(total) ? ` · ${total?.toLocaleString()} results` : ''}</span>
    <div className="flex gap-2">
      <button type="button" className="ta-control" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</button>
      <button type="button" className="ta-control" disabled={!hasNext} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  </nav>
}

function ContactDrawer({ contact, onClose }: { contact: NimbleContact; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = dialog.current
    if (modal && !modal.open) modal.showModal()
  }, [])
  const name = contact.record_type === 'company' ? companyName(contact) : personName(contact)
  const fields = Object.entries(contact.fields ?? {}).filter(([key, entries]) => key !== 'contact employment' && entries?.some(entry => entry.value))
  return <dialog className="ta-crm-drawer" ref={dialog} onClose={onClose} aria-labelledby="nimble-contact-name" onClick={event => {
    if (event.target === event.currentTarget) event.currentTarget.close()
  }}>
    <div className="space-y-4 p-5">
      <header className="flex items-start justify-between gap-3">
        <h2 id="nimble-contact-name" className="break-words text-xl font-semibold">{name}</h2>
        <button type="button" className="ta-control" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <dl className="divide-y divide-gray-100">{fields.map(([key, entries]) => <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 py-2 text-sm">
        <dt className="font-medium capitalize text-gray-600">{key}</dt>
        <dd className="break-words">{contact.record_type === 'person' && key === 'phone'
          ? entries.filter(entry => entry.value?.trim()).map((entry, index) => (
            <div key={index}><ContactPhone value={entry.value} /></div>
          ))
          : entries.map(entry => entry.value).filter(Boolean).join(' · ')}</dd>
      </div>)}</dl>
      <a className="ta-primary" href={nimbleEntityUrl('contact', contact.id)} target="_blank" rel="noreferrer">Open in Nimble</a>
    </div>
  </dialog>
}

function ContactResults({ type }: { type: 'person' | 'company' }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<NimbleContact | null>(null)
  const resource = useNimbleContacts(type, page, perPage, query)
  const label = type === 'person' ? 'People' : 'Companies'
  const columns = [...(type === 'person' ? peopleColumns : companyColumns), { label: 'Actions',
    render: (contact: NimbleContact) => <button type="button" className="text-brand-700 hover:underline" onClick={() => setSelected(contact)}>Details</button> }]
  function submit(event: FormEvent) { event.preventDefault(); setPage(1); setQuery(search.trim()) }
  return <>
    <form className="flex flex-wrap items-end gap-2 px-2 pb-3 sm:px-4" onSubmit={submit}>
      <label className="ta-field min-w-[min(100%,14rem)] flex-1"><span>Search {label.toLowerCase()}</span>
        <input className="ta-control" type="search" value={search} onChange={event => setSearch(event.target.value)}
          placeholder={type === 'person' ? 'Name, email, or company' : 'Company, website, or industry'} />
      </label>
      <button className="ta-primary" type="submit">Search</button>
      {query && <button className="ta-control" type="button" onClick={() => { setSearch(''); setQuery(''); setPage(1) }}>Clear</button>}
    </form>
    {resource.error ? <ResultError error={resource.error} retry={resource.refetch} /> : resource.data
      ? <>
        {resource.data.resources.length ? <ResultTable label={label} rows={resource.data.resources} columns={columns} rowId={row => row.id} />
          : <ViewState kind="empty" title={type === 'person' ? 'No people found' : 'No companies found'} message="Try a different search or page." />}
        <Pagination meta={resource.data.meta} page={page} count={resource.data.resources.length} onChange={setPage} />
      </> : <ViewState kind="loading" title={`Loading ${label.toLowerCase()}`} />}
    {selected && <ContactDrawer contact={selected} onClose={() => setSelected(null)} />}
  </>
}

function ResultError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ViewState kind="unavailable" title="Nimble results are unavailable"
    message={getApiErrorMessage(error, 'Could not load results from Nimble.')}
    action={<button type="button" onClick={retry}>Try again</button>} />
}

function DealResults() {
  const [page, setPage] = useState(1)
  const resource = useNimbleDeals(page, perPage)
  if (resource.error) return <ResultError error={resource.error} retry={resource.refetch} />
  if (!resource.data) return <ViewState kind="loading" title="Loading deals" />
  const { deals, meta } = resource.data
  return <>
    {deals.length ? <ResultTable label="Deals" rows={deals} columns={dealColumns} rowId={row => row.deal_id} />
      : <ViewState kind="empty" title="No deals found" message="There are no deals on this page." />}
    <Pagination meta={meta} page={page} count={deals.length} onChange={setPage} />
  </>
}

export default function NimblePage() {
  const [tab, setTab] = useState<Tab>('person')
  return <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
    <section className="ta-panel ta-flush-table !p-0" aria-labelledby="nimble-crm-title">
      <header className="ta-card-header flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <h1 id="nimble-crm-title" className="text-2xl font-bold">Nimble CRM</h1>
        <a href="https://app.nimble.com" target="_blank" rel="noreferrer"
          className="rounded-md border border-white/50 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/10">Open Nimble</a>
      </header>
      <div className="px-2 py-3 sm:px-4">
        <div role="group" aria-label="CRM view" className="ta-filter-bar flex-wrap">
          {tabs.map(([value, label]) => <button type="button" className="ta-chip" aria-pressed={tab === value} key={value} onClick={() => setTab(value)}>{label}</button>)}
        </div>
      </div>
      {tab === 'deals' ? <DealResults /> : <ContactResults key={tab} type={tab} />}
    </section>
  </div>
}
