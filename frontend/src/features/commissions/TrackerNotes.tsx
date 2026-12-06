import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CommentIcon } from './CommentIcon';

export function NotesButton({ count, onOpen, label, showEmpty = false }: { count: number; onOpen: () => void; label?: string; showEmpty?: boolean }) {
  if (!count && !showEmpty) return <span className="text-gray-400">—</span>;
  const name = label ?? `View ${count} ${count === 1 ? 'note' : 'notes'}`;

  return (
    <button type="button" aria-haspopup="dialog" aria-label={name} title={name} onClick={onOpen} data-empty={count === 0 || undefined}
      className="ta-comment-button relative inline-grid h-9 w-9 place-items-center rounded-lg border">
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
      className="ta-comments-drawer !m-0 overflow-hidden bg-white p-0 backdrop:bg-gray-950/45"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-600">{label}</p>
            <h2 id={titleId} className="mt-1 break-words text-xl font-semibold text-gray-900">{title}</h2>
            {details && <p className="mt-1 text-sm text-gray-500">{details}</p>}
          </div>
          <button type="button" disabled={busy} onClick={close} aria-label="Close notes"
            className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">✕</button>
        </header>
        <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
        <footer className="flex shrink-0 justify-end border-t border-gray-200 bg-gray-50 px-6 py-3">
          <button type="button" disabled={busy} onClick={close}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Close</button>
        </footer>
      </div>
    </dialog>
  );
}
