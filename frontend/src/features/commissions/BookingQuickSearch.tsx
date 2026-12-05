import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDate } from '../../platform/ui/date'
import { BOOKING_LIFECYCLE_STAGES, bookingLifecycleStage } from './booking-lifecycle'
import { bookingLocation } from './booking-location'
import { matchesBookingSearch } from './booking-search'
import type { CommissionEventWithLineItems } from './types'

export function BookingQuickSearch({ bookings }: { bookings: CommissionEventWithLineItems[] }) {
  const id = useId()
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const activeOption = useRef<HTMLLIElement>(null)
  const query = value.trim().toLowerCase()
  const results = useMemo(() => query ? bookings.filter(booking => matchesBookingSearch(query, booking)) : [], [bookings, query])
  const expanded = open && Boolean(query)
  const listId = `${id}-results`
  const today = new Date()

  useEffect(() => {
    if (expanded) activeOption.current?.scrollIntoView({ block: 'nearest' })
  }, [active, expanded])

  function goToBooking(booking: CommissionEventWithLineItems) {
    setOpen(false)
    navigate(`/commissions/${booking.id}`)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && expanded) {
      event.preventDefault()
      setOpen(false)
      setActive(-1)
      return
    }
    if (!query || !results.length) return

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActive(index => event.key === 'ArrowDown'
        ? Math.min(index + 1, results.length - 1)
        : index < 0 ? results.length - 1 : Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && expanded) {
      event.preventDefault()
      goToBooking(results[active] ?? results[0])
    }
  }

  return <div className="ta-panel relative z-10 !p-0 [--ta-home-frame:#302e32]">
    <label htmlFor={id} className="ta-home-frame-header block px-4 py-2.5 font-semibold text-white sm:px-5">
      Search bookings
    </label>
    <div className="relative mx-4 my-4 sm:mx-5 sm:my-5">
      <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500"
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" />
      </svg>
      <input id={id} type="search" role="combobox" className="ta-control w-full !pl-9"
        placeholder="Meeting, company, hotel or person" autoComplete="off" aria-autocomplete="list" aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && results[active] ? `${listId}-${active}` : undefined}
        value={value} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => { setOpen(false); setActive(-1) }}
        onKeyDown={handleKeyDown} onChange={event => { setValue(event.target.value); setActive(-1); setOpen(true) }} />
      {expanded && <div className="absolute inset-x-0 top-full mt-1 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
        <ul id={listId} role="listbox" aria-label="Matching bookings" className="max-h-72 divide-y divide-gray-200 overflow-y-auto">
          {results.map((booking, index) => {
            const date = formatDate(booking.arrival_date, undefined, '')
            const details = [booking.client_company_name, booking.primary_contact_name, bookingLocation(booking)].filter(Boolean).join(' · ')
            const lifecycle = bookingLifecycleStage(booking, today)
            const stage = BOOKING_LIFECYCLE_STAGES.find(item => item.key === lifecycle)!
            return <li key={booking.id} id={`${listId}-${index}`} ref={active === index ? activeOption : undefined}
              role="option" aria-selected={active === index} className={`cursor-pointer px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800 ${active === index ? 'bg-gray-50' : ''}`}
              onMouseDown={event => event.preventDefault()} onClick={() => goToBooking(booking)}>
              <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="min-w-0 break-words text-sm font-semibold">{booking.meeting_name}</span>
                {date && <span className="shrink-0 text-xs text-gray-600">{date}</span>}
              </span>
              <span className="mt-0.5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
                <span className="min-w-0 break-words text-xs text-gray-600">{details}</span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold text-gray-700"
                  style={{ backgroundColor: `color-mix(in srgb, ${stage.color} 16%, transparent)` }}>
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full dark:ring-1 dark:ring-white/50" style={{ backgroundColor: stage.color }} />
                  {stage.label}
                </span>
              </span>
            </li>
          })}
        </ul>
        {results.length === 0 && <p role="status" className="px-3 py-2.5 text-sm text-gray-600">No bookings found.</p>}
      </div>}
    </div>
  </div>
}
