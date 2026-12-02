import { useEffect, useId, useRef, type ReactNode } from 'react'

export function BookingLabDialog({ title, side, children, onClose }: { title: string; side?: boolean; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onClose={onClose}
    className={side ? 'ta-crm-drawer' : 'ta-lab-dialog'} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    }}>
    <div className="min-w-0 space-y-4 p-5">
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold" id={titleId}>{title}</h2>
        <button className="ta-control" type="button" onClick={() => ref.current?.close()}>Close</button>
      </header>
      {children}
    </div>
  </dialog>
}
