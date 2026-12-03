import { useEffect, useId, useRef, type ReactNode } from 'react'

export function BookingLabDialog({ title, headingIcon, side, children, onClose, busy = false }: {
  title: string;
  headingIcon?: ReactNode;
  side?: boolean;
  busy?: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const prominent = !side && Boolean(headingIcon)
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])
  function close() {
    if (busy) return
    ref.current?.close()
    onClose()
  }
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close() }}
    className={side ? 'ta-crm-drawer' : prominent ? 'ta-lab-dialog ta-lab-dialog-prominent' : 'ta-lab-dialog'} onClick={event => {
      if (event.target === event.currentTarget) close()
    }}>
    <div className={prominent ? 'min-w-0' : 'min-w-0 space-y-4 p-5'}>
      <header className={prominent ? 'ta-lab-dialog-heading' : 'flex items-center justify-between gap-3'}>
        <div className="flex min-w-0 items-center gap-3">
          {headingIcon}
          <h2 className={prominent ? 'text-xl font-semibold text-gray-900 sm:text-2xl' : 'text-lg font-semibold'} id={titleId}>{title}</h2>
        </div>
        {prominent ? <button className="ta-icon-button" type="button" aria-label="Close" disabled={busy} onClick={close}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor"
            strokeWidth="1.75" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button> : <button className="ta-control" type="button" disabled={busy} onClick={close}>Close</button>}
      </header>
      {prominent ? <div className="p-5 sm:p-7">{children}</div> : children}
    </div>
  </dialog>
}
