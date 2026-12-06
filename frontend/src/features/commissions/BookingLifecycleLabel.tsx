import type { CSSProperties } from 'react'
import { BOOKING_LIFECYCLE_STAGES, type BookingLifecycleStage } from './booking-lifecycle'

export function BookingLifecycleLabel({ stage, pill, label: displayLabel }: { stage: BookingLifecycleStage; pill?: boolean; label?: string }) {
  const { label, color } = BOOKING_LIFECYCLE_STAGES.find(item => item.key === stage)!
  const exception = stage === 'needs_invoice' || stage === 'awaiting_payment' || stage === 'needs_review'

  return <span className="ta-lifecycle-label" data-exception={exception ? stage : undefined}
    data-pill={pill || undefined} style={pill && !exception ? { '--ta-exception': color } as CSSProperties : undefined}>
    {displayLabel ?? label}
  </span>
}
