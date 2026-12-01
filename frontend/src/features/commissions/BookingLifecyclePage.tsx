import type { CSSProperties } from 'react'
import { BOOKING_LIFECYCLE_STAGES } from './booking-lifecycle'

export default function BookingLifecyclePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Booking Lifecycle</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
          A booking’s stage uses its booking status, meeting dates, and invoice activity.
          Invoice Tracker follows individual invoices, including those sent before the meeting ends.
        </p>
      </header>
      <ul className="space-y-3" aria-label="Booking lifecycle stages">
        {BOOKING_LIFECYCLE_STAGES.map(stage => (
          <li key={stage.key}>
            <article className="ta-panel ta-lifecycle-card"
              style={{ '--ta-lifecycle-accent': stage.color, borderInlineStart: '4px solid var(--ta-lifecycle-accent)' } as CSSProperties}>
              <h2 className="text-base font-semibold text-gray-900">{stage.label}</h2>
              <p className="mt-1 text-sm leading-6 text-gray-700">{stage.rule}</p>
            </article>
          </li>
        ))}
      </ul>
    </div>
  )
}
