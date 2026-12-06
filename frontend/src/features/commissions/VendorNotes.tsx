import type { ReactNode } from 'react'
import { CardNotesDisclosure } from './CardNotesDisclosure'
import { CommentThread, useCommentThread } from './CommentThread'
import type { CommissionNote } from './types'

export function VendorNotes({ lineId, title, bookingNotes, children }: {
  lineId: string
  title: string
  bookingNotes?: CommissionNote[]
  children: (notesButton: ReactNode) => ReactNode
}) {
  const notes = useCommentThread('line_item', lineId, bookingNotes?.filter(note => note.parent_id === lineId))
  return <CardNotesDisclosure notes={{
    label: `Notes for ${title}`, count: notes.data?.length ?? 0,
    content: <CommentThread parent="line_item" id={lineId} notes={notes} />,
  }}>{children}</CardNotesDisclosure>
}
