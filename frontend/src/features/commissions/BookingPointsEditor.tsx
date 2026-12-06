import { useRef, useState } from 'react'
import { getApiErrorMessage } from '../../platform/http'
import { formatDateInputValue } from '../../platform/ui/date'
import { BookingLabDialog } from './BookingLabDialog'
import { HOTEL_POINTS_STATUS_LABEL, hasKnownPointsAmount, resolvedHotelPointsStatus, type BookingPointsTarget } from './hotel-points'
import { invoiceParty } from './invoice-party'
import { POINT_TYPE_OPTIONS, pointTypeDraft, pointTypeValue } from './point-types'
import { PointsReceivedDateField } from './PointsReceivedDateField'
import type { HotelPointsStatus } from './types'

export type BookingPointsValues = { status: HotelPointsStatus; program: string; amount: number | null; received: boolean; receivedDate: string | null }

export function BookingPointsEditor({ targets, receiving = false, onSave, onClose }: {
  targets: BookingPointsTarget[]
  receiving?: boolean
  onSave: (target: BookingPointsTarget, values: BookingPointsValues) => Promise<void>
  onClose: () => void
}) {
  const activeSave = useRef(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  return <BookingLabDialog title={receiving ? 'Mark Points Received' : 'Edit Points'} tealHeader hideClose busy={savingId !== null} onClose={onClose}>
    <div className="space-y-4">
      {targets.map(target => {
        const id = target.line ? target.line.id : target.point.id
        return <PointsForm key={id} target={target} receiving={receiving} busy={savingId !== null} saving={savingId === id}
          onCancel={receiving ? onClose : undefined}
          onSave={async values => {
            if (activeSave.current) return false
            activeSave.current = true
            setSavingId(id)
            try {
              await onSave(target, values)
              if (receiving) onClose()
              return true
            } finally {
              activeSave.current = false
              setSavingId(null)
            }
          }} />
      })}
      {!receiving && <div className="flex justify-end">
        <button type="button" className="ta-control" disabled={savingId !== null} onClick={onClose}>Done</button>
      </div>}
    </div>
  </BookingLabDialog>
}

function PointsForm({ target, receiving, busy, saving, onSave, onCancel }: {
  target: BookingPointsTarget
  receiving: boolean
  busy: boolean
  saving: boolean
  onSave: (values: BookingPointsValues) => Promise<boolean>
  onCancel?: () => void
}) {
  const { line, point } = target
  const [program, setProgram] = useState(() => pointTypeDraft(line?.hotel_flag || point?.point_type || ''))
  const [status, setStatus] = useState<HotelPointsStatus>(() => receiving ? 'contracted_known' : resolvedHotelPointsStatus(line?.hotel_points_status, point))
  const [amount, setAmount] = useState(point?.points?.toString() ?? '')
  const [received, setReceived] = useState(receiving || point?.received === true)
  const [receivedDate, setReceivedDate] = useState(() => receiving ? formatDateInputValue(new Date()) : point?.received_date ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const dateOnly = receiving && hasKnownPointsAmount(target)
  const needsAmount = !dateOnly && (receiving || (line != null && status === 'contracted_known'))
  const editAmount = !dateOnly && (!line || needsAmount)
  const showDate = received && (editAmount || dateOnly)
  const dateRequired = receiving || (showDate && (point?.received !== true || Boolean(point.received_date)))
  const name = line ? invoiceParty(line).name : `${point?.point_type || 'Booking'} points`

  return <form aria-label={`Points for ${name}`} className={receiving ? 'space-y-4' : 'space-y-4 rounded-xl border border-gray-200 p-3 sm:p-4'}
    onChange={() => setSaved(false)} onSubmit={async event => {
      event.preventDefault()
      if (busy) return
      const value = amount === '' ? null : Number(amount)
      const flag = pointTypeValue(program)
      if ((needsAmount && value == null) || (editAmount && value != null && (!Number.isSafeInteger(value) || value < 0))) {
        setError('Enter a valid whole number of points.')
        return
      }
      if (!dateOnly && (needsAmount || program.selection === 'Other') && !flag) {
        setError('Choose or enter a loyalty program.')
        return
      }
      if (dateRequired && !receivedDate) {
        setError('Enter the date the points were received.')
        return
      }
      setError(null)
      try {
        if (await onSave({ status, program: flag, amount: value, received, receivedDate: showDate ? receivedDate || null : null })) setSaved(true)
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not save points. Please try again.'))
      }
    }}>
      <h3 className="break-words font-semibold">{name}</h3>
      <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
        {line && !receiving && <label className="ta-field"><span>Hotel Points</span>
          <select className="ta-control w-full" value={status} onChange={event => setStatus(event.target.value as HotelPointsStatus)}>
            {Object.entries(HOTEL_POINTS_STATUS_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>}
        {!dateOnly && <label className="ta-field"><span>Loyalty Program</span>
          <select className="ta-control w-full" value={program.selection} onChange={event =>
            setProgram({ ...program, selection: event.target.value as typeof program.selection })}>
            <option value="">Select a program</option>
            {POINT_TYPE_OPTIONS.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>}
        {!dateOnly && program.selection === 'Other' && <label className="ta-field">Other Loyalty Program
          <input className="ta-control w-full" value={program.custom} onChange={event => setProgram({ ...program, custom: event.target.value })} />
        </label>}
        {editAmount && <label className="ta-field">Number of Points
          <input type="number" min={0} max={Number.MAX_SAFE_INTEGER} step="1" className="ta-control w-full tabular-nums"
            value={amount} onChange={event => setAmount(event.target.value)} />
        </label>}
        {editAmount && !receiving && <label className="ta-field"><span>Received</span>
          <select className="ta-control w-full" value={received ? 'yes' : 'no'} onChange={event => {
            const next = event.target.value === 'yes'
            setReceived(next)
            if (next) setReceivedDate(previous => previous || formatDateInputValue(new Date()))
          }}>
            <option value="no">No</option><option value="yes">Yes</option>
          </select>
        </label>}
        {showDate && <div className="sm:col-span-2">
          <PointsReceivedDateField value={receivedDate} onChange={setReceivedDate} required={dateRequired} />
        </div>}
      </fieldset>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        {saved && <span role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Saved</span>}
        {onCancel && <button type="button" className="ta-control" disabled={busy} onClick={onCancel}>Cancel</button>}
        <button type="submit" className="ta-primary" disabled={busy || saved}>{saving ? 'Saving…' : receiving ? 'Confirm' : 'Save'}</button>
      </div>
    </form>
}
