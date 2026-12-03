import type { LineType } from './types'
import { LINE_TYPE_COLOR } from './LineTypeBadge'
import { PipelineLineIcon } from './PipelineLineIcon'

export function PipelineLineButton({ type, label, accessibleLabel, onClick }: {
  type: LineType; label: string; accessibleLabel?: string; onClick: () => void
}) {
  return <button type="button" aria-haspopup="dialog" aria-label={accessibleLabel} onClick={onClick}
    className="flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl px-4 py-2.5 text-left text-base font-semibold text-white shadow-sm transition hover:brightness-110 hover:shadow-md"
    style={{ backgroundColor: LINE_TYPE_COLOR[type] }}>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/15">
      <PipelineLineIcon type={type} />
    </span>
    <span>{label}</span>
  </button>
}
