import { useRemoteResource } from '../../platform/state'
import { commissionApi } from './api'
import NoteFeed from './NoteFeed'
import type { CommissionNote } from './types'

type CommentParent = 'event' | 'line_item'

export function useCommentThread(parent: CommentParent, id: string, initialNotes?: CommissionNote[]) {
  return useRemoteResource(`commissions:comments:protected:${parent}:${id}`, signal =>
    parent === 'event' ? commissionApi.listEventNotes(id, signal) : commissionApi.listLineItemNotes(id, signal), initialNotes)
}

export function CommentThread({ parent, id, notes }: {
  parent: CommentParent
  id: string
  notes: ReturnType<typeof useCommentThread>
}) {
  return <>
    {notes.error && <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
      <p role="alert" className="text-red-700 dark:text-red-300">Could not load notes.</p>
      <button type="button" className="text-brand-700 underline" onClick={notes.refetch}>Try again</button>
    </div>}
    {notes.data ? <NoteFeed notes={notes.data} enabled compact composerAtEnd placeholder="Add a comment…"
      onAdd={async body => {
        if (parent === 'event') await commissionApi.addEventNote(id, body)
        else await commissionApi.addLineItemNote(id, body)
        notes.refetch()
      }}
      onEdit={async (noteId, body) => { await commissionApi.updateNote(noteId, body); notes.refetch() }}
      onDelete={async noteId => { await commissionApi.deleteNote(noteId); notes.refetch() }} />
      : !notes.error && <p role="status" className="text-sm text-gray-600">Loading notes…</p>}
  </>
}
