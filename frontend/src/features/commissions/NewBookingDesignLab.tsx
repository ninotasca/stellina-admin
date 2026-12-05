import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { NimbleTypeahead, type NimbleSelection, type PickerItem } from '../nimble'
import { BookingLabDialog } from './BookingLabDialog'
import { BookingStatusSelect } from './BookingStatusSelect'
import { LineTypeBadge } from './LineTypeBadge'
import type { BookingStatus, ConsiderationType } from './types'

const concepts = [
  { key: 'single-column', name: 'Single column', description: 'One uninterrupted form, with the fields in reading order.' },
  { key: 'compact-grid', name: 'Compact grid', description: 'Related fields sit side by side to reduce scrolling.' },
  { key: 'live-summary', name: 'Live summary', description: 'Fill in the form on the left and see the draft update on the right.' },
  { key: 'accordion', name: 'Accordion', description: 'Open and collapse the client, dates and services sections as needed.' },
  { key: 'two-step', name: 'Two-step wizard', description: 'Capture the client and meeting first, then add the planning details.' },
  { key: 'task-list', name: 'Section navigator', description: 'Jump between sections from a list that shows which ones you’ve started.' },
  { key: 'side-drawer', name: 'Side drawer', description: 'Open the form beside the bookings you were looking at.' },
  { key: 'modal', name: 'Centered dialog', description: 'Open a focused form in front of the booking list.' },
  { key: 'inline', name: 'Inline composer', description: 'Expand the form directly above the booking list and keep the list in view.' },
  { key: 'question-flow', name: 'One field at a time', description: 'Enter one piece of information at a time, then review the whole draft.' },
] as const

type Concept = typeof concepts[number]['key']
type Draft = {
  status: BookingStatus
  company: NimbleSelection
  contact: NimbleSelection
  meeting: string
  start: string
  end: string
  flexible: boolean
  destinations: string[]
  destinationInput: string
  considering: ConsiderationType[]
}
const emptySelection: NimbleSelection = { id: null, name: '' }
const emptyDraft: Draft = {
  status: 'prospect', company: emptySelection, contact: emptySelection, meeting: '',
  start: '', end: '', flexible: false, destinations: [], destinationInput: '', considering: [],
}
const demoClients: Array<{ company: PickerItem; contacts: PickerItem[] }> = [
  { company: { id: 'northstar', label: 'Northstar Labs' }, contacts: [{ id: 'maya', label: 'Maya Chen' }, { id: 'eli', label: 'Eli Morgan' }] },
  { company: { id: 'aspen', label: 'Aspen & Co.' }, contacts: [{ id: 'camila', label: 'Camila Torres' }] },
  { company: { id: 'juniper', label: 'Juniper Systems' }, contacts: [{ id: 'sam', label: 'Sam Patel' }] },
]
const demonstrationCompanies = demoClients.map(client => client.company)
const considerations = ['hotel', 'dmc', 'air', 'other'] as const
const fieldLabels = {
  status: 'Booking Status', company: 'Company', contact: 'Primary Contact', meeting: 'Meeting Name',
  dates: 'Dates', destinations: 'Destinations', considering: 'Considering',
}
type Field = keyof typeof fieldLabels
const allFields = Object.keys(fieldLabels) as Field[]
const sections = [
  { name: 'Client & meeting', fields: ['status', 'company', 'contact', 'meeting'] },
  { name: 'Dates & destinations', fields: ['dates', 'destinations'] },
  { name: 'Considering', fields: ['considering'] },
] satisfies { name: string; fields: Field[] }[]
const wizardSections = [
  sections[0],
  { name: 'Planning details', fields: [...sections[1].fields, ...sections[2].fields] },
]
const questions: { name: string; fields: Field[] }[] = [
  ...allFields.map(field => ({ name: fieldLabels[field], fields: [field] })),
  { name: 'Review booking', fields: [] },
]

function draftDestinations(draft: Draft) {
  const pending = draft.destinationInput.trim()
  return pending && !draft.destinations.some(city => city.toLowerCase() === pending.toLowerCase())
    ? [...draft.destinations, pending] : draft.destinations
}

function BookingSummary({ draft }: { draft: Draft }) {
  const formatDate = (value: string) => value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
    : '—'

  return <div className="space-y-4 break-words">
    <div>
      <p className="text-sm text-gray-600">{draft.company.name || 'Company'}</p>
      <p className="text-lg font-semibold">{draft.meeting || 'Meeting Name'}</p>
    </div>
    <dl className="grid gap-3 text-sm">
      <div><dt className="font-medium">Booking Status</dt><dd className="mt-0.5 capitalize text-gray-600">{draft.status.replace('_', ' ')}</dd></div>
      <div><dt className="font-medium">Primary Contact</dt><dd className="mt-0.5 text-gray-600">{draft.contact.name || '—'}</dd></div>
      <div><dt className="font-medium">Dates</dt><dd className="mt-0.5 text-gray-600">
        {draft.start || draft.end ? `${formatDate(draft.start)} → ${formatDate(draft.end)}` : '—'}{draft.flexible && ' · Flexible'}
      </dd></div>
      <div><dt className="font-medium">Destinations</dt><dd className="mt-0.5 text-gray-600">{draftDestinations(draft).join(' · ') || '—'}</dd></div>
      <div><dt className="font-medium">Considering</dt><dd className="mt-1 flex flex-wrap gap-1.5">
        {draft.considering.length ? draft.considering.map(type => <LineTypeBadge type={type} key={type} />) : '—'}
      </dd></div>
    </dl>
  </div>
}

function SampleBookings() {
  return <section className="ta-panel" aria-label="Sample bookings">
    <h3 className="mb-2 font-semibold">Sample bookings</h3>
    <ul className="divide-y divide-gray-200 text-sm">
      {[
        ['Northstar Labs', 'Leadership Retreat', 'Prospect'],
        ['Aspen & Co.', 'Field Team Summit', 'Tentative'],
        ['Juniper Systems', 'Partner Forum', 'Definite'],
      ].map(([company, meeting, status]) => <li key={company} className="grid gap-0.5 py-2.5 sm:grid-cols-3 sm:gap-3">
        <span className="font-medium">{company}</span><span>{meeting}</span><span className="text-gray-600 sm:text-right">{status}</span>
      </li>)}
    </ul>
  </section>
}

function ConceptPreview({ mode, draft, onChange, onSave }: {
  mode: Concept
  draft: Draft
  onChange: (draft: Draft) => void
  onSave: (draft: Draft) => void
}) {
  const id = useId()
  const opens = mode === 'side-drawer' || mode === 'modal' || mode === 'inline'
  const steps = mode === 'two-step' ? wizardSections : mode === 'question-flow' ? questions : null
  const [opened, setOpened] = useState(false)
  const [active, setActive] = useState(0)
  const [expanded, setExpanded] = useState<number[]>([0])
  const [error, setError] = useState('')

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    onChange({ ...draft, [key]: value })
  }

  function addDestination() {
    onChange({ ...draft, destinations: draftDestinations(draft), destinationInput: '' })
  }

  function goTo(index: number) {
    setActive(index)
    setError('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (steps && active < steps.length - 1) {
      goTo(active + 1)
      return
    }

    const missing = !draft.company.name.trim() ? 'company' : !draft.meeting.trim() ? 'meeting' : null
    const reversed = draft.start && draft.end && draft.end < draft.start
    if (missing || reversed) {
      const invalid = missing ?? 'dates'
      const index = (steps ?? sections).findIndex(section => section.fields.includes(invalid))
      setActive(index)
      setExpanded(previous => previous.includes(index) ? previous : [...previous, index])
      setError(missing ? `Enter a ${fieldLabels[missing].toLowerCase()} to create the demo booking.` : 'The end date must be on or after the start date.')
      requestAnimationFrame(() => document.getElementById(`${id}-${invalid}`)?.focus())
      return
    }

    onSave({ ...draft, destinations: draftDestinations(draft), destinationInput: '' })
  }

  const fields: Record<Field, ReactNode> = {
    status: <div className="ta-field">
      <span>{fieldLabels.status}</span>
      <BookingStatusSelect previewStatusColors value={draft.status} onChange={status => update('status', status)} />
    </div>,
    company: <div className="ta-field">
      <label htmlFor={`${id}-company`}>{fieldLabels.company} <span aria-hidden="true">*</span></label>
      <NimbleTypeahead inputId={`${id}-company`} items={demonstrationCompanies} value={draft.company}
        onChange={company => onChange({ ...draft, company, contact: emptySelection })} placeholder="Search or enter a company" />
    </div>,
    contact: <div className="ta-field">
      <label htmlFor={`${id}-contact`}>{fieldLabels.contact}</label>
      <NimbleTypeahead inputId={`${id}-contact`} items={demoClients.find(item => item.company.id === draft.company.id)?.contacts ?? []}
        emptyHint="Type a contact name." value={draft.contact} onChange={contact => update('contact', contact)}
        placeholder={draft.company.name ? 'Search or enter a contact' : 'Pick a company first'} disabled={!draft.company.name.trim()} />
    </div>,
    meeting: <label className="ta-field">
      <span>{fieldLabels.meeting} <span aria-hidden="true">*</span></span>
      <input id={`${id}-meeting`} aria-required="true" className="ta-control w-full" value={draft.meeting}
        onChange={event => update('meeting', event.target.value)} placeholder="e.g. Leadership Retreat" />
    </label>,
    dates: <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium">{fieldLabels.dates}</legend>
      <div className="grid gap-2 min-[420px]:grid-cols-2">
        <label className="ta-field"><span className="text-xs">Start</span><input id={`${id}-dates`} type="date" className="ta-control w-full"
          value={draft.start} onChange={event => update('start', event.target.value)} /></label>
        <label className="ta-field"><span className="text-xs">End</span><input type="date" className="ta-control w-full"
          value={draft.end} onChange={event => update('end', event.target.value)} /></label>
      </div>
      <label className="mt-2 inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={draft.flexible} onChange={event => update('flexible', event.target.checked)} /> Flexible dates
      </label>
    </fieldset>,
    destinations: <div className="space-y-2">
      <label htmlFor={`${id}-destination`} className="block text-sm font-medium">{fieldLabels.destinations}</label>
      <div className="flex gap-2">
        <input id={`${id}-destination`} className="ta-control w-full" placeholder="e.g. Cancún, Mexico" value={draft.destinationInput}
          onChange={event => update('destinationInput', event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); addDestination() }
          }} />
        <button type="button" className="ta-control shrink-0" onClick={addDestination} disabled={!draft.destinationInput.trim()}>Add</button>
      </div>
      {draft.destinations.length > 0 && <ul className="flex flex-wrap gap-1.5">
        {draft.destinations.map(city => <li key={city} className="min-w-0 max-w-full">
          <button type="button" className="ta-chip !h-auto min-h-9 max-w-full !whitespace-normal py-1 text-left [overflow-wrap:anywhere]" aria-label={`Remove ${city}`} onClick={() => update('destinations', draft.destinations.filter(item => item !== city))}>
            {city}<span aria-hidden="true"> ×</span>
          </button>
        </li>)}
      </ul>}
    </div>,
    considering: <fieldset>
      <legend className="mb-2 text-sm font-medium">{fieldLabels.considering}</legend>
      <div className="flex flex-wrap gap-2">
        {considerations.map(type => {
          const selected = draft.considering.includes(type)
          return <button key={type} type="button" className="ta-chip" aria-pressed={selected}
            onClick={() => update('considering', selected ? draft.considering.filter(item => item !== type) : [...draft.considering, type])}>
            <LineTypeBadge type={type} />
          </button>
        })}
      </div>
    </fieldset>,
  }

  const renderFields = (keys: Field[], className = 'grid gap-4') => <div className={className}>
    {keys.map(key => <div className="min-w-0" key={key}>{fields[key]}</div>)}
  </div>

  function renderLayout() {
    if (steps) {
      const step = steps[active]
      return <div className="space-y-4">
        <div>
          <p className="text-sm text-gray-600">{active + 1} of {steps.length}</p>
          <progress aria-label="Booking form progress" className="h-1.5 w-full accent-brand-700" value={active + 1} max={steps.length} />
          {(mode === 'two-step' || !step.fields.length) && <h3 className="mt-2 font-semibold">{step.name}</h3>}
        </div>
        {step.fields.length ? renderFields(step.fields) : <BookingSummary draft={draft} />}
      </div>
    }

    switch (mode) {
      case 'compact-grid':
        return renderFields(allFields, 'grid gap-4 md:grid-cols-2 xl:grid-cols-3')
      case 'live-summary':
        return <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          {renderFields(allFields)}
          <aside className="ta-panel space-y-3 md:sticky md:top-4"><h3 className="font-semibold">At a glance</h3><BookingSummary draft={draft} /></aside>
        </div>
      case 'accordion':
        return <div className="divide-y divide-gray-200 rounded-xl border border-gray-200">
          {sections.map((section, index) => <div key={section.name}>
            <button type="button" aria-expanded={expanded.includes(index)} aria-controls={`${id}-accordion-${index}`}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold"
              onClick={() => setExpanded(previous => previous.includes(index) ? previous.filter(item => item !== index) : [...previous, index])}>
              {section.name}<span aria-hidden="true">{expanded.includes(index) ? '−' : '+'}</span>
            </button>
            <div hidden={!expanded.includes(index)} className="px-4 pb-4" id={`${id}-accordion-${index}`}>{renderFields(section.fields)}</div>
          </div>)}
        </div>
      case 'task-list': {
        const started = [Boolean(draft.company.name || draft.meeting || draft.status !== 'prospect'), Boolean(draft.start || draft.end || draft.flexible || draftDestinations(draft).length), draft.considering.length > 0]
        return <div className="grid items-start gap-5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
          <nav aria-label="Form sections" className="grid gap-1 rounded-xl border border-gray-200 p-1">
            {sections.map((section, index) => <button key={section.name} className="ta-menu-item w-full justify-between text-left" type="button"
              aria-current={active === index ? 'step' : undefined} data-current={active === index} onClick={() => goTo(index)}>
              {section.name}{started[index] && <span className="text-xs" aria-label="Started">✓</span>}
            </button>)}
          </nav>
          {renderFields(sections[active].fields)}
        </div>
      }
      case 'inline':
        return renderFields(allFields, 'grid gap-3 lg:grid-cols-3')
      default:
        return renderFields(allFields)
    }
  }

  const isNext = steps && active < steps.length - 1
  const form = <form onSubmit={submit} noValidate className="space-y-5">
    {renderLayout()}
    {error && <p role="alert" className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 pt-4">
      {steps && active > 0 && <button className="ta-control" type="button" onClick={() => goTo(active - 1)}>Back</button>}
      {mode === 'inline' && <button className="ta-control" type="button" onClick={() => setOpened(false)}>Collapse</button>}
      <button className="ta-primary" type="submit">{isNext ? 'Continue' : 'Create demo booking'}</button>
    </div>
  </form>

  if (opens) {
    return <div className="space-y-3">
      <div className="flex justify-end">
        <button className="ta-primary" type="button" aria-expanded={opened} onClick={() => setOpened(true)} disabled={opened}>New booking</button>
      </div>
      {opened && mode === 'inline' && <section className="ta-panel space-y-3" aria-label="New booking"><h3 className="font-semibold">New booking</h3>{form}</section>}
      {opened && mode !== 'inline' && <BookingLabDialog title="New booking" side={mode === 'side-drawer'} onClose={() => setOpened(false)}>{form}</BookingLabDialog>}
      <SampleBookings />
    </div>
  }

  const wide = mode === 'compact-grid' || mode === 'live-summary' || mode === 'task-list'
  return <section className={`ta-panel ${wide ? '' : 'mx-auto max-w-xl'}`} aria-label="New booking form">{form}</section>
}

export default function NewBookingDesignLab() {
  const [params, setParams] = useSearchParams()
  const selected = concepts.find(concept => concept.key === params.get('concept')) ?? concepts[0]
  const [draft, setDraft] = useState(emptyDraft)
  const [saved, setSaved] = useState<Draft | null>(null)
  const [previewVersion, setPreviewVersion] = useState(0)

  function chooseConcept(key: Concept) {
    setParams({ concept: key }, { replace: true })
    setSaved(null)
  }

  function reset() {
    setDraft(emptyDraft)
    setSaved(null)
    setPreviewVersion(previous => previous + 1)
  }

  return <div className="mx-auto max-w-[1320px] space-y-5 px-4 py-6 sm:px-6">
    <header className="space-y-1">
      <Link className="text-sm font-medium text-brand-700 hover:underline" to="/experimental/booking-designs">Booking Design Lab</Link>
      <h1 className="text-2xl font-bold">New booking concepts</h1>
      <p className="text-sm text-gray-600">Try the same draft in ten layouts. This uses sample CRM data and saves nothing to Stellina.</p>
    </header>
    <div className="grid items-start gap-5 lg:grid-cols-[12rem_minmax(0,1fr)]">
      <nav aria-label="New booking layouts" className="ta-panel grid grid-cols-2 gap-1 !p-2 sm:grid-cols-3 lg:grid-cols-1">
        {concepts.map(concept => <button type="button" key={concept.key} className="ta-menu-item w-full text-left"
          aria-pressed={selected.key === concept.key} data-current={selected.key === concept.key} onClick={() => chooseConcept(concept.key)}>
          {concept.name}
        </button>)}
      </nav>
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-lg font-semibold">{selected.name}</h2><p className="text-sm text-gray-600">{selected.description}</p></div>
          <button type="button" className="ta-control" onClick={reset}>Reset draft</button>
        </div>
        {saved ? <section className="ta-panel mx-auto max-w-xl space-y-4">
          <p role="status" className="font-semibold text-brand-700">Demo booking created</p>
          <BookingSummary draft={saved} />
          <button type="button" className="ta-primary" onClick={reset}>Start another demo</button>
        </section> : <ConceptPreview key={`${selected.key}-${previewVersion}`} mode={selected.key} draft={draft} onChange={setDraft}
          onSave={booking => { setDraft(booking); setSaved(booking) }} />}
      </div>
    </div>
  </div>
}
