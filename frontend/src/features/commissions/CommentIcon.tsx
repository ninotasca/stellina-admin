import type { ComponentPropsWithRef } from 'react'

export function CardCommentButton({ count, ...props }: ComponentPropsWithRef<'button'> & { count: number }) {
  return <button {...props} type="button" data-empty={count === 0 || undefined}
    className="ta-comment-button relative inline-grid h-12 w-12 shrink-0 place-items-center rounded-lg border">
    <CommentIcon count={count} />
  </button>
}

export function CommentIcon({ count, compact = false }: { count: number; compact?: boolean }) {
  return <>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" className={compact || count === 0 ? 'h-5 w-5' : 'h-7 w-7'}>
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H4l2-3.5a7.5 7.5 0 1 1 14-4ZM9 11.5h.01m3.5 0h.01m3.5 0h.01" />
    </svg>
    {count > 0 && <span aria-hidden="true"
      className="pointer-events-none absolute -right-1 -top-1 inline-grid h-[18px] min-w-[18px] place-items-center rounded-full ta-comment-count px-1 text-[10px] font-semibold tabular-nums">
      {count}
    </span>}
  </>
}
