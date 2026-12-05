import { BOOKING_LIFECYCLE_STAGES, type BookingLifecycleStage } from './booking-lifecycle'

export function BookingLifecycleLabel({ stage }: { stage: BookingLifecycleStage }) {
  const { label } = BOOKING_LIFECYCLE_STAGES.find(item => item.key === stage)!
  const exception = stage === 'needs_invoice' || stage === 'awaiting_payment' || stage === 'needs_review'

  return <span className="ta-lifecycle-label" data-exception={exception ? stage : undefined}>
    {label}
  </span>
}
