import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MEETING_STATUS, type MeetingStatus } from './booking-workflow';
import type { BookingStatus } from './types';

const BOOKING_STATUS_OPTIONS: { value: BookingStatus; label: string; color: string; description: string }[] = [
  { value: 'prospect', label: 'Prospect', color: '#9ca3af', description: 'Early lead, not yet committed' },
  { value: 'tentative', label: 'Tentative', color: '#eab308', description: 'Likely but not contracted' },
  { value: 'definite', label: MEETING_STATUS.definite, color: '#16a34a', description: 'Contracted / booked' },
  { value: 'on_hold', label: 'On Hold', color: '#f97316', description: 'Paused — waiting on client' },
  { value: 'cancelled', label: 'Cancelled', color: '#ef4444', description: 'Was definite, now killed' },
  { value: 'lost', label: 'Lost', color: '#1f2937', description: "Didn't go through" },
];

const badgeTones: Record<BookingStatus, string> = {
  prospect: 'border-gray-300 bg-gray-100 text-gray-700 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200',
  tentative: 'border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200',
  definite: 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200',
  on_hold: 'border-orange-300 bg-orange-100 text-orange-900 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-200',
  cancelled: 'border-red-300 bg-red-100 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-200',
  lost: 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
};

const meetingBadgeTones: Record<MeetingStatus, { surface: string; ink: string }> = {
  prospect: { surface: 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900', ink: 'text-slate-600 dark:text-slate-300' },
  tentative: { surface: 'border-amber-200/70 bg-amber-50 dark:border-amber-900 dark:bg-amber-950', ink: 'text-amber-800 dark:text-amber-200' },
  definite: { surface: 'border-emerald-200/70 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950', ink: 'text-emerald-800 dark:text-emerald-200' },
  operating: { surface: 'border-violet-200/70 bg-violet-50 dark:border-violet-900 dark:bg-violet-950', ink: 'text-violet-800 dark:text-violet-200' },
  ended: { surface: 'border-[#a4bca9] bg-[#dce9df] dark:border-[#466650] dark:bg-[#213c2c]', ink: 'text-[#244b32] dark:text-[#c4e4cb]' },
  on_hold: { surface: 'border-orange-200/70 bg-orange-50 dark:border-orange-900 dark:bg-orange-950', ink: 'text-orange-800 dark:text-orange-200' },
  cancelled: { surface: 'border-rose-200/70 bg-rose-50 dark:border-rose-900 dark:bg-rose-950', ink: 'text-rose-800 dark:text-rose-200' },
  lost: { surface: 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900', ink: 'text-slate-600 dark:text-slate-300' },
};

function meetingBadgeTone(status: MeetingStatus) {
  const { surface, ink } = meetingBadgeTones[status];
  return `${surface} ${ink}`;
}

export function BookingStatusLabel({ value, displayLabel, meetingStatus }: {
  value: BookingStatus; displayLabel?: string; meetingStatus?: MeetingStatus;
}) {
  const status = BOOKING_STATUS_OPTIONS.find(option => option.value === value)!;
  const tone = meetingStatus ? meetingBadgeTone(meetingStatus) : badgeTones[value];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${tone}`}>
    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
    {meetingStatus ? MEETING_STATUS[meetingStatus] : displayLabel ?? status.label}
  </span>;
}

export function BookingStatusSelect({ value, onChange, variant = 'field', align = 'end', disabled = false, trailingAction, previewStatusColors = false, meetingStatus }: {
  value: BookingStatus;
  onChange: (value: BookingStatus) => void;
  variant?: 'field' | 'badge' | 'action';
  align?: 'start' | 'end';
  disabled?: boolean;
  trailingAction?: ReactNode;
  previewStatusColors?: boolean;
  meetingStatus?: MeetingStatus;
}) {
  const isBadge = variant === 'badge';
  const isAction = variant === 'action';
  const isMeetingBadge = isBadge && meetingStatus !== undefined;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLDivElement>(null);
  const current = BOOKING_STATUS_OPTIONS.find((o) => o.value === value) || BOOKING_STATUS_OPTIONS[0];
  const displayLabel = meetingStatus ? MEETING_STATUS[meetingStatus] : current.label;
  const hasDerivedStatus = displayLabel !== current.label;

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!containerRef.current?.contains(target) || actionRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className={trailingAction ? 'relative flex items-center gap-2' : 'relative'} ref={containerRef} onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }}>
      <button
        type="button"
        ref={triggerRef}
        aria-label={isAction ? undefined : `Change Booking Status. Saved decision: ${current.label}${hasDerivedStatus ? `. Meeting status: ${displayLabel}` : ''}`}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={isAction
          ? 'ta-gold-action inline-flex min-h-10 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold shadow-sm transition-colors disabled:opacity-60'
          : isMeetingBadge
          ? `inline-flex min-h-12 items-center gap-2 rounded-full border px-4 py-2 text-lg font-bold shadow-sm hover:brightness-95 dark:hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:focus-visible:outline-white disabled:opacity-60 sm:px-5 ${meetingBadgeTone(meetingStatus)}`
          : isBadge
          ? `inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${previewStatusColors ? badgeTones[value] : 'border-gray-300 bg-white text-gray-700'}`
          : 'w-full max-w-xs flex items-center justify-between gap-2 px-3 py-2 border border-gray-300 rounded-md bg-white hover:bg-gray-50 text-sm'}
      >
        {isAction ? 'Change Booking Status' : <span className="flex items-center gap-2">
          {isMeetingBadge && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-current" />}
          {!isMeetingBadge && previewStatusColors && <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: current.color }} />}
          <span className={isBadge ? 'whitespace-nowrap' : 'font-medium text-gray-900'}>{displayLabel}</span>
        </span>}
        <svg aria-hidden="true" className={variant === 'field' ? 'size-4 text-gray-500' : isMeetingBadge ? 'size-5' : 'size-3.5'} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {trailingAction && <div ref={actionRef}>{trailingAction}</div>}
      {open && (
        <ul className={`absolute top-full z-30 mt-1 overflow-hidden rounded-md border border-gray-200 bg-white shadow-lg ${
          variant === 'field' ? 'w-full max-w-xs' : `${align === 'start' ? 'left-0' : isMeetingBadge ? 'left-0 sm:left-auto sm:right-0' : 'right-0'} w-64 max-w-[calc(100vw-3rem)]`
        }`}>
          {hasDerivedStatus && <li className="flex items-center gap-2 border-b px-3 py-2 text-xs">
            {meetingStatus && <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full bg-current ${meetingBadgeTones[meetingStatus].ink}`} />}
            <span>Saved decision: {current.label}. Showing {displayLabel} from the meeting dates.</span>
          </li>}
          {BOOKING_STATUS_OPTIONS.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                onClick={() => { setOpen(false); triggerRef.current?.focus(); onChange(opt.value); }}
                className={`w-full flex items-start gap-2 px-3 py-2 text-left hover:bg-gray-50 ${value === opt.value ? 'bg-gray-50' : ''}`}
              >
                {isMeetingBadge || isAction
                  ? <span aria-hidden="true" className={`mt-1.5 size-2.5 shrink-0 rounded-full bg-current ${meetingBadgeTones[opt.value].ink}`} />
                  : previewStatusColors && <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style={{ background: opt.color }} />}
                <span className="flex-1">
                  <span className="block text-sm font-medium text-gray-900">{opt.label}</span>
                  <span className="block text-[11px] text-gray-500">{opt.description}</span>
                </span>
                {value === opt.value && (
                  <svg className="w-4 h-4 text-gray-700 mt-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
