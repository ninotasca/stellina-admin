import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext, type AuthContextValue } from '../src/platform/auth/auth-context'
import { BookingPointsCard } from '../src/features/commissions/BookingPointsCard'
import PointsTracker from '../src/features/commissions/PointsTracker'
import { commissionApi } from '../src/features/commissions/api'
import type { CommissionEventWithLineItems, CommissionPointsRow, PointsComment } from '../src/features/commissions/types'
import '../src/index.css'
import '../src/platform/ui/tailadmin.css'

const check = (condition: unknown, message: string): asserts condition => { if (!condition) throw new Error(message) }
const tick = () => new Promise(resolve => setTimeout(resolve, 25))
async function until(condition: () => unknown) {
  for (let i = 0; i < 40; i++) { if (condition()) return; await tick() }
  throw new Error('Timed out waiting for comment state')
}
const point = { id: 'point-a', event_id: 'booking-a', hotel_line_item_id: 'hotel-line', point_type: 'Marriott', notes: '',
  points: 100, received: false, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }
const second = { ...point, id: 'point-b', hotel_line_item_id: null, point_type: 'Bonus points' }
const event = { id: 'booking-a', meeting_name: 'Booking A', booking_status: 'definite', points: [point, second],
  line_items: [{ id: 'hotel-line', event_id: 'booking-a', line_type: 'hotel', company_name: 'Fixture', resort_hotel: 'Same hotel', hotel_points_status: 'contracted_known' }],
} as CommissionEventWithLineItems
const rows = [point, second, { ...point, id: 'point-c', event_id: 'booking-c' }].map(p => ({ ...p, point_record_id: p.id,
  event_meeting_name: p.event_id, hotel_property: 'Same hotel', hotel_flag: 'Marriott', hotel_points_status: 'contracted_known',
  event_arrival_date: '2000-01-01', event_depart_date: '2000-01-02',
})) as CommissionPointsRow[]
const unknownPoint = { ...point, id: 'point-unknown', event_id: 'booking-unknown', hotel_line_item_id: 'hotel-unknown', points: null }
rows.push({ ...rows[0], ...unknownPoint, id: 'hotel:unsaved', point_record_id: null, hotel_property: 'Unknown amount hotel',
  event_meeting_name: 'Unknown amount booking', hotel_points_status: 'undetermined' })
const threads = new Map<string, PointsComment[]>([['point-a', [{ id: 'history-a', point_record_id: 'point-a', body: '<script>plain text</script>',
  author_id: null, author_name: 'Fixture', created_at: point.created_at }]]])
const reads: string[] = [], submissions: string[] = []
const facts = JSON.stringify(event)
let loseResponse = true
let pageReads = false
let rejectBonusRead = true
let ensuredUnknownPoint = false
commissionApi.listAllPoints = async () => rows
commissionApi.listEventPoints = async id => {
  check(id === unknownPoint.event_id, 'Unsaved thread must look only at its own booking')
  return ensuredUnknownPoint ? [unknownPoint] : []
}
commissionApi.ensureHotelPoints = async (eventId, lineId) => {
  check(eventId === unknownPoint.event_id && lineId === unknownPoint.hotel_line_item_id, 'First comment must resolve its own hotel line')
  ensuredUnknownPoint = true
  return unknownPoint
}
commissionApi.pointsCommentCounts = async ids => Object.fromEntries(ids.map(id => [id, threads.get(id)?.length ?? 0]))
commissionApi.listPointsComments = async (id, _signal, before) => {
  reads.push(id)
  await tick()
  if (id === 'point-b' && rejectBonusRead) {
    rejectBonusRead = false
    throw new Error('Fixture read failed')
  }
  if (pageReads && id === 'point-a') return { comments: [...(threads.get(id) ?? [])], count: threads.get(id)?.length ?? 0, next_cursor: before ? null : 'history-a' }
  return { comments: [...(threads.get(id) ?? [])], count: threads.get(id)?.length ?? 0, next_cursor: null }
}
commissionApi.addPointsComment = async (id, body, submission) => {
  submissions.push(submission)
  let saved = threads.get(id)?.find(note => note.id === submission)
  if (!saved) {
    saved = { id: submission, point_record_id: id, body, author_id: 'actor-a', author_name: 'Fixture', created_at: new Date().toISOString() }
    threads.set(id, [...(threads.get(id) ?? []), saved])
  }
  if (loseResponse) { loseResponse = false; throw new Error('Response lost') }
  return saved
}
commissionApi.listEventNotes = commissionApi.listLineItemNotes = async () => { throw new Error('General thread accessed') }
const root = createRoot(document.getElementById('root')!)
const auth = { user: { id: 'actor-a' }, isAuthenticated: true } as AuthContextValue
function render(tracker = false) {
  flushSync(() => root.render(<AuthContext.Provider value={auth}><MemoryRouter>
    {tracker ? <PointsTracker /> : <BookingPointsCard event={event} bookingPointsByHotel={new Map([['hotel-line', [second]]])} onSave={async () => { throw new Error('Business facts changed') }} />}
  </MemoryRouter></AuthContext.Provider>))
}
function button(label: string) { return document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`) }
function click(element: HTMLButtonElement | null | undefined) { check(element, 'Missing comment control'); flushSync(() => element.click()) }
function selectRecord(id: string) {
  const selector = document.querySelector<HTMLSelectElement>('dialog select')
  check(selector, 'Multiple points records need a selector')
  flushSync(() => {
    selector.value = id
    selector.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
async function run() {
  render()
  await until(() => button('Points comments (1)'))
  const headerTrigger = button('Points comments (1)')
  check(headerTrigger?.previousElementSibling === button('Edit booking points') && headerTrigger?.closest('header') &&
    headerTrigger.classList.contains('h-12') && headerTrigger.classList.contains('w-12'), 'Points header needs the category comment button immediately after Edit')
  check(document.querySelectorAll('[aria-label="Points summary"] .ta-comment-button').length === 1, 'Only one comment bubble belongs in the Points card')
  headerTrigger.focus()
  click(headerTrigger)
  selectRecord('point-b')
  await until(() => document.querySelector('dialog [role="alert"]'))
  check(!document.querySelector('dialog textarea'), 'Read failure must not look like an empty thread')
  click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(b => b.textContent === 'Try again'))
  await until(() => document.querySelector('dialog textarea'))
  click(button('Close notes'))
  check(document.activeElement === headerTrigger, 'Closing the drawer must restore focus to the bubble')
  const savedTrigger = button('Points comments (1)')
  check(savedTrigger?.querySelector('.ta-comment-count')?.textContent === '1', 'Saved thread needs its saved count')
  check(!document.querySelector('[aria-label="Points summary"]')?.textContent?.includes('plain text'), 'Comment bodies must stay in the drawer')
  click(savedTrigger)
  await until(() => document.querySelector('dialog textarea'))
  const dialog = document.querySelector('dialog')!
  check(dialog.textContent?.includes('<script>plain text</script>') && !dialog.querySelector('script'), 'Comment must render as text')
  const input = dialog.querySelector('textarea')!
  const body = '  First line\n\nSecond line  '
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, body)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const add = () => [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Add note')
  click(add())
  await until(() => dialog.querySelector('[role="alert"]'))
  check(input.value === body, 'Ambiguous failure must retain draft')
  click(add())
  await until(() => dialog.querySelectorAll('article').length === 2)
  check(submissions.length === 2 && submissions[0] === submissions[1], 'Retry must use the same identifier')
  check(threads.get('point-a')?.length === 2 && threads.get('point-a')?.[1].body === body, 'Multiline content must persist intact exactly once')
  click(button('Close notes'))
  // The composer survives replacement of its page resource, including the
  // intervening loading state. Neither navigation nor reads may save a draft.
  pageReads = true
  click(button('Points comments (2)'))
  await until(() => document.querySelector('dialog textarea'))
  const pagingDraft = 'Unsent while reading earlier comments'
  const composer = document.querySelector('dialog textarea')!
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(composer, pagingDraft)
    composer.dispatchEvent(new Event('input', { bubbles: true }))
  })
  click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(b => b.textContent === 'Load earlier comments'))
  await until(() => document.querySelector('dialog textarea'))
  check(document.querySelector<HTMLTextAreaElement>('dialog textarea')?.value === pagingDraft, 'Earlier page must preserve unsent draft')
  click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(b => b.textContent === 'Latest comments'))
  await until(() => document.querySelector('dialog textarea'))
  check(document.querySelector<HTMLTextAreaElement>('dialog textarea')?.value === pagingDraft, 'Latest page must preserve unsent draft')
  check(submissions.length === 2, 'Reading pages must not submit a draft')
  click(button('Close notes'))
  pageReads = false
  render(true)
  await until(() => button('Points comments for Same hotel (2)'))
  const unknownTrigger = button('Points comments for Unknown amount hotel')
  check(unknownTrigger?.querySelector('svg') && !unknownTrigger.querySelector('.ta-comment-count'), 'Unknown points must show the usual empty bubble')
  click(unknownTrigger)
  await until(() => document.querySelector('dialog textarea'))
  check(!ensuredUnknownPoint, 'Opening a thread must not create a points record')
  const unknownComposer = document.querySelector('dialog textarea')!
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(unknownComposer, 'Confirm points later')
    unknownComposer.dispatchEvent(new Event('input', { bubbles: true }))
  })
  click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(b => b.textContent === 'Add note'))
  await until(() => document.querySelector('dialog article')?.textContent?.includes('Confirm points later'))
  check(ensuredUnknownPoint && unknownPoint.points === null && threads.get(unknownPoint.id)?.length === 1, 'Unknown points must support a comment without entering an amount')
  click(button('Close notes'))
  await until(() => button('Points comments for Unknown amount hotel (1)'))
  check(reads.every(id => ['point-a', 'point-b', 'point-c', unknownPoint.id].includes(id)), 'Comments must read only canonical points threads')
  check(button('Points comments for Same hotel (0)'), 'Other saved records must keep independent counts')
  click(button('Points comments for Same hotel (2)'))
  await until(() => document.querySelector('dialog')?.textContent?.includes('Second line'))
  check(JSON.stringify(event) === facts, 'Comment operations must leave business facts unchanged')
  click(button('Close notes'))
  click(button('Points comments for Same hotel (2)'))
  await until(() => document.querySelector('dialog textarea'))
  const trackerComposer = document.querySelector('dialog textarea')!
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(trackerComposer, 'Added from tracker')
    trackerComposer.dispatchEvent(new Event('input', { bubbles: true }))
  })
  click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(b => b.textContent === 'Add note'))
  await until(() => button('Points comments for Same hotel (3)'))
  click(button('Close notes'))
  const threadReads = reads.length
  const search = document.querySelector<HTMLInputElement>('input[aria-label="Search points"]')!
  check(search, 'Tracker search must remain available')
  function searchFor(value: string) {
    flushSync(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, value)
      search.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  searchFor('no matching booking')
  await until(() => !button('Points comments for Same hotel (3)'))
  searchFor('')
  await until(() => button('Points comments for Same hotel (3)'))
  check(reads.length === threadReads, 'Restoring a filtered row must retain authoritative counts without opening its thread')
  render()
  await until(() => button('Points comments (3)'))
  click(button('Points comments (3)'))
  await until(() => document.querySelector('dialog textarea'))
  const departingComposer = document.querySelector('dialog textarea')!
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(departingComposer, 'Do not send after switching operator')
    departingComposer.dispatchEvent(new Event('input', { bubbles: true }))
  })
  // Hold fingerprinting across an actual actor change. Transport normally
  // chooses the current credential at dispatch, so the old composer must stop.
  const digest = crypto.subtle.digest.bind(crypto.subtle)
  let release!: () => void
  const hold = new Promise<void>(resolve => { release = resolve })
  crypto.subtle.digest = async (...args: Parameters<SubtleCrypto['digest']>) => {
    await hold
    return digest(...args)
  }
  const submittedBeforeSwitch = submissions.length
  try {
    click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(b => b.textContent === 'Add note'))
    auth.user = { id: 'actor-b' } as AuthContextValue['user']
    render()
    release()
    await tick()
    await tick()
    check(submissions.length === submittedBeforeSwitch && !document.querySelector('dialog'), 'Actor change must cancel the previous composer submission')
    auth.isAuthenticated = false
    render()
    check(!button('Points comments (3)'), 'Unknown admission must hide comment actions')
  } finally { release(); crypto.subtle.digest = digest }
  document.getElementById('result')!.textContent = 'PASS: canonical records; isolation; saved counts; multiline; safe text; retry; unsaved rows; reload; business facts'
}
run().catch(error => { document.getElementById('result')!.textContent = `FAIL: ${error.message}` })
