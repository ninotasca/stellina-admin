import { useRemoteResource } from '../../platform/state'
import { commissionApi } from './api'
import NoteFeed from './NoteFeed'
import type { CommissionNote, CommissionPoints } from './types'

export type LineNotesScope = 'financials' | 'points'

export function useLineNotes(lineId: string, scope: LineNotesScope, initialNotes?: CommissionNote[]) {
  return useRemoteResource(`commissions:line-notes:protected:${lineId}:${scope}`,
    signal => commissionApi.listLineItemNotes(lineId, signal, scope === 'points' ? 'points' : undefined), initialNotes)
}

export function LineNotes({ lineId, scope, notes, savedPointNotes = [] }: {
  lineId: string
  scope: LineNotesScope
  notes: ReturnType<typeof useLineNotes>
  savedPointNotes?: CommissionPoints[]
}) {
  const pointsScope = scope === 'points' ? 'points' : undefined

  return <>
    {savedPointNotes.length > 0 && <div className="mb-2 space-y-2">
      {savedPointNotes.map(point => <div key={point.id} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-xs font-semibold text-gray-600">Saved point note</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-800">{point.notes}</p>
      </div>)}
    </div>}
    {notes.error && <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
      <p role="alert" className="text-red-700 dark:text-red-300">Could not load notes.</p>
      <button type="button" className="text-brand-700 underline" onClick={notes.refetch}>Try again</button>
    </div>}
    {notes.data ? <NoteFeed notes={notes.data} enabled compact composerAtEnd
      placeholder={pointsScope ? 'Add a note about points…' : 'Add a note about financials…'}
      onAdd={async body => { await commissionApi.addLineItemNote(lineId, body, pointsScope); notes.refetch() }}
      onEdit={async (noteId, body) => { await commissionApi.updateNote(noteId, body); notes.refetch() }}
      onDelete={async noteId => { await commissionApi.deleteNote(noteId); notes.refetch() }} />
      : !notes.error && <p role="status" className="text-sm text-gray-600">Loading notes…</p>}
  </>
}
