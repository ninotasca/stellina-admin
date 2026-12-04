import type { LineType } from './types'

export const LINE_TYPE_COLOR: Record<LineType, string> = {
  hotel: '#a14a20',
  dmc: '#4f46e5',
  air: '#0369a1',
  cruise: '#0f766e',
  other: '#475569',
}

export function LineTypeBadge({ type, label, compact }: { type: LineType; label?: string; compact?: boolean }) {
  const size = compact ? 'px-1.5 text-[0.625rem] leading-3' : 'px-2 text-xs'
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full py-0.5 font-semibold uppercase tracking-wide text-white ${size}`}
    style={{ backgroundColor: LINE_TYPE_COLOR[type] }} data-line-type={type}>{label ?? type}</span>
}
