import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CommentIcon } from './CommentIcon';

export function NotesButton({ count, onOpen, label }: { count: number; onOpen: () => void; label?: string }) {
  if (!count) return <span className="text-gray-400">—</span>;
  const name = label ?? `View ${count} ${count === 1 ? 'note' : 'notes'}`;

  return (
    <button type="button" aria-haspopup="dialog" aria-label={name} title={name} onClick={onOpen}
      className="relative inline-grid h-9 w-9 place-items-center rounded-lg border border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-200 dark:border-blue-800 dark:bg-blue-900 dark:text-blue-100 dark:hover:bg-blue-800">
      <CommentIcon count={count} compact />
    </button>
  );
}

export function NotesDialog({ label, title, details, onClose, children, busy = false }: {
  label: string;
  title: string;
  details?: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  function close() {
    if (busy) return;
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      className="m-auto w-[calc(100%_-_2rem)] max-w-2xl overflow-hidden rounded-xl bg-white p-0 shadow-2xl backdrop:bg-gray-950/45"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="flex max-h-[85vh] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">{label}</p>
            <h2 id={titleId} className="mt-1 break-words text-xl font-semibold text-gray-900">{title}</h2>
            {details && <p className="mt-1 text-sm text-gray-500">{details}</p>}
          </div>
          <button type="button" disabled={busy} onClick={close} aria-label="Close notes"
            className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">✕</button>
        </header>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        <footer className="flex justify-end border-t border-gray-200 bg-gray-50 px-6 py-3">
          <button type="button" disabled={busy} onClick={close}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Close</button>
        </footer>
      </div>
    </dialog>
  );
}
