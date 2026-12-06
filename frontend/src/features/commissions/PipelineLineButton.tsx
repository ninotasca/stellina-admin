import type { LineType } from './types'
import { PipelineLineIcon } from './PipelineLineIcon'

export function PipelineLineButton({ type, label, accessibleLabel, onClick }: {
  type: LineType; label: string; accessibleLabel?: string; onClick: () => void
}) {
  return <button type="button" aria-haspopup="dialog" aria-label={accessibleLabel} onClick={onClick}
    className="ta-create-action inline-flex min-h-10 w-44 max-w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-semibold shadow-sm transition-colors">
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/15">
      <PipelineLineIcon type={type} className="h-5 w-5" />
    </span>
    <span>{label}</span>
  </button>
}
