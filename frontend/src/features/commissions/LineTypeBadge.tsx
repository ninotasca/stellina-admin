import { LINE_TYPE_LABEL } from './line-types'
import { PipelineLineIcon } from './PipelineLineIcon'
import type { LineType } from './types'

export function LineTypeBadge({ type, label, compact, iconOnly }: { type: LineType; label?: string; compact?: boolean; iconOnly?: boolean }) {
  const size = compact ? 'px-1.5 text-[0.625rem] leading-3' : 'px-2 text-xs'
  if (iconOnly) {
    const name = label ?? LINE_TYPE_LABEL[type]
    return <span role="img" aria-label={name} title={name} className="text-gray-600" data-line-type={type}>
      <PipelineLineIcon type={type} className="h-4 w-4" />
    </span>
  }
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full py-0.5 font-semibold uppercase tracking-wide text-gray-600 ${size}`}
    data-line-type={type}>{label ?? type}</span>
}
