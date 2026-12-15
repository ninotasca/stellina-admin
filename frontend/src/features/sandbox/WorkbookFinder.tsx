import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { createApiClient } from '../../platform/http'

type Field = { id: string; label: string; group: string; featured: boolean }
type Value = { text: string; sheet: string; cell: string; url?: string }
type Hotel = { id: string; name: string; city: string; status: string; proposalStatus?: string; values: Record<string, Value | undefined> }
type Workbook = { title: string; eventDates: string; fields: Field[]; hotels: Hotel[] }
type OpenCell = { hotelId: string; fieldId: string }

const workbookClient = createApiClient()

function matches(value: string, query: string) {
  return value.toLowerCase().includes(query.trim().toLowerCase())
}

function toggle(selection: string[], id: string) {
  return selection.includes(id) ? selection.filter(value => value !== id) : [...selection, id]
}

function CellValue({ value, field, hotel, onOpen }: { value?: Value; field: Field; hotel: Hotel; onOpen: () => void }) {
  if (!value) return <span aria-label="Blank in workbook" className="text-slate-400">—</span>
  if (value.url) return <a href={value.url} target="_blank" rel="noopener noreferrer"
    className="line-clamp-2 text-brand-700 underline decoration-brand-300 underline-offset-2">{value.text.trim() || 'Open workbook link'}</a>
  const compact = value.text.trim().replace(/\s+/g, ' ')
  if (compact.length <= 88 && !value.text.trim().includes('\n')) return <span className="break-words">{value.text.trim()}</span>

  return <button type="button" onClick={onOpen} aria-label={`Read full ${field.label.replace(/\s+/g, ' ')} for ${hotel.name}`}
    className="block w-full rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
    <span className="line-clamp-2 break-words">{compact}</span>
    <span className="mt-1 block text-xs font-semibold text-brand-700">Read full response ↗</span>
  </button>
}

function ResponseDialog({ field, hotels, hotelId, onChange, onClose }: {
  field: Field
  hotels: Hotel[]
  hotelId: string
  onChange: (id: string) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const responses = hotels.filter(hotel => hotel.values[field.id])
  const index = responses.findIndex(hotel => hotel.id === hotelId)
  const hotel = responses[index]
  const value = hotel?.values[field.id]

  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => { if (body.current) body.current.scrollTop = 0 }, [hotelId])

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="workbook-response-title"
    className="m-0 ml-auto h-full max-h-full w-full max-w-xl border-l border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/45">
    <div className="flex h-full flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-5 sm:p-6">
        <div>
          <p className="text-xs font-semibold text-brand-700">{field.group}</p>
          <h2 id="workbook-response-title" className="mt-1 text-xl font-semibold">{field.label.replace(/\s+/g, ' ')}</h2>
          <p className="mt-2 text-sm text-slate-600">{hotel?.name}</p>
        </div>
        <button type="button" className="ta-control shrink-0" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <div ref={body} className="flex-1 overflow-y-auto p-5 sm:p-6">
        {value && <>
          <p className="whitespace-pre-wrap break-words text-sm leading-7">{value.text}</p>
          {value.url && <a href={value.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-brand-700 underline">Open workbook link</a>}
          <p className="mt-5 text-xs text-slate-500">Excel source: {value.sheet}!{value.cell}</p>
        </>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5 sm:p-6">
        <button type="button" className="ta-control disabled:opacity-40" disabled={index <= 0}
          onClick={() => onChange(responses[index - 1].id)}>Previous hotel</button>
        <span className="text-xs text-slate-600">{index + 1} of {responses.length} responses</span>
        <button type="button" className="ta-control disabled:opacity-40" disabled={index >= responses.length - 1}
          onClick={() => onChange(responses[index + 1].id)}>Next hotel</button>
      </footer>
    </div>
  </dialog>
}

function ComparisonFinder({ workbook }: { workbook: Workbook }) {
  const { fields, hotels } = workbook
  const [hotelIds, setHotelIds] = useState(() => hotels.map(hotel => hotel.id))
  const [fieldIds, setFieldIds] = useState(() => fields.filter(field => field.featured).map(field => field.id))
  const [picker, setPicker] = useState<'hotels' | 'fields' | null>(null)
  const [hotelQuery, setHotelQuery] = useState('')
  const [fieldQuery, setFieldQuery] = useState('')
  const [section, setSection] = useState('')
  const [open, setOpen] = useState<OpenCell | null>(null)

  const chosenHotels = hotels.filter(hotel => hotelIds.includes(hotel.id))
  const chosenFields = fields.filter(field => fieldIds.includes(field.id))
  const groups = [...new Set(fields.map(field => field.group))]
  const visibleGroups = groups.filter(group => (!section || group === section) && chosenFields.some(field => field.group === group))
  const hotelOptions = hotels.filter(hotel => matches(`${hotel.name} ${hotel.city} ${hotel.status} ${hotel.proposalStatus ?? ''}`, hotelQuery))
  const fieldOptions = fields.filter(field => matches(`${field.label} ${field.group}`, fieldQuery))
  const openField = open && fields.find(field => field.id === open.fieldId)

  function chooseFields(ids: string[]) {
    setFieldIds(ids)
    setSection('')
  }

  return <>
    <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-7">
      <Link to="/experimental/sandbox" className="text-sm font-semibold text-brand-700 hover:underline">← Proposal sandbox</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{workbook.title}</h1>
      <p className="mt-2 text-sm text-slate-600">{workbook.eventDates.replace(/^Event Dates:\s*/i, '')}</p>
    </header>
    <div className="space-y-4 px-4 py-5 sm:px-7">
      <section aria-label="Comparison controls" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="ta-control" aria-expanded={picker === 'hotels'} onClick={() => setPicker(picker === 'hotels' ? null : 'hotels')}>
            Hotels ({chosenHotels.length}/{hotels.length})
          </button>
          <button type="button" className="ta-control" aria-expanded={picker === 'fields'} onClick={() => setPicker(picker === 'fields' ? null : 'fields')}>
            Fields ({chosenFields.length}/{fields.length})
          </button>
          <button type="button" className="ta-control" onClick={() => chooseFields(fields.filter(field => field.featured).map(field => field.id))}>Key fields</button>
          <button type="button" className="ta-primary" onClick={() => chooseFields(fields.map(field => field.id))}>Show all fields</button>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:ml-auto">
            Section
            <select className="ta-control max-w-[15rem] sm:max-w-[19rem]" value={section} onChange={event => setSection(event.target.value)}>
              <option value="">All selected sections</option>
              {groups.filter(group => chosenFields.some(field => field.group === group)).map(group => <option key={group}>{group}</option>)}
            </select>
          </label>
        </div>
        {picker === 'hotels' && <div className="mt-4 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input type="search" aria-label="Search hotels" className="ta-control max-w-full sm:w-72" placeholder="Search hotel, city, or status" value={hotelQuery} onChange={event => setHotelQuery(event.target.value)} />
            <button type="button" className="ta-control" onClick={() => setHotelIds(hotels.map(hotel => hotel.id))}>Select all hotels</button>
            <button type="button" className="ta-control" onClick={() => setHotelIds([])}>Clear hotels</button>
          </div>
          <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2 2xl:grid-cols-3">
            {hotelOptions.map(hotel => <label key={hotel.id} className="flex items-start gap-2 rounded-lg p-2 text-sm hover:bg-slate-50">
              <input type="checkbox" className="mt-1" checked={hotelIds.includes(hotel.id)} onChange={() => setHotelIds(ids => toggle(ids, hotel.id))} />
              <span>{hotel.name}<span className="block text-xs text-slate-600">{hotel.city} · {hotel.status}</span></span>
            </label>)}
            {!hotelOptions.length && <p className="text-sm text-slate-600">No matching hotels.</p>}
          </div>
        </div>}
        {picker === 'fields' && <div className="mt-4 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input type="search" aria-label="Search fields" className="ta-control max-w-full sm:w-72" placeholder="Search fields or sections" value={fieldQuery} onChange={event => setFieldQuery(event.target.value)} />
            <button type="button" className="ta-control" disabled={!fieldOptions.length}
              onClick={() => chooseFields([...new Set([...fieldIds, ...fieldOptions.map(field => field.id)])])}>Add matching fields</button>
            <button type="button" className="ta-control" onClick={() => chooseFields([])}>Clear fields</button>
          </div>
          <div className="mt-3 grid max-h-64 gap-x-4 gap-y-1 overflow-y-auto sm:grid-cols-2 2xl:grid-cols-3">
            {fieldOptions.map(field => <label key={field.id} className="flex items-start gap-2 rounded-lg p-2 text-sm hover:bg-slate-50">
              <input type="checkbox" className="mt-1" checked={fieldIds.includes(field.id)}
                onChange={() => chooseFields(toggle(fieldIds, field.id))} />
              <span>{field.label.replace(/\s+/g, ' ')}<span className="block text-xs text-slate-600">{field.group}</span></span>
            </label>)}
            {!fieldOptions.length && <p className="text-sm text-slate-600">No matching fields.</p>}
          </div>
        </div>}
      </section>

      {chosenHotels.length && visibleGroups.length ? <div tabIndex={0} role="region" aria-label="Hotel comparison table. Scroll horizontally for more hotels."
        className="max-h-[68vh] min-h-64 overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
        <table className="w-max min-w-full table-fixed border-separate border-spacing-0 text-left text-sm text-slate-800">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 w-40 min-w-40 border-b border-r border-slate-200 bg-slate-100 p-3 text-xs font-semibold uppercase tracking-wide sm:w-56 sm:min-w-56">Field</th>
              {chosenHotels.map(hotel => <th key={hotel.id} scope="col" className="sticky top-0 z-20 w-48 min-w-48 max-w-48 border-b border-r border-slate-200 bg-white p-3 align-top">
                <span className="block font-semibold leading-5 text-slate-950">{hotel.name}</span>
                <span className="mt-1 block text-xs font-normal text-slate-600">{hotel.city}</span>
                <span className="mt-2 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{hotel.status}</span>
                {hotel.proposalStatus && hotel.proposalStatus !== hotel.status && <span className="mt-1 block text-xs font-normal text-slate-600">{hotel.proposalStatus}</span>}
              </th>)}
            </tr>
          </thead>
          {visibleGroups.map(group => <tbody key={group}>
            <tr>
              <th scope="rowgroup" className="sticky left-0 z-10 border-b border-slate-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">{group}</th>
              <td colSpan={chosenHotels.length} className="border-b border-slate-200 bg-brand-50" />
            </tr>
            {chosenFields.filter(field => field.group === group).map(field => <tr key={field.id} className="odd:bg-slate-50/60">
              <th scope="row" className="sticky left-0 z-10 max-w-40 whitespace-pre-line break-words border-b border-r border-slate-200 bg-slate-50 p-3 align-top text-xs font-semibold leading-5 sm:max-w-56">{field.label}</th>
              {chosenHotels.map(hotel => <td key={hotel.id} className="max-w-48 border-b border-r border-slate-100 p-3 align-top leading-5">
                <CellValue value={hotel.values[field.id]} field={field} hotel={hotel} onOpen={() => setOpen({ fieldId: field.id, hotelId: hotel.id })} />
              </td>)}
            </tr>)}
          </tbody>)}
        </table>
      </div> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">Select at least one hotel and one field to compare.</p>}
    </div>
    {open && openField && <ResponseDialog field={openField} hotels={chosenHotels} hotelId={open.hotelId}
      onChange={hotelId => setOpen({ fieldId: open.fieldId, hotelId })} onClose={() => setOpen(null)} />}
  </>
}

export default function WorkbookFinder() {
  const [workbook, setWorkbook] = useState<Workbook>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const request = new AbortController()
    workbookClient.get<Workbook>(`${import.meta.env.BASE_URL}peakmade-data.local`, { signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setWorkbook(data) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [])

  return <div className="min-h-screen bg-slate-50">
    {workbook ? <ComparisonFinder workbook={workbook} /> : <div className="p-6">
      <Link to="/experimental/sandbox" className="text-sm font-semibold text-brand-700 hover:underline">← Proposal sandbox</Link>
      <p role="status" className="mt-4">{failed || !import.meta.env.DEV ? 'The local PeakMade workbook example is unavailable.' : 'Loading workbook example…'}</p>
    </div>}
  </div>
}
