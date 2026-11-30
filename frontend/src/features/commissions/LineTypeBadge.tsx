import type { LineType } from './types'

export const LINE_TYPE_COLOR: Record<LineType, string> = {
  hotel: '#047857',
  dmc: '#4f46e5',
  air: '#0369a1',
  other: '#475569',
}

export function LineTypeBadge({ type, label }: { type: LineType; label?: string }) {
  return <span className="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white"
    style={{ backgroundColor: LINE_TYPE_COLOR[type] }} data-line-type={type}>{label ?? type}</span>
}
