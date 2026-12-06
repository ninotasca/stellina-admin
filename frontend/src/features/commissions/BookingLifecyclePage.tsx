import { BookingLifecycleLabel } from './BookingLifecycleLabel'
import { ATTENTION_RULES } from './booking-workflow'
import { BOOKING_LIFECYCLE_STAGES } from './booking-lifecycle'

export default function BookingLifecyclePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Booking Lifecycle</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
          A confirmed meeting shows Operating from its start through its last day, then Complete.
          Invoice Tracker follows individual vendors. A Complete meeting can still have invoices to send or collect.
        </p>
      </header>
      <ul className="space-y-3" aria-label="Booking lifecycle stages">
        {BOOKING_LIFECYCLE_STAGES.map(stage => (
          <li key={stage.key}>
            <article className="ta-panel">
              <h2 className="text-base font-semibold text-gray-900"><BookingLifecycleLabel stage={stage.key} label={stage.key === 'completed' ? 'Complete' : undefined} /></h2>
              <p className="mt-1 text-sm leading-6 text-gray-700">{stage.key === 'completed'
                ? 'The meeting has ended. The green confirmation appears after all expected commission obligations are settled.'
                : stage.key === 'needs_invoice' ? 'An eligible vendor invoice has not been sent after the meeting.'
                  : stage.key === 'awaiting_payment' ? 'An invoice has been sent and payment is still due for that vendor.'
                    : stage.key === 'coming_soon' ? 'A confirmed meeting starts in 1–29 calendar days.'
                      : stage.key === 'booked' ? 'A confirmed meeting starts in the future.'
                        : stage.key === 'in_pipeline' ? 'An open prospect or tentative meeting has no start date or a future start date.'
                          : stage.rule}</p>
              {stage.key === 'needs_review' && <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
                {Object.entries(ATTENTION_RULES).map(([key, message]) => <li key={key}>{message}</li>)}
              </ul>}
            </article>
          </li>
        ))}
      </ul>
    </div>
  )
}
