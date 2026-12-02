import { BOOKING_LIFECYCLE_STAGES, type BookingLifecycleStage } from './booking-lifecycle'

export function BookingLifecycleDot({ stage }: { stage: BookingLifecycleStage }) {
  const lifecycle = BOOKING_LIFECYCLE_STAGES.find(item => item.key === stage)!
  return <span role="img" aria-label={lifecycle.label} title={lifecycle.label}
    className="mt-1.5 h-2 w-2 shrink-0 rounded-full dark:ring-1 dark:ring-white/50" style={{ backgroundColor: lifecycle.color }} />
}
