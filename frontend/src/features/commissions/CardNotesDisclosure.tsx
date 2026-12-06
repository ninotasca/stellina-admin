import { createContext, useContext, useEffect, useId, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { CommentIcon } from './CommentIcon'

interface CardNotes {
  label: string
  count: number
  content: ReactNode
}

const CardNotesContext = createContext<{
  activeThread: string | null
  setActiveThread: Dispatch<SetStateAction<string | null>>
  panelHost: HTMLElement | null
} | null>(null)

export function BookingNotesLayout({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  const [activeThread, setActiveThread] = useState<string | null>(null)
  const [panelHost, setPanelHost] = useState<HTMLElement | null>(null)
  return <CardNotesContext.Provider value={{ activeThread, setActiveThread, panelHost }}>
    <div className="grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="col-span-full min-w-0">{heading}</div>
      {children}
    </div>
    <aside ref={setPanelHost} aria-label="Comments" hidden={activeThread === null} className="ta-panel ta-comments-drawer !p-0" />
  </CardNotesContext.Provider>
}

export function CardNotesDisclosure({ notes, children }: {
  notes: CardNotes
  children: (button: ReactNode) => ReactNode
}) {
  const notesId = useId()
  const titleId = useId()
  const layout = useContext(CardNotesContext)
  const setActiveThread = layout?.setActiveThread
  const open = layout?.activeThread === notesId
  const hasNotes = notes.count > 0
  const trigger = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => () => {
    setActiveThread?.(current => current === notesId ? null : current)
  }, [notesId, setActiveThread])

  useEffect(() => {
    if (open) closeButton.current?.focus({ preventScroll: true })
  }, [open])

  function close() {
    setActiveThread?.(null)
    trigger.current?.focus({ preventScroll: true })
  }

  const button = <button type="button"
    ref={trigger}
    className="ta-comment-button relative inline-grid h-12 w-12 shrink-0 place-items-center rounded-lg border"
    data-empty={hasNotes ? undefined : true}
    aria-label={hasNotes ? `${notes.label} (${notes.count})` : notes.label}
    title={notes.label} aria-expanded={open} aria-controls={notesId} onClick={() => {
      if (open) close()
      else setActiveThread?.(notesId)
    }}>
    <CommentIcon count={notes.count} />
  </button>
  const panel = <section className="ta-card-notes" id={notesId} aria-labelledby={titleId} hidden={!open}
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.stopPropagation()
        close()
      }
    }}>
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-4 py-3">
      <h2 className="min-w-0 break-words pt-1 text-base font-semibold" id={titleId}>{notes.label}</h2>
      <button ref={closeButton} type="button" aria-label="Close comments" className="ta-icon-button !h-8 !w-8"
        onClick={close}>
        <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.75" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
    </header>
    <div data-comments-scroll role="region" aria-label="Comment thread" tabIndex={0}
      className="min-h-0 flex-auto overflow-y-auto overscroll-contain p-4"><div>{notes.content}</div></div>
  </section>

  return <>
    {children(button)}
    {layout?.panelHost && createPortal(panel, layout.panelHost)}
  </>
}
