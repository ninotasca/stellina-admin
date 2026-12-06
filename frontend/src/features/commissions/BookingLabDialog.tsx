import { useEffect, useId, useRef, type ReactNode } from 'react'

export function BookingLabDialog({ title, headingIcon, side, tealHeader, hideClose, children, onClose, busy = false }: {
  title: string;
  headingIcon?: ReactNode;
  side?: boolean;
  tealHeader?: boolean;
  hideClose?: boolean;
  busy?: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const titleId = useId()
  const prominent = !side && Boolean(headingIcon)
  const flushHeader = prominent || tealHeader
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open) return
    // With Cancel in the footer, focus the title before any form control.
    if (hideClose) headingRef.current?.setAttribute('autofocus', '')
    dialog.showModal()
  }, [hideClose])
  function close() {
    if (busy) return
    ref.current?.close()
    onClose()
  }
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close() }}
    className={side ? 'ta-crm-drawer' : prominent ? 'ta-lab-dialog ta-lab-dialog-prominent' : 'ta-lab-dialog'} onClick={event => {
      if (event.target === event.currentTarget) close()
    }}>
    <div className={flushHeader ? 'min-w-0' : 'min-w-0 space-y-4 p-5'}>
      <header className={tealHeader ? 'ta-card-header flex items-center justify-between gap-3 px-4 py-3 sm:px-5'
        : prominent ? 'ta-lab-dialog-heading' : 'flex items-center justify-between gap-3'}>
        <div className="flex min-w-0 items-center gap-3">
          {headingIcon}
          <h2 ref={headingRef} tabIndex={hideClose ? -1 : undefined}
            className={prominent ? 'text-xl font-semibold text-gray-900 sm:text-2xl' : 'text-lg font-semibold'}
            id={titleId}>{title}</h2>
        </div>
        {!hideClose && (prominent ? <button className="ta-icon-button" type="button" aria-label="Close" disabled={busy} onClick={close}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor"
            strokeWidth="1.75" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button> : <button className="ta-control" type="button" disabled={busy} onClick={close}>Close</button>)}
      </header>
      {flushHeader ? <div className={prominent ? 'p-5 sm:p-7' : 'p-5'}>{children}</div> : children}
    </div>
  </dialog>
}
