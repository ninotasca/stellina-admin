import { useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookingLabDialog } from './BookingLabDialog'
import type { NimbleSelection } from '../nimble'
import { BookingContactFields, BookingIntakeFields, bookingIntakeFormClass } from './BookingIntakeFields'
import { BookingStatusSelect } from './BookingStatusSelect'
import { LineTypeBadge } from './LineTypeBadge'
import { StatusInterstitial, classifyTransition, type InterstitialVariant } from './StatusInterstitial'
import type { BookingStatus, ConsiderationType } from './types'

const concepts = [
  { key: 'workbench', name: 'Workbench', description: 'See the next actions, venue shortlist and notes together. The most urgent work sits at the top.' },
  { key: 'tabs', name: 'Focused tabs', description: 'Give each part of the booking its own workspace. Switch between actions, venues and notes.' },
  { key: 'timeline', name: 'Activity first', description: 'Keep the next actions beneath the booking card. Use the wider column for the conversation and venue updates.' },
  { key: 'checklist', name: 'Planning checklist', description: 'Open a planning section as you need it. Completion counts show how much is left.' },
] as const

type WorkArea = 'actions' | 'venues' | 'activity'
const workLabels: Record<WorkArea, string> = {
  actions: 'Next actions',
  venues: 'Hotels & RFPs',
  activity: 'Activity',
}
const workAreas = Object.keys(workLabels) as WorkArea[]
type Intake = {
  company: string
  contact: string
  meeting: string
  start: string
  end: string
  flexible: boolean
  destinations: string[]
  considering: ConsiderationType[]
  peakRooms: number | null
  totalRoomNights: number | null
}
const sampleIntake: Intake = {
  company: 'Northstar Labs', contact: 'Maya Chen', meeting: 'Leadership Retreat',
  start: '2027-04-12', end: '2027-04-15', flexible: true, destinations: ['Scottsdale, AZ'], considering: ['hotel', 'dmc'], peakRooms: null, totalRoomNights: null,
}
const dateDisplay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const formatDate = (date: string) => date ? dateDisplay.format(new Date(date)) : ''
const tasks = [
  { id: 'attendance', label: 'Confirm room count with Maya', detail: 'Needed before requesting final rates' },
  { id: 'proposal', label: 'Follow up on the second hotel proposal', detail: 'Waiting for Canyon Ridge to respond' },
  { id: 'dates', label: 'Capture the preferred date range', detail: 'Client can shift by up to one week' },
]
const sampleVenues = [
  { id: 'desert', name: 'Desert House Resort', reply: 'Proposal received' },
  { id: 'canyon', name: 'Canyon Ridge Hotel', reply: 'Awaiting response' },
]
const sampleNotes = [
  { id: 'call', who: 'Maya Chen', when: 'Jan 8, 2027', text: 'The team prefers Scottsdale. Please check rates for the original dates and the following week.' },
  { id: 'rfp', who: 'Booking activity', when: 'Jan 7, 2027', text: 'RFP sent to Desert House Resort and Canyon Ridge Hotel.' },
]

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="ta-panel space-y-3">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
}

const intakeIcons = {
  company: 'M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h.01M15 7h.01M9 11h.01M15 11h.01M10 21v-5h4v5',
  contact: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  dates: 'M8 3v4m8-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  destination: 'M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  considering: 'M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M8 3h8v4H8zM8 12h8m-8 4h8',
}

function IntakeRow({ icon, label, children }: { icon: keyof typeof intakeIcons; label: string; children: ReactNode }) {
  return <div className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-3">
    <dt className="flex h-6 items-center justify-center">
      <span className="sr-only">{label}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
        strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] text-gray-500">
        <path d={intakeIcons[icon]} />
      </svg>
    </dt>
    <dd className="min-w-0 break-words font-medium">{children}</dd>
  </div>
}

function IntakeCard({ intake, onEdit }: { intake: Intake; onEdit: () => void }) {
  const dates = [formatDate(intake.start), formatDate(intake.end)].filter(Boolean).join(' – ')
  return <section aria-label="Booking details" className="ta-panel space-y-4">
    <dl className="grid gap-4 text-base leading-6">
      <IntakeRow icon="company" label="Company"><span className="text-lg font-semibold">{intake.company}</span></IntakeRow>
      <IntakeRow icon="contact" label="Primary Contact">{intake.contact || '—'}</IntakeRow>
      <IntakeRow icon="dates" label="Meeting Dates">
        {dates || '—'}{intake.flexible && <span className="block text-sm font-normal text-gray-600">Flexible dates</span>}
      </IntakeRow>
      <IntakeRow icon="destination" label="Destination">{intake.destinations.join(' · ') || '—'}</IntakeRow>
      <IntakeRow icon="considering" label="Considering">
        <span className="flex min-h-6 flex-wrap items-center gap-1.5">{intake.considering.length
          ? intake.considering.map(type => <LineTypeBadge type={type} key={type} />)
          : '—'}</span>
      </IntakeRow>
    </dl>
    <footer className="flex justify-end border-t border-gray-200 pt-2">
      <button type="button" className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm text-gray-600 hover:text-brand-700 hover:underline"
        aria-label="Edit booking details" onClick={onEdit}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
          strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
          <path d="m14 6 4 4M4 20l4.2-.8L20 7.4 16.6 4 4.8 15.8 4 20Z" />
        </svg>
        Edit
      </button>
    </footer>
  </section>
}

function EditIntake({ intake, onSave, onCancel }: { intake: Intake; onSave: (intake: Intake) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(intake)
  const [company, setCompany] = useState<NimbleSelection>({ id: null, name: intake.company })
  const [contact, setContact] = useState<NimbleSelection>({ id: null, name: intake.contact })
  const reversedDates = Boolean(draft.start && draft.end && draft.start > draft.end)
  const canSave = !reversedDates && Boolean(company.name.trim() && draft.meeting.trim())
  const update = <K extends keyof Intake>(key: K, value: Intake[K]) => setDraft(previous => ({ ...previous, [key]: value }))

  const companyItems = [{ id: 'northstar', label: sampleIntake.company }]
  const contactItems = company.name === sampleIntake.company ? [{ id: 'maya', label: sampleIntake.contact }] : []
  const contactFields = <BookingContactFields company={company} contact={contact} companyRequired
    companyItems={companyItems} contactItems={contactItems} onContactChange={setContact}
    onCompanyChange={value => {
      if (value.name !== company.name) setContact({ id: null, name: '' })
      setCompany(value)
    }} />

  return <form className={`space-y-6 ${bookingIntakeFormClass}`} onSubmit={event => {
    event.preventDefault()
    if (canSave) {
      onSave({ ...draft, company: company.name.trim(), contact: contact.name.trim(),
        peakRooms: draft.considering.includes('hotel') ? draft.peakRooms : null,
        totalRoomNights: draft.considering.includes('hotel') ? draft.totalRoomNights : null,
        meeting: draft.meeting.trim(), destinations: draft.destinations.map(value => value.trim()).filter(Boolean) })
    }
  }}>
    <BookingIntakeFields contactFields={contactFields} arrivalDate={draft.start} departDate={draft.end}
      destinations={draft.destinations} considerations={new Set(draft.considering)}
      peakRooms={draft.peakRooms} totalRoomNights={draft.totalRoomNights} nameInput={draft.meeting}
      setArrivalDate={value => update('start', value)} setDepartDate={value => update('end', value)}
      setDestinations={value => update('destinations', value)}
      toggleConsideration={type => update('considering', draft.considering.includes(type)
        ? draft.considering.filter(item => item !== type)
        : [...draft.considering, type])}
      setPeakRooms={value => update('peakRooms', value)} setTotalRoomNights={value => update('totalRoomNights', value)}
      setMeetingName={value => update('meeting', value)} />
    <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-5">
      <button type="button" className="ta-control !min-h-11 !text-base" onClick={onCancel}>Cancel</button>
      <button type="submit" className="ta-primary !min-h-11 !bg-emerald-700 !text-base hover:!bg-emerald-800" disabled={!canSave}>
        Save demo details
      </button>
    </div>
  </form>
}

export default function PipelineBookingDesignLab() {
  const [params, setParams] = useSearchParams()
  const concept = concepts.find(item => item.key === params.get('concept')) ?? concepts[0]
  const [intake, setIntake] = useState(sampleIntake)
  const [status, setStatus] = useState<BookingStatus>('tentative')
  const [interstitial, setInterstitial] = useState<InterstitialVariant | null>(null)
  const [editing, setEditing] = useState(false)
  const [activeArea, setActiveArea] = useState<WorkArea>('actions')
  const [completed, setCompleted] = useState(['dates'])
  const [reviewed, setReviewed] = useState<string[]>([])
  const [notes, setNotes] = useState(sampleNotes)
  const [note, setNote] = useState('')

  function changeBookingStatus(next: BookingStatus) {
    setInterstitial(classifyTransition(status, next))
    setStatus(next)
  }

  function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!note.trim()) return
    setNotes(previous => [{ id: crypto.randomUUID(), who: 'You', when: 'Just now', text: note.trim() }, ...previous])
    setNote('')
  }

  const areas: Record<WorkArea, ReactNode> = {
    actions: <ul className="divide-y divide-gray-200">
      {tasks.map(task => <li key={task.id}>
        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-md px-1 py-2 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700" checked={completed.includes(task.id)}
            onChange={event => setCompleted(previous => event.target.checked ? [...previous, task.id] : previous.filter(id => id !== task.id))} />
          <span>
            <span className={`block font-medium ${completed.includes(task.id) ? 'text-gray-600 line-through' : ''}`}>{task.label}</span>
            <span className="block text-gray-600">{task.detail}</span>
          </span>
        </label>
      </li>)}
    </ul>,
    venues: <ul className="space-y-2">
      {sampleVenues.map(venue => <li key={venue.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-sm">
        <div className="min-w-0">
          <p className="break-words font-semibold">{venue.name}</p>
          <p className="text-gray-600">{venue.reply}</p>
        </div>
        <button type="button" className="ta-chip" aria-label={`Reviewed ${venue.name}`} aria-pressed={reviewed.includes(venue.id)}
          onClick={() => setReviewed(previous => previous.includes(venue.id) ? previous.filter(id => id !== venue.id) : [...previous, venue.id])}>
          {reviewed.includes(venue.id) ? '✓ Reviewed' : 'Mark reviewed'}
        </button>
      </li>)}
    </ul>,
    activity: <div className="space-y-4">
      <form className="space-y-2" onSubmit={addNote}>
        <label className="ta-field">Booking note
          <textarea rows={2} className="ta-control w-full resize-y" placeholder="Add a call summary or decision…" value={note}
            onChange={event => setNote(event.target.value)} />
        </label>
        <button className="ta-primary" type="submit" disabled={!note.trim()}>Add note</button>
      </form>
      <ol className="space-y-4 border-s border-gray-200 ps-4">
        {notes.map(item => <li key={item.id} className="relative text-sm">
          <span aria-hidden="true" className="absolute -left-[1.3rem] top-1.5 h-2 w-2 rounded-full bg-brand-500" />
          <div className="flex flex-wrap items-baseline gap-x-2"><p className="font-semibold">{item.who}</p><p className="text-xs text-gray-600">{item.when}</p></div>
          <p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{item.text}</p>
        </li>)}
      </ol>
    </div>,
  }

  const renderPanel = (area: WorkArea) => <Panel key={area} title={workLabels[area]}>{areas[area]}</Panel>

  const sectionProgress: Record<WorkArea, string> = {
    actions: `${completed.length}/${tasks.length} done`,
    venues: `${reviewed.length}/${sampleVenues.length} reviewed`,
    activity: `${notes.length} notes`,
  }

  return <div className="mx-auto max-w-[1240px] space-y-5 px-4 py-6 sm:px-6">
    <header className="space-y-1">
      <h1 className="text-2xl font-bold">Pipeline Booking Design Lab</h1>
      <p className="text-sm text-gray-600">Compare four ways to work on the same sample booking. Changes are kept while you switch layouts and stay in this demo.</p>
    </header>
    <nav aria-label="Pipeline layouts" className="flex flex-wrap gap-2">
      {concepts.map(item => <button key={item.key} type="button" className="ta-chip" aria-pressed={concept.key === item.key}
        onClick={() => setParams({ concept: item.key }, { replace: true })}>
        {item.name}
      </button>)}
    </nav>
    <p className="text-sm text-gray-600">{concept.description}</p>
    <section aria-label="Pipeline booking preview" className="space-y-4">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-gray-200 pb-4 sm:items-center">
        <h2 className="min-w-0 break-words text-3xl font-bold leading-tight sm:text-4xl">{intake.meeting}</h2>
        <BookingStatusSelect value={status} onChange={changeBookingStatus} variant="badge" />
      </header>
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 gap-4 md:sticky md:top-24">
          <IntakeCard intake={intake} onEdit={() => setEditing(true)} />
          {concept.key === 'timeline' && renderPanel('actions')}
        </div>
        <div role="group" aria-label="Booking work" className="grid min-w-0 gap-4">
          {concept.key === 'workbench' && workAreas.map(renderPanel)}
          {concept.key === 'timeline' && <>{renderPanel('activity')}{renderPanel('venues')}</>}
          {concept.key === 'tabs' && <section className="ta-panel space-y-4">
            <nav aria-label="Pipeline work areas" className="flex flex-wrap gap-1.5 border-b border-gray-200 pb-3">
              {workAreas.map(area => <button className="ta-menu-item min-h-9" key={area} type="button"
                aria-pressed={activeArea === area} data-current={activeArea === area} onClick={() => setActiveArea(area)}>
                {workLabels[area]}
              </button>)}
            </nav>
            {areas[activeArea]}
          </section>}
          {concept.key === 'checklist' && <section className="ta-panel space-y-3">
            <h3 className="font-semibold">Planning checklist</h3>
            <div className="divide-y divide-gray-200 rounded-lg border border-gray-200">
              {workAreas.map(area => <details key={area} open={area === 'actions' || undefined}>
                <summary className="cursor-pointer px-3 py-3 text-sm font-semibold">
                  {workLabels[area]} <span className="ml-1 text-xs font-normal text-gray-600">{sectionProgress[area]}</span>
                </summary>
                <div className="px-3 pb-3">{areas[area]}</div>
              </details>)}
            </div>
          </section>}
        </div>
      </div>
    </section>
    {editing && <BookingLabDialog title="Edit booking details" onClose={() => setEditing(false)}>
      <EditIntake intake={intake} onCancel={() => setEditing(false)} onSave={value => { setIntake(value); setEditing(false) }} />
    </BookingLabDialog>}
    {interstitial && <StatusInterstitial variant={interstitial} onDismiss={() => setInterstitial(null)} />}
  </div>
}
