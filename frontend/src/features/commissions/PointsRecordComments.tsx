import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../platform/auth/auth-context'
import { getApiErrorMessage } from '../../platform/http'
import { useRemoteResource } from '../../platform/state'
import { commissionApi } from './api'
import { CardCommentButton } from './CommentIcon'
import NoteFeed from './NoteFeed'
import { pointsSubmission } from './points-comment-submission'
import { NotesButton, NotesDialog } from './TrackerNotes'

type HotelPointsTarget = { eventId: string; lineId: string }
type PointThread = { key: string; title: string; pointId?: string | null; hotel?: HotelPointsTarget; savedCount?: number }
type OnCommentsChanged = (pointId: string, target: PointThread) => void
type Props = Omit<PointThread, 'key'> & { details?: string; onCommentsChanged: OnCommentsChanged }

export function PointsRecordComments(props: Props) {
  const { user, isAuthenticated } = useAuth()
  if (!isAuthenticated || !user) return null
  const key = props.hotel?.lineId || props.pointId
  if (!key) return null
  const label = props.savedCount == null ? `Points comments for ${props.title}` : `Points comments for ${props.title} (${props.savedCount})`
  return <PointsCommentsControl key={`${user.id}:${key}`} records={[{ ...props, key }]} title={props.title}
    details={props.details} label={label} count={props.savedCount ?? 0} onCommentsChanged={props.onCommentsChanged} />
}

export function BookingPointsComments({ bookingId, title, records, onCommentsChanged }: {
  bookingId: string; title: string; records: PointThread[]; onCommentsChanged: OnCommentsChanged
}) {
  const { user, isAuthenticated } = useAuth()
  if (!isAuthenticated || !user) return null
  const count = records.reduce((total, record) => total + (record.savedCount ?? 0), 0)
  const label = count > 0 ? `Points comments (${count})` : 'Points comments'
  return <PointsCommentsControl key={`${user.id}:${bookingId}`} title={title} label={label} count={count}
    records={records} onCommentsChanged={onCommentsChanged} header />
}

function PointsCommentsControl({ records, title, details, label, count, header, onCommentsChanged }: {
  records: PointThread[]; title: string; details?: string; label: string; count: number; header?: boolean; onCommentsChanged: OnCommentsChanged
}) {
  const [open, setOpen] = useState(false)
  return <>
    {header
      ? <CardCommentButton count={count} aria-label={label} title="Points comments" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} />
      : <NotesButton count={count} label={label} onOpen={() => setOpen(true)} showEmpty />}
    {open && <PointsCommentsDrawer records={records} title={title} details={details}
      onClose={() => setOpen(false)} onCommentsChanged={onCommentsChanged} />}
  </>
}

function PointsCommentsDrawer({ records, title, details, onClose, onCommentsChanged }: {
  records: PointThread[]; title: string; details?: string; onClose: () => void; onCommentsChanged: OnCommentsChanged
}) {
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState(records[0]?.key)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const record = records.find(item => item.key === selected) ?? records[0]
  return <NotesDialog label="Points comments" title={records.length === 1 ? record.title : title} details={details} busy={busy} onClose={onClose}>
    {records.length > 1 && <label className="ta-field mb-4">
      Points record
      <select className="ta-control" disabled={busy} value={record.key} onChange={event => setSelected(event.target.value)}>
        {records.map(item => <option key={item.key} value={item.key}>{item.title}{item.savedCount ? ` (${item.savedCount})` : ''}</option>)}
      </select>
    </label>}
    {record ? <PointsThread key={record.key} target={record} draft={drafts[record.key] ?? ''}
      setDraft={value => setDrafts(previous => ({ ...previous, [record.key]: value }))}
      onCommentsChanged={onCommentsChanged} onBusy={setBusy} /> : <p>No points threads are available for this booking.</p>}
  </NotesDialog>
}

function PointsThread({ target, onCommentsChanged, onBusy, draft, setDraft }: {
  target: PointThread; onCommentsChanged: OnCommentsChanged; onBusy: (busy: boolean) => void; draft: string; setDraft: (value: string) => void
}) {
  const { user, isAuthenticated } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [before, setBefore] = useState<string | undefined>(undefined)
  const lifetime = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    return () => controller.abort()
  }, [])
  const notes = useRemoteResource(`commissions:points-comments:protected:${user?.id}:${target.key}:${target.pointId ?? 'pending'}:${before ?? 'latest'}`, async signal => {
    if (!isAuthenticated || !user) throw new Error('Sign in to read points comments.')
    const pointId = target.pointId ?? (target.hotel && (await commissionApi.listEventPoints(target.hotel.eventId, signal))
      .find(point => point.hotel_line_item_id === target.hotel?.lineId)?.id)
    return pointId ? commissionApi.listPointsComments(pointId, signal, before) : { comments: [], count: 0, next_cursor: null }
  })
  if (notes.error) return <div role="alert">
    <p>{getApiErrorMessage(notes.error, 'Could not load points comments.')}</p>
    <button type="button" onClick={notes.refetch} className="text-brand-700 underline">Try again</button>
  </div>
  if (!notes.data) return <p role="status">Loading comments…</p>
  return <>
    {before && <button type="button" disabled={submitting} onClick={() => setBefore(undefined)} className="mb-3 mr-3 text-brand-700 underline">Latest comments</button>}
    {notes.data.next_cursor && <button type="button" disabled={submitting} onClick={() => setBefore(notes.data!.next_cursor!)} className="mb-3 text-brand-700 underline">Load earlier comments</button>}
    <NoteFeed notes={notes.data.comments} enabled={isAuthenticated && !!user} compact composerAtEnd preserveWhitespace maxLength={10000}
      draftValue={draft} onDraftChange={setDraft} placeholder="Add a points comment…" onAdd={async body => {
        const signal = lifetime.current?.signal
        if (!isAuthenticated || !user || !signal) throw new Error('Sign in to add a comment.')
        setSubmitting(true)
        onBusy(true)
        try {
          const pointId = target.pointId ?? (target.hotel && (await commissionApi.ensureHotelPoints(
            target.hotel.eventId, target.hotel.lineId, signal)).id)
          if (!pointId) throw new Error('This points thread is unavailable.')
          signal.throwIfAborted()
          const submission = await pointsSubmission(sessionStorage, user.id, pointId, body, signal)
          await commissionApi.addPointsComment(pointId, body, submission.id, signal)
          signal.throwIfAborted()
          submission.complete()
          onCommentsChanged(pointId, target)
          if (before) setBefore(undefined)
          else notes.refetch()
        } finally { setSubmitting(false); onBusy(false) }
      }} />
  </>
}
