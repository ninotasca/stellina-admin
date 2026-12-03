import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'

interface CardNotes {
  label: string
  count: number
  content: ReactNode
}

type ActiveThread = { id: string; trigger: HTMLButtonElement }

const CardNotesContext = createContext<{
  activeThread: ActiveThread | null
  setActiveThread: Dispatch<SetStateAction<ActiveThread | null>>
  panelHost: HTMLElement | null
} | null>(null)

export function BookingNotesLayout({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  const [activeThread, setActiveThread] = useState<ActiveThread | null>(null)
  const [panelHost, setPanelHost] = useState<HTMLElement | null>(null)
  const columnsRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const columns = columnsRef.current
    if (!activeThread || !panelHost || !columns) return
    const { trigger } = activeThread
    const panel = document.getElementById(activeThread.id)
    const header = panel?.querySelector('header')
    const scrollArea = panel?.querySelector('[data-comments-scroll]')
    const content = scrollArea?.firstElementChild
    if (!header || !scrollArea || !content) return
    let frame = 0

    function alignPanel() {
      if (!panelHost || !columns || !header || !scrollArea || getComputedStyle(panelHost).position !== 'relative') return
      const gapFromBottom = 16
      const minimumPanelHeight = 224
      const viewportHeight = window.innerHeight
      const topClearance = Math.min(96, Math.max(16, viewportHeight - minimumPanelHeight - gapFromBottom))
      const available = viewportHeight - topClearance - gapFromBottom
      const naturalHeight = header.getBoundingClientRect().height + scrollArea.scrollHeight + 2
      const preferredHeight = Math.min(available, Math.max(minimumPanelHeight, naturalHeight))
      const latestTop = viewportHeight - preferredHeight - gapFromBottom
      const viewportTop = Math.min(latestTop, Math.max(topClearance, trigger.getBoundingClientRect().top))
      panelHost.style.setProperty('--ta-comments-offset', `${viewportTop - columns.getBoundingClientRect().top}px`)
      panelHost.style.setProperty('--ta-comments-height', `${window.innerHeight - viewportTop - gapFromBottom}px`)
    }

    const scheduleAlignment = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(alignPanel)
    }
    const observer = new ResizeObserver(scheduleAlignment)
    observer.observe(columns)
    observer.observe(trigger)
    observer.observe(header)
    observer.observe(content)
    window.addEventListener('resize', alignPanel)
    window.addEventListener('scroll', scheduleAlignment, { capture: true, passive: true })
    alignPanel()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', alignPanel)
      window.removeEventListener('scroll', scheduleAlignment, true)
    }
  }, [activeThread, panelHost])

  return <CardNotesContext.Provider value={{ activeThread, setActiveThread, panelHost }}>
    <div className="ta-booking-notes-layout min-w-0">
      <div ref={columnsRef} className="ta-booking-columns grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="ta-booking-heading col-span-full min-w-0">{heading}</div>
        {children}
        <aside ref={setPanelHost} aria-label="Comments" hidden={activeThread === null} className="ta-panel ta-card-notes-sidebar !p-0" />
      </div>
    </div>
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
  const open = layout?.activeThread?.id === notesId
  const hasNotes = notes.count > 0
  const trigger = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => () => {
    setActiveThread?.(current => current?.id === notesId ? null : current)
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
    className={`relative inline-grid h-12 w-12 shrink-0 place-items-center rounded-lg border ${hasNotes
      ? 'border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-200 aria-expanded:bg-blue-200 dark:border-blue-800 dark:bg-blue-900 dark:text-blue-100 dark:hover:bg-blue-800 dark:aria-expanded:bg-blue-800'
      : 'border-blue-100 bg-blue-50 text-blue-700 hover:bg-blue-100 aria-expanded:bg-blue-100 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900 dark:aria-expanded:bg-blue-900'}`}
    aria-label={hasNotes ? `${notes.label} (${notes.count})` : notes.label}
    title={notes.label} aria-expanded={open} aria-controls={notesId} onClick={event => {
      if (open) close()
      else setActiveThread?.({ id: notesId, trigger: event.currentTarget })
    }}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H4l2-3.5a7.5 7.5 0 1 1 14-4ZM9 11.5h.01m3.5 0h.01m3.5 0h.01" />
    </svg>
    {hasNotes && <span aria-hidden="true"
      className="pointer-events-none absolute -right-1 -top-1 inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-blue-800 px-1 text-[10px] font-semibold tabular-nums text-white dark:bg-blue-300 dark:text-blue-950">
      {notes.count}
    </span>}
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
