import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { getApiErrorMessage } from '../../platform/http'
import type { NimbleSelection } from '../nimble'
import { commissionApi } from './api'
import { BookingContactFields, BookingIntakeFields, bookingIntakeFormClass } from './BookingIntakeFields'
import { BookingLabDialog } from './BookingLabDialog'
import { isPipelineLinePlaceholder } from './PipelineLineCards'
import { countPlannedLines } from './planned-lines'
import type { CommissionEvent, CommissionEventWithLineItems, ConsiderationType } from './types'
import { useBookingContacts } from './useBookingContacts'

export function PipelineBookingEditor({ event, onClose, onSave }: {
  event: CommissionEventWithLineItems
  onClose: () => void
  onSave: (value: CommissionEvent) => void
}) {
  const navigate = useNavigate()
  const [company, setCompany] = useState<NimbleSelection>({ id: event.client_company_id ?? null, name: event.client_company_name ?? '' })
  const [contact, setContact] = useState<NimbleSelection>({
    id: event.primary_contact_id ?? null, name: event.primary_contact_name ?? '', email: event.primary_contact_email,
  })
  const contacts = useBookingContacts(company)
  const [name, setName] = useState(event.meeting_name)
  const [arrival, setArrival] = useState(event.arrival_date ?? '')
  const [departure, setDeparture] = useState(event.depart_date ?? '')
  const [destinations, setDestinations] = useState(event.destinations?.length ? event.destinations : event.destination ? [event.destination] : [])
  const [plannedLines, setPlannedLines] = useState(event.considerations)
  const considerationCounts = countPlannedLines(plannedLines)
  const considerations = new Set(considerationCounts.keys())
  const [peakRooms, setPeakRooms] = useState(event.peak_rooms)
  const [totalRoomNights, setTotalRoomNights] = useState(event.total_room_nights)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const canSave = Boolean(name.trim() && company.name.trim() && !(arrival && departure && departure < arrival))

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (saving || !canSave) return
    setSaving(true)
    setError(null)
    const savedDestinations = destinations.map(value => value.trim()).filter(Boolean)
    try {
      const updated = await commissionApi.updateEvent(event.id, {
        meeting_name: name.trim(),
        client_company_id: company.id,
        client_company_name: company.name.trim(),
        primary_contact_id: contact.id,
        primary_contact_name: contact.name.trim() || null,
        primary_contact_email: contact.email ?? null,
        arrival_date: arrival || null,
        depart_date: departure || null,
        destinations: savedDestinations,
        destination: savedDestinations[0] ?? null,
        considerations: plannedLines,
        peak_rooms: considerations.has('hotel') ? peakRooms : null,
        total_room_nights: considerations.has('hotel') ? totalRoomNights : null,
      })
      onSave(updated)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save booking details. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  async function deleteBooking(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (confirmation !== 'DELETE ME' || deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await commissionApi.deleteEvent(event.id)
      navigate('/commissions/list', { replace: true })
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Could not delete the booking. Please try again.'))
    } finally {
      setDeleting(false)
    }
  }

  return <><BookingLabDialog title="Edit booking details" tealHeader hideClose onClose={onClose} busy={saving || confirmingDelete}>
    <form className={bookingIntakeFormClass} onSubmit={submit}>
      <fieldset disabled={saving} className="min-w-0 space-y-6">
        {contacts.companiesUnavailable && <p role="status" className="text-sm text-gray-600">Nimble companies are unavailable. You can enter the company manually.</p>}
        <BookingIntakeFields contactFields={
          <BookingContactFields {...contacts} company={company} contact={contact} companyRequired
            onCompanyChange={value => {
              if (value.name !== company.name || (company.id && value.id !== company.id)) setContact({ id: null, name: '' })
              setCompany(value)
            }}
            onContactChange={setContact} />
        } arrivalDate={arrival} departDate={departure} destinations={destinations} considerations={considerations}
          peakRooms={peakRooms} totalRoomNights={totalRoomNights} nameInput={name}
          setArrivalDate={setArrival} setDepartDate={setDeparture} setDestinations={setDestinations}
          considerationCounts={considerationCounts}
          toggleConsideration={type => setPlannedLines(previous =>
            previous.includes(type) ? previous.filter(value => value !== type) : [...previous, type])}
          onAddMultiple={type => {
            const savedCount = event.line_items.filter(line =>
              line.line_type === type && !isPipelineLinePlaceholder(line, event)).length
            setPlannedLines(previous => {
              const count = previous.filter(value => value === type).length
              return [...previous, ...Array<ConsiderationType>(Math.max(1, savedCount, count) + 1 - count).fill(type)]
            })
          }}
          setPeakRooms={setPeakRooms} setTotalRoomNights={setTotalRoomNights} setMeetingName={setName} />
        {error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-5">
          <button type="button" className="ta-control !border-red-300 !bg-white !text-red-700 hover:!bg-red-50
            dark:!border-red-800 dark:!bg-gray-900 dark:!text-red-300 dark:hover:!bg-red-950"
            onClick={() => { setConfirmation(''); setDeleteError(null); setConfirmingDelete(true) }}>Delete Booking</button>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className="ta-control" onClick={onClose}>Cancel</button>
            <button type="submit" className="ta-primary" disabled={!canSave || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </div>
      </fieldset>
    </form>
  </BookingLabDialog>
  {confirmingDelete && <BookingLabDialog title="Delete this booking?" onClose={() => setConfirmingDelete(false)} busy={deleting}>
    <form className="space-y-4" onSubmit={deleteBooking}>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        Are you sure you want to delete <strong>{event.meeting_name}</strong>? This permanently deletes the booking and its associated records.
      </p>
      <label className="ta-field">Type DELETE ME to confirm
        <input className="ta-control w-full" value={confirmation} autoComplete="off" spellCheck={false}
          autoFocus disabled={deleting} onChange={event => setConfirmation(event.target.value)} />
      </label>
      {deleteError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{deleteError}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="ta-control" disabled={deleting} onClick={() => setConfirmingDelete(false)}>Cancel</button>
        <button type="submit" className="ta-primary ta-danger text-white !bg-red-700 hover:!bg-red-800"
          disabled={confirmation !== 'DELETE ME' || deleting}>{deleting ? 'Deleting…' : 'Delete Booking Permanently'}</button>
      </div>
    </form>
  </BookingLabDialog>}</>
}
