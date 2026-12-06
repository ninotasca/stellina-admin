import type { ReactNode } from 'react'
import { formatDate } from '../../platform/ui/date'
import { LineTypeBadge } from './LineTypeBadge'
import { LINE_TYPE_ORDER } from './line-types'
import type { ConsiderationType } from './types'

const intakeIcons = {
  company: 'M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h.01M15 7h.01M9 11h.01M15 11h.01M10 21v-5h4v5',
  contact: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  dates: 'M8 3v4m8-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  destination: 'M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  rooms: 'M3 18v-9m18 9v-7a2 2 0 0 0-2-2H9v6m-6 0h18M5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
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

export function BookingDetailsCard({ intake, onEdit }: {
  intake: {
    company: string
    contact: string
    start: string
    end: string
    flexible: boolean
    destinations: string[]
    considering: ConsiderationType[]
    peakRooms: number | null
    totalRoomNights: number | null
  }
  onEdit?: () => void
}) {
  const dates = [formatDate(intake.start, undefined, ''), formatDate(intake.end, undefined, '')].filter(Boolean).join(' – ')
  return <section aria-label="Booking details" data-accent="teal" className="ta-panel ta-card-accent space-y-4">
    <dl className="grid gap-4 text-base leading-6">
      <IntakeRow icon="company" label="Company"><span className="text-xl font-semibold leading-tight">{intake.company || '—'}</span></IntakeRow>
      <IntakeRow icon="contact" label="Primary Contact">{intake.contact || '—'}</IntakeRow>
      <IntakeRow icon="dates" label="Meeting Dates">
        {dates || '—'}{intake.flexible && <span className="block text-sm font-normal text-gray-600">Flexible dates</span>}
      </IntakeRow>
      <IntakeRow icon="destination" label="Destination">{intake.destinations.join(' · ') || '—'}</IntakeRow>
      <IntakeRow icon="considering" label="Considering">
        <span className="flex min-h-6 flex-wrap items-center gap-1.5">{intake.considering.length
          ? LINE_TYPE_ORDER.filter(type => intake.considering.includes(type))
            .map(type => <LineTypeBadge type={type} key={type} />)
          : '—'}</span>
      </IntakeRow>
      {(intake.peakRooms != null || intake.totalRoomNights != null) && <IntakeRow icon="rooms" label="Room counts">
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-gray-600">
          {intake.peakRooms != null && <span><strong className="text-base text-gray-900">{intake.peakRooms.toLocaleString()}</strong> peak rooms</span>}
          {intake.totalRoomNights != null && <span><strong className="text-base text-gray-900">{intake.totalRoomNights.toLocaleString()}</strong> total room nights</span>}
        </span>
      </IntakeRow>}
    </dl>
    {onEdit && <footer className="flex justify-end border-t border-gray-200 pt-2">
      <button type="button" className="ta-control inline-flex !min-h-11 items-center gap-2 font-semibold hover:bg-brand-50 dark:hover:bg-gray-800"
        aria-label="Edit booking details" onClick={onEdit}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
          strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
          <path d="m14 6 4 4M4 20l4.2-.8L20 7.4 16.6 4 4.8 15.8 4 20Z" />
        </svg>
        Edit
      </button>
    </footer>}
  </section>
}
