import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../platform/auth/auth-context'
import { getApiErrorMessage } from '../../platform/http'
import { useRemoteResource } from '../../platform/state'
import { commissionApi } from './api'
import NoteFeed from './NoteFeed'
import { pointsSubmission } from './points-comment-submission'
import { NotesButton, NotesDialog } from './TrackerNotes'

type Props = { pointId?: string | null; title: string; details?: string; savedCount?: number; onCommentsChanged: () => void }

export function PointsRecordComments(props: Props) {
  const { user, isAuthenticated } = useAuth()
  if (!isAuthenticated || !user) return null
  if (!props.pointId) return <span className="text-xs text-gray-500">Save points to add comments.</span>
  return <SavedPointsComments key={`${user?.id}:${props.pointId}`} {...props} pointId={props.pointId} />
}

function SavedPointsComments({ pointId, title, details, savedCount: count, onCommentsChanged }: Props & { pointId: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return <>
    {count == null ? <button type="button" className="text-sm text-brand-700 underline" onClick={() => setOpen(true)}>View points comments</button>
      : <NotesButton count={count} label={`Points comments for ${title} (${count})`} onOpen={() => setOpen(true)} showEmpty />}
    {open && <NotesDialog label="Points comments" title={title} details={details} busy={busy} onClose={() => setOpen(false)}>
      <PointsThread pointId={pointId} onCommentsChanged={onCommentsChanged} onBusy={setBusy} />
    </NotesDialog>}
  </>
}

function PointsThread({ pointId, onCommentsChanged, onBusy }: { pointId: string; onCommentsChanged: () => void; onBusy: (busy: boolean) => void }) {
  const { user, isAuthenticated } = useAuth()
  const [draft, setDraft] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [before, setBefore] = useState<string | undefined>(undefined)
  const lifetime = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    return () => controller.abort()
  }, [])
  const notes = useRemoteResource(`commissions:points-comments:protected:${user?.id}:${pointId}:${before ?? 'latest'}`, async signal => {
    if (!isAuthenticated || !user) throw new Error('Sign in to read points comments.')
    return commissionApi.listPointsComments(pointId, signal, before)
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
          const submission = await pointsSubmission(sessionStorage, user.id, pointId, body, signal)
          await commissionApi.addPointsComment(pointId, body, submission.id, signal)
          signal.throwIfAborted()
          submission.complete()
          onCommentsChanged()
          if (before) setBefore(undefined)
          else notes.refetch()
        } finally { setSubmitting(false); onBusy(false) }
      }} />
  </>
}
