import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { MemoryRouter } from 'react-router-dom'
import { ApplicationRoutes } from '../src/app/routes'
import { AuthContext, type AuthContextValue } from '../src/platform/auth/auth-context'
import { commissionApi } from '../src/features/commissions/api'
import type { CommissionEventWithLineItems, CommissionNote, CommissionPointsRow, HotelConsidered } from '../src/features/commissions/types'
import { nimbleApi } from '../src/features/nimble/api'
import { rfpApi } from '../src/features/rfp/api'
import { siteSelectionApi } from '../src/features/site-selection/api'
import '../src/index.css'
import '../src/platform/ui/tailadmin.css'

const today = new Date()
const year = today.getFullYear()
const hotel = (name: string, status: HotelConsidered['status'], is_selected = false): HotelConsidered => ({
  id: name, name, status, is_selected, notes: null, created_at: '', updated_at: '',
})
const expectedYears = `${year},${year + 2},${year + 4}`
const checkedOptions = (control: ParentNode) => [...control.querySelectorAll('label:has(input:checked)')].map(label => label.textContent?.trim()).join(',')
const data = [['spring', 'Spring summit', '03'], ['fall', 'Fall summit', '09']].map(([id, meeting_name, month]) => ({
  id, meeting_name, booking_status: 'definite', destinations: ['Austin, TX'], destination: 'Austin, TX',
  client_company_name: 'Northstar Labs', arrival_date: `${year}-${month}-08`, depart_date: `${year}-${month}-10`,
  booked_at: `${year}-01-01T00:00:00Z`, event_notes: [], points: [], hotels_considered: [], considerations: [],
  line_items: [{
    id: `${id}-line`, event_id: id, company_name: 'Fixture hotel', line_type: 'hotel', payment_status: id === 'spring' ? 'invoiced' : 'paid',
    arrival_date: `${year}-${month}-08`, depart_date: `${year}-${month}-10`, invoice_sent_date: `${year}-01-01`,
    paid_date: null, commission_amount: '1250.00', commission_pct: '10', revenue: '12500',
  }],
})) as CommissionEventWithLineItems[]
data[0].can_earn_points = true
data[0].points = [{
  id: 'spring-points', event_id: 'spring', point_type: 'Marriot Bonvoy', notes: '', points: 900,
  received: false, created_at: '', updated_at: '',
}]
data[1].can_earn_points = true
data[1].points = [{ ...data[0].points[0], id: 'fall-legacy-points', event_id: 'fall', hotel_line_item_id: null,
  point_type: 'Hotel loyalty', notes: '', received: true, received_date: '2026-01-15' }]
commissionApi.updatePoint = async (_id, patch) => ({ ...data[0].points[0], ...patch })
commissionApi.listEvents = async () => data
commissionApi.getEvent = async id => data.find(event => event.id === id) ?? data[0]
commissionApi.listLineItemNotes = async () => []
commissionApi.listEventNotes = async () => []
nimbleApi.listAllCompanies = async () => []
nimbleApi.listContactsByCompany = async () => []
rfpApi.listRFPsForEvent = async () => []
siteSelectionApi.listForms = async () => []
const totals = { period: 'Total', line_item_count: 2, revenue_total: '700', revenue_weighted: '600', commission_total: '120',
  commission_weighted: '110', paid_total: '100', outstanding_total: '20' }
commissionApi.projections = async ({ grouping = 'quarter', statuses = [] } = {}) => ({
  grouping, statuses_included: statuses, weights: {}, grand_total: totals,
  buckets: grouping === 'quarter' ? [
    { ...totals, period: `${year}-Q4`, commission_total: '20' },
    { ...totals, period: `${year}-Q1`, commission_total: '100' },
  ] : [{ ...totals, period: String(year) }],
})
const todayDate = [year, String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-')
const trackedPoints = data.map((row, index) => ({
  id: row.id, event_id: row.id, event_meeting_name: row.meeting_name, received: index === 1,
  received_date: index === 1 ? '2026-01-15' : null,
  event_arrival_date: row.arrival_date, event_depart_date: '2000-01-01', point_type: index === 0 ? 'Marriot Bonvoy' : 'Hotel loyalty',
  notes: '', points: 900,
})) as CommissionPointsRow[]
commissionApi.listAllPoints = async () => [...trackedPoints, {
  ...trackedPoints[0], id: 'same-day-points', event_meeting_name: 'Meeting ends today',
  event_depart_date: todayDate, point_type: 'Hilton', notes: '',
}, {
  ...trackedPoints[0], id: 'undated-points', event_meeting_name: 'Undated meeting',
  event_depart_date: null, point_type: 'Hilton', notes: '',
}, {
  ...trackedPoints[0], id: 'hotel:negotiating', point_record_id: null, event_meeting_name: 'Negotiating hotel',
  event_depart_date: todayDate, hotel_flag: 'Hyatt', hotel_points_status: 'negotiating', points: null, notes: '',
  hotel_line_item_id: 'negotiating-line', hotel_property: 'Negotiating property',
}, {
  ...trackedPoints[0], id: 'hotel:undetermined', point_record_id: null, event_meeting_name: 'Undetermined hotel',
  event_depart_date: todayDate, hotel_flag: 'Accor', hotel_points_status: 'undetermined', points: null, notes: '',
}, {
  ...trackedPoints[0], id: 'hotel:unavailable', point_record_id: null, event_meeting_name: 'Unavailable hotel',
  event_depart_date: todayDate, hotel_flag: 'Hilton', hotel_points_status: 'unavailable', points: null, notes: '',
}]
const requests: string[] = []
nimbleApi.listContacts = async ({ record_type, page, q }) => {
  requests.push(`${record_type}:${page}:${q ?? ''}`)
  return { meta: { page, pages: '2', total: '2' }, resources: record_type === 'company'
    ? [{ id: 'company', record_type, fields: { 'company name': [{ value: 'Fixture company' }], industry: [{ value: 'Hospitality' }] } }]
    : [{ id: String(page), record_type: 'person', fields: {
      'first name': [{ value: page === 1 ? 'First person' : 'Second person' }], title: [{ value: 'Planner' }],
      phone: [{ value: page === 1 ? '+14155550100' : '+52 1 998 123 4567' }],
    } }] }
}
nimbleApi.listDeals = async ({ page } = {}) => ({
  meta: { page, pages: 2 },
  deals: [{ deal_id: String(page), deal_number: 1, name: `Deal page ${page}`, related_contact_count: 0 }],
})

let signOuts = 0
const policy = { enabled: true, providers: ['google'] }
const user = { full_name: 'Fixture Admin', email: 'test@example.invalid', is_admin: true }
export function Harness({ path, initial = 'authenticated', admin = true }: { path: string; initial?: string; admin?: boolean }) {
  const [status, setStatus] = useState(initial)
  const value = {
    status, policy, policyLoading: false, googleLoginEnabled: true, magicLoginEnabled: false,
    user, loading: status === 'loading', isAuthenticated: status === 'authenticated', isAdmin: admin,
    context: {
      identity: { ...user, provider: 'google' }, roles: ['admin'], permissions: ['stellina.access'],
      session_started_at: '2026-11-30T12:00:00Z', session_expires_at: '2026-11-30T18:00:00Z', idle_expires_at: '2026-11-30T13:00:00Z',
    },
    signOut: async () => { signOuts++; setStatus('anonymous') },
  } as unknown as AuthContextValue
  return <AuthContext.Provider value={value}><MemoryRouter initialEntries={[path]}><ApplicationRoutes /></MemoryRouter></AuthContext.Provider>
}

const root = createRoot(document.getElementById('root')!)
const tick = () => new Promise(resolve => setTimeout(resolve, 30))
const findButton = (name: string, scope: ParentNode = document) => [...scope.querySelectorAll('button')].find(button =>
  (button.getAttribute('aria-label') || button.textContent?.trim()) === name)
const bookingStatusTrigger = (decision: string, scope: ParentNode = document) =>
  scope.querySelector<HTMLButtonElement>(`button[aria-label^="Change Booking Status. Saved decision: ${decision}"]`)
const commentPanel = (button?: HTMLButtonElement | null) => document.getElementById(button?.getAttribute('aria-controls') ?? '')
function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message) }
function click(name: string, scope?: ParentNode) {
  const button = findButton(name, scope)
  check(button && !button.disabled, `Missing active button: ${name}`)
  flushSync(() => button.click())
}
const select = (label: string, value: string) => {
  const input = [...document.querySelectorAll('label')].find(node => node.querySelector('span')?.textContent === label)?.querySelector('select')
  check(input, `Missing select: ${label}`)
  flushSync(() => { input.value = value; input.dispatchEvent(new Event('change', { bubbles: true })) })
}
async function render(path: string, expected: string, initial?: string, admin?: boolean) {
  flushSync(() => root.render(<StrictMode><Harness key={path + initial + admin} path={path} initial={initial} admin={admin} /></StrictMode>))
  for (let i = 0; i < 50 && !document.getElementById('root')!.textContent?.includes(expected); i++) await tick()
  check(document.getElementById('root')!.textContent?.includes(expected), `Expected ${expected} at ${path}`)
}
async function fit(width: number) {
  const frame = window.frameElement as HTMLIFrameElement
  frame.width = String(width)
  window.dispatchEvent(new Event('resize'))
  await tick()
  // Chrome's virtual clock can leave the shell's desktop sidebar transition in progress.
  for (const animation of document.querySelector('.ta-shell > div')?.getAnimations() ?? []) {
    if (animation instanceof CSSTransition && animation.transitionProperty === 'margin-left') animation.finish()
  }
  const page = document.documentElement
  if (page.scrollWidth > page.clientWidth + 1) {
    const offenders = [...document.querySelectorAll('main *')].filter(node => {
      const parent = node.closest('.ta-ruler')
      return !parent && node.getBoundingClientRect().right > page.clientWidth + 1
    }).slice(0, 6).map(node => node.getAttribute('aria-label') || node.tagName + '.' + node.getAttribute('class'))
    throw new Error(`Horizontal page overflow at ${width}px (${page.scrollWidth}px > ${page.clientWidth}px) on ${document.querySelector('h1')?.textContent}: ${offenders.join(', ')}`)
  }
}

const visibleResultColumns = (row: ParentNode) => [...row.querySelectorAll(':scope > [data-label]')]
  .filter(cell => cell.checkVisibility()).map(cell => cell.getAttribute('data-label')).join(',')

async function run() {
  await render('/login', 'Sign in with Google', 'anonymous')
  await fit(320)
  check(getComputedStyle(document.querySelector('aside')!).display === 'none', 'Mobile sign-in should show the form first')
  await fit(1440)
  check(getComputedStyle(document.querySelector('aside')!).display !== 'none', 'Desktop sign-in should show the photograph beside the form')
  await render('/commissions/list', 'Checking your access', 'loading')
  check(document.querySelector('.ta-shell main')?.textContent?.includes('Checking your access') &&
    !document.querySelector('table'), 'Show the session check in the shell and keep protected data gated')
  await render('/commissions/list', 'Access denied', 'authenticated', false)
  await render('/commissions/list', 'Sign in with Google', 'anonymous')
  const dateInDays = (days: number) => new Date(Date.UTC(year, today.getMonth(), today.getDate() + days)).toISOString().slice(0, 10)
  commissionApi.listEvents = async () => [{
    ...data[0], client_company_name: 'Zenith Group', hotels_considered: [
      hotel('Candidate Grand', 'considered'), hotel('Selected Grand', 'winner'),
    ], line_items: [
      {
        ...data[0].line_items[0], id: 'spring-dmc', line_type: 'dmc', payment_status: 'paid', commission_amount: '9876543',
      },
      { ...data[0].line_items[0], resort_hotel: 'Commission Line Hotel' },
    ],
  }, { ...data[1], depart_date: null, hotels_considered: [hotel('Candidate Lodge', 'considered')] }, {
    ...data[1], id: 'pipeline', meeting_name: 'Pipeline prospect', booking_status: 'prospect',
    arrival_date: dateInDays(20), depart_date: dateInDays(21),
  }, {
    ...data[1], id: 'soon', meeting_name: 'Upcoming retreat', arrival_date: dateInDays(14), depart_date: dateInDays(15),
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming', invoice_sent_date: null, paid_date: null }],
  }, {
    ...data[1], id: 'operating', meeting_name: 'Ends today', arrival_date: dateInDays(-2), depart_date: todayDate,
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming', invoice_sent_date: null, paid_date: null }, data[0].line_items[0]],
  }, {
    ...data[1], id: 'ended', meeting_name: 'Recently ended', arrival_date: dateInDays(-3), depart_date: dateInDays(-1),
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming', invoice_sent_date: null }],
  }, {
    ...data[0], id: 'awaiting', meeting_name: 'Awaiting invoice payment', arrival_date: dateInDays(-4), depart_date: dateInDays(-2),
    line_items: [{ ...data[0].line_items[0], invoice_sent_date: dateInDays(-1) }],
  }, {
    ...data[1], id: 'later', meeting_name: 'Later retreat', arrival_date: dateInDays(45), depart_date: dateInDays(46),
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming', invoice_sent_date: null, paid_date: null }],
  }, {
    ...data[1], id: 'review', meeting_name: 'Undated booking', arrival_date: null, depart_date: null, line_items: [],
  }, {
    ...data[1], id: 'completed', meeting_name: 'Completed booking', arrival_date: dateInDays(-12), depart_date: dateInDays(-10),
    line_items: (['hotel', 'dmc', 'air', 'cruise', 'other'] as const).map(line_type => ({
      ...data[1].line_items[0], id: `completed-${line_type}`, line_type,
      invoice_sent_date: dateInDays(-8), paid_date: dateInDays(-7),
    })),
  }]
  await render('/commissions/list', 'Pipeline prospect')
  commissionApi.listEvents = async () => data
  const hasBooking = (name: string) => Boolean(findButton(name, document.querySelector('tbody') ?? document))
  const lifecycleFilters = document.querySelector('[aria-label="Filters in bar"]')!
  const activeLifecycleView = () => lifecycleFilters.querySelector('button[aria-pressed="true"]')?.textContent?.trim()
  const lifecycleViewLabels = () => [...lifecycleFilters.querySelectorAll('button')].map(button => button.textContent?.trim()).join(',')
  check(lifecycleViewLabels() === 'All,Priority Bookings,In Pipeline,Awaiting Payment,Needs Invoice,Operating,Upcoming,Completed',
    'The booking views must appear in the requested order')
  const dividerGroup = findButton('Priority Bookings', lifecycleFilters)?.nextElementSibling
  check(dividerGroup?.firstElementChild?.textContent === '|' && dividerGroup.firstElementChild.getAttribute('aria-hidden') === 'true' &&
    findButton('In Pipeline', dividerGroup), 'A decorative divider should separate Priority Bookings from the individual views')
  check(activeLifecycleView() === 'Priority Bookings' && findButton('All', lifecycleFilters)?.getAttribute('aria-pressed') === 'false' &&
    ['Pipeline prospect', 'Awaiting invoice payment', 'Recently ended', 'Ends today', 'Undated booking'].every(hasBooking) &&
    ['Completed booking', 'Upcoming retreat', 'Later retreat'].every(name => !hasBooking(name)),
    'Priority Bookings should start selected and include all five priority stages')
  click('All', lifecycleFilters)
  check(activeLifecycleView() === 'All' && hasBooking('Completed booking') && hasBooking('Pipeline prospect'),
    'All must show bookings from every lifecycle stage')
  click('Upcoming', lifecycleFilters)
  check(activeLifecycleView() === 'Upcoming' && hasBooking('Upcoming retreat') && hasBooking('Later retreat') &&
    !hasBooking('Ends today') && !hasBooking('Completed booking'),
    'Upcoming includes both future Definite date ranges')
  click('Completed', lifecycleFilters)
  check(activeLifecycleView() === 'Completed' && hasBooking('Completed booking') && hasBooking('Recently ended') &&
    !hasBooking('Upcoming retreat'), 'Completed follows meeting dates independently of invoice status')
  click('In Pipeline', lifecycleFilters)
  click('In Pipeline', lifecycleFilters)
  check(activeLifecycleView() === 'In Pipeline' && hasBooking('Pipeline prospect') && !hasBooking('Recently ended') &&
    lifecycleViewLabels().includes('Needs Invoice'), 'A solo view must stay selected on repeat click and keep other matching shortcuts available')
  click('Awaiting Payment', lifecycleFilters)
  check(activeLifecycleView() === 'Awaiting Payment' && hasBooking('Awaiting invoice payment') && !hasBooking('Pipeline prospect'),
    'Selecting another lifecycle view must replace the previous selection')
  click('Priority Bookings', lifecycleFilters)
  const bookingSearch = document.querySelector<HTMLInputElement>('input[type="search"]')!
  const bookingsPanel = document.querySelector('section[aria-labelledby="bookings-title"]')!
  const bookingsTable = bookingsPanel.querySelector('table')!
  const needsInvoiceShortcut = findButton('Needs Invoice', lifecycleFilters)!
  check(getComputedStyle(bookingsPanel.querySelector('header')!).backgroundColor === 'rgb(48, 83, 94)' &&
    bookingsPanel.contains(lifecycleFilters) && bookingsPanel.contains(findButton('Download CSV')!) &&
    Math.abs(bookingsTable.getBoundingClientRect().width - bookingsPanel.clientWidth) < 2 &&
    bookingSearch.placeholder === 'Search bookings' && bookingSearch.previousElementSibling?.textContent === '|' &&
    bookingSearch.getBoundingClientRect().left > needsInvoiceShortcut.getBoundingClientRect().right,
    'Bookings should frame its full-width table and show compact search after the shortcuts')
  const editBookingSearch = (value: string) => flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(bookingSearch, value)
    bookingSearch.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const compactSearchWidth = bookingSearch.parentElement!.getBoundingClientRect().width
  const visibleViewsBeforeSearch = lifecycleViewLabels()
  flushSync(() => bookingSearch.focus())
  await tick()
  const focusedSearchRow = bookingSearch.parentElement!
  const focusedSearchWidth = focusedSearchRow.getBoundingClientRect().width
  check(document.activeElement === bookingSearch &&
    (focusedSearchWidth === compactSearchWidth * 2 ||
      (focusedSearchRow.classList.contains('order-last') && focusedSearchWidth >= compactSearchWidth * 2)),
    'Focusing search must double its inline width or give it a full row when the shortcuts need the space')
  editBookingSearch('booking')
  check(activeLifecycleView() === 'All' && hasBooking('Completed booking') && hasBooking('Undated booking') &&
    lifecycleViewLabels() === visibleViewsBeforeSearch && document.activeElement === bookingSearch,
    'A new search must start across all bookings and keep the visible shortcuts while typing')
  flushSync(() => bookingSearch.blur())
  await tick()
  check(bookingSearch.parentElement!.getBoundingClientRect().width === compactSearchWidth,
    'The search control must return to compact width after blur')
  click('Priority Bookings', lifecycleFilters)
  check(bookingSearch.value === 'booking' && hasBooking('Undated booking') && !hasBooking('Completed booking'),
    'Priority Bookings must narrow the existing search results')
  click('All', lifecycleFilters)
  check(bookingSearch.value === 'booking' && hasBooking('Completed booking'),
    'All must expand the search results across lifecycle stages')
  editBookingSearch('Recently ended')
  await tick()
  check(lifecycleViewLabels() === 'All,Priority Bookings,Needs Invoice,Completed' && hasBooking('Recently ended'),
    'Show only matching lifecycle shortcuts alongside All')
  click('Needs Invoice', lifecycleFilters)
  check(bookingSearch.value === 'Recently ended' && activeLifecycleView() === 'Needs Invoice', 'Changing views must preserve search')
  editBookingSearch('Undated booking')
  check(lifecycleViewLabels() === 'All,Priority Bookings' && !lifecycleFilters.textContent?.includes('|'),
    'Needs Attention alone should keep Priority Bookings available without a divider')
  editBookingSearch('Completed booking')
  check(findButton('All', lifecycleFilters) && findButton('Completed', lifecycleFilters) && findButton('Advanced filters'),
    'The Completed shortcut stays available within a matching search')
  editBookingSearch('')
  await tick()
  click('Priority Bookings', lifecycleFilters)
  click('Advanced filters')
  const lifecycleDropdown = [...document.querySelectorAll<HTMLDetailsElement>('[aria-label="Advanced filter options"] details')].find(control =>
    control.querySelector('summary span')?.textContent === 'Booking View')
  check(lifecycleDropdown && lifecycleDropdown.querySelectorAll('input[type="checkbox"]').length === 10 &&
    checkedOptions(lifecycleDropdown) === 'Awaiting Payment,Needs Invoice,Operating,In Pipeline,Needs Attention',
    'Advanced must keep all lifecycle stages available and reflect the current priority view')
  flushSync(() => lifecycleDropdown.querySelector('summary')!.click())
  click('Select no Booking View', lifecycleDropdown)
  check(!hasBooking('Pipeline prospect'), 'Advanced None must exclude every lifecycle stage')
  const selectLifecycleOption = (label: string) => {
    const option = [...lifecycleDropdown.querySelectorAll('label')].find(item => item.textContent === label)
    check(option, `Missing advanced lifecycle stage: ${label}`)
    flushSync(() => option.querySelector('input')!.click())
  }
  selectLifecycleOption('Coming Soon')
  check(hasBooking('Upcoming retreat') && !hasBooking('Later retreat') && !activeLifecycleView(),
    'Coming Soon must be available in Advanced and include only the next 30 days')
  selectLifecycleOption('Coming Soon')
  selectLifecycleOption('Booked')
  check(hasBooking('Upcoming retreat') && hasBooking('Later retreat'), 'Booked must still include Coming Soon')
  selectLifecycleOption('Needs Attention')
  check(hasBooking('Upcoming retreat') && hasBooking('Undated booking'), 'Advanced lifecycle checkboxes must support custom combinations')
  click('Clear filters')
  check(activeLifecycleView() === 'Priority Bookings' && !hasBooking('Completed booking') && hasBooking('Ends today'),
    'Clear filters must restore Priority Bookings')
  if (!lifecycleDropdown.open) flushSync(() => lifecycleDropdown.querySelector('summary')!.click())
  click('Select all Booking View', lifecycleDropdown)
  check(activeLifecycleView() === 'All' && hasBooking('Completed booking') && hasBooking('Undated booking'), 'Advanced All should show completed and other non-priority bookings')
  click('Advanced filters')
  check([...document.querySelectorAll('thead th button')].map(cell => cell.textContent).join(',') ===
    'Company Name,Status,Location,Start Date,Commission,Next Action', 'Bookings columns are out of order')
  check(document.querySelector('thead th[aria-sort="ascending"]')?.textContent === 'Start Date', 'Bookings must sort by Start ascending by default')
  const springRow = findButton('Spring summit')!.closest('tr')!
  const bookingCompanyLink = springRow.querySelector<HTMLAnchorElement>('[data-label="Company Name"] a')
  const bookingMeetingButton = findButton('Spring summit', springRow)!
  check(bookingCompanyLink?.getAttribute('href') === '/commissions/spring' &&
    bookingMeetingButton.parentElement === bookingCompanyLink.parentElement &&
    bookingMeetingButton.getBoundingClientRect().top >= bookingCompanyLink.getBoundingClientRect().bottom &&
    getComputedStyle(bookingMeetingButton).fontSize === '12px' &&
    getComputedStyle(bookingCompanyLink).fontSize === '17px' &&
    getComputedStyle(bookingMeetingButton).color !== getComputedStyle(bookingCompanyLink).color,
    'The meeting must appear in smaller type below the linked company name')
  check(springRow.querySelector('[data-label="Location"]')?.textContent === 'Commission Line Hotel' &&
    findButton('Fall summit')?.closest('tr')?.querySelector('[data-label="Location"]')?.textContent === 'Austin, TX',
    'Bookings must show the hotel commission line and fall back to the destination when only legacy selections exist')
  const bookingTotal = springRow.querySelector('[data-label="Commission"] span')
  const grandTotal = document.querySelector('tfoot [data-label="Commission"] span')
  function checkBookingTotals() {
    check(bookingTotal?.textContent === '$9,877,793' && grandTotal &&
      [bookingTotal, grandTotal].every(amount => getComputedStyle(amount).whiteSpace === 'nowrap'),
      'Large booking totals and the grand total must stay on one line')
  }
  checkBookingTotals()
  const actionCell = (name: string) => findButton(name)?.closest('tr')?.querySelector<HTMLElement>(
    '[data-label="Next Action"]')
  check(!springRow.querySelector('[data-label="Payment"]') &&
    ['Upcoming retreat', 'Completed booking'].every(name => actionCell(name)?.querySelector('[aria-label="No next action"]')),
    'Bookings without outstanding work should have an empty Next Action cell')
  for (const [booking, label] of [['Upcoming retreat', 'Definite'], ['Ends today', 'Operating'], ['Completed booking', 'Complete']]) {
    const statusPill = findButton(booking)?.closest('tr')?.querySelector('[data-label="Status"] > span')
    const statusDot = statusPill?.querySelector('[aria-hidden="true"]')
    check(statusPill?.textContent === label && statusDot && getComputedStyle(statusPill).backgroundColor !== 'rgba(0, 0, 0, 0)' &&
      getComputedStyle(statusDot).backgroundColor === getComputedStyle(statusPill).color,
      `Meeting status must show the ${label} pill and its matching dot`)
  }
  const attentionStages = [['Recently ended', 'Needs Invoice'], ['Awaiting invoice payment', 'Awaiting Payment'],
    ['Undated booking', 'Needs Attention']]
  const attentionChips = attentionStages.map(([name, label]) => {
    const chip = actionCell(name)?.querySelector<HTMLElement>('.ta-lifecycle-label')
    check(chip?.textContent === label && chip.hasAttribute('data-exception'), `Missing exception chip for ${name}`)
    return chip!
  })
  const attentionColors = attentionChips.map(chip => getComputedStyle(chip).backgroundColor)
  check(new Set(attentionColors).size === 3 &&
    new Set(attentionChips.map(chip => getComputedStyle(chip.closest('tr')!).backgroundColor)).size === 1,
    'Exception chips need distinct fills on neutral rows')
  const singleLineCells = ['Status', 'Start Date'].map(label => springRow.querySelector(`[data-label="${label}"]`)!)
  check(singleLineCells.every(cell => cell.getBoundingClientRect().width >= 112 &&
    getComputedStyle(cell.firstElementChild!).whiteSpace === 'nowrap'),
    `Booking status and date columns need room for a single line (${singleLineCells.map(cell =>
      `${cell.getBoundingClientRect().width}px, ${getComputedStyle(cell.firstElementChild!).whiteSpace}`).join('; ')})`)
  const startDates = springRow.querySelectorAll<HTMLTimeElement>('[data-label="Start Date"] time')
  check(startDates.length === 1 && startDates[0].dateTime === `${year}-03-08`, 'The Start column must show only the start date')
  click('Start Date')
  const sortedStartDates = [...document.querySelectorAll<HTMLTimeElement>('tbody [data-label="Start Date"] time')]
    .map(date => date.dateTime)
  check(document.querySelector('thead th[aria-sort="descending"]')?.textContent === 'Start Date' &&
    sortedStartDates.length > 1 && sortedStartDates.every((date, index) => index === 0 || sortedStartDates[index - 1] >= date),
    'Start should sort chronologically')
  click('Company Name')
  check(document.querySelector('tbody tr [data-label="Company Name"] a')?.textContent === 'Northstar Labs', 'Company Name did not sort')
  const bookingDisclosure = findButton('Expand lines for Spring summit', springRow)
  check(bookingDisclosure && bookingDisclosure.closest('td') === springRow.lastElementChild, 'The disclosure must be at the end of the row')
  const singleLineRow = findButton('Fall summit')!.closest('tr')!
  flushSync(() => singleLineRow.querySelector<HTMLElement>('[data-label="Company Name"]')!.click())
  check(!singleLineRow.querySelector('[aria-expanded]') && !singleLineRow.nextElementSibling?.matches('.ta-booking-detail'),
    'A booking with one line must not expand')
  const closedBackground = getComputedStyle(springRow).backgroundColor
  const bookingColumns = () => [...springRow.cells].map(cell => {
    const { left, width } = cell.getBoundingClientRect()
    return [left, width].join(':')
  }).join(',')
  const closedColumns = bookingColumns()
  flushSync(() => springRow.querySelector<HTMLElement>('[data-label="Company Name"]')!.click())
  check(bookingColumns() === closedColumns, `Opening booking lines shifted columns from ${closedColumns} to ${bookingColumns()}`)
  const details = springRow.nextElementSibling?.querySelector('table')
  const [firstDetail, secondDetail] = Array.from(details?.tBodies[0]?.rows ?? [])
  check(bookingDisclosure.getAttribute('aria-expanded') === 'true' && firstDetail?.matches('.ta-expanded-detail[data-stripe="a"]') &&
    secondDetail?.matches('.ta-expanded-detail[data-stripe="b"]') && getComputedStyle(springRow).backgroundColor !== closedBackground &&
    getComputedStyle(firstDetail).backgroundColor !== getComputedStyle(secondDetail).backgroundColor,
    'Clicking a booking row must highlight it and show alternating detail stripes')
  check(details?.tHead?.rows.length === 1 && !details.tHead.querySelector('button') &&
    [...details.tHead.querySelectorAll('th')].map(label => label.textContent).join(',') ===
      'Vendor,Line Type,Revenue,Commission Rate,Commission,Payment',
    'Expanded booking details must have one unsortable header row')
  const lightDetailHeader = getComputedStyle(details.tHead).backgroundColor
  check(lightDetailHeader !== getComputedStyle(firstDetail).backgroundColor,
    'The detail header must have a distinct tint')
  click('Use dark theme')
  check(attentionChips.every((chip, index) => getComputedStyle(chip).backgroundColor === attentionColors[index] &&
    getComputedStyle(chip).color === 'rgb(255, 255, 255)'),
    'Booking next-action badges must keep their distinct fills and white text in dark mode')
  check(getComputedStyle(details.tHead).backgroundColor !== lightDetailHeader &&
    getComputedStyle(details.tHead).backgroundColor !== getComputedStyle(firstDetail).backgroundColor,
    'The detail header tint must stand out in dark mode')
  click('Use light theme')
  const detailOffsets = (row: HTMLTableRowElement) => [...row.cells].map(cell => cell.getBoundingClientRect().left).join(',')
  check(detailOffsets(details.tHead.rows[0]) === detailOffsets(firstDetail) &&
    detailOffsets(firstDetail) === detailOffsets(secondDetail), 'Expanded booking detail columns must align')
  check(firstDetail!.querySelector('[data-line-type="hotel"]')?.textContent === 'hotel' &&
    firstDetail!.cells[5].textContent?.trim() === 'Awaiting Payment',
    'Expanded booking lines must show the compact line type and derived invoice status')
  const runningRow = findButton('Ends today')!.closest('tr')!
  click('Expand lines for Ends today', runningRow)
  check([...runningRow.nextElementSibling!.querySelector('table')!.tBodies[0].rows]
    .some(row => row.cells[5].textContent === 'Not due'),
    'Expanded rows must show an unsent commission invoice as not due through the meeting end date')
  click('Collapse lines for Ends today', runningRow)
  click('Collapse lines for Spring summit', springRow)
  check(bookingColumns() === closedColumns, 'Closing booking lines shifted the parent columns')
  click('Expand lines for Spring summit', springRow)
  const reopenedDetails = springRow.nextElementSibling!.querySelector('table')!
  const bookingFrame = springRow.closest<HTMLElement>('.ta-table-frame')!
  bookingFrame.style.maxWidth = '850px'
  check(visibleResultColumns(springRow) === 'Company Name,Status,Location,Start Date,Commission,Next Action',
    'All six columns should remain visible in the narrower results container')
  bookingFrame.style.maxWidth = ''
  await fit(320)
  const detailsScroll = reopenedDetails.parentElement!
  check(detailsScroll.scrollWidth > detailsScroll.clientWidth && getComputedStyle(detailsScroll).overflowX === 'auto' &&
    getComputedStyle(reopenedDetails.tHead!).display === 'table-header-group',
    'The narrow booking detail table must scroll within the row and keep its header')
  check(visibleResultColumns(springRow) === 'Company Name,Status,Start Date,Commission,Next Action' && bookingMeetingButton.checkVisibility() &&
    actionCell('Recently ended')?.querySelector('.ta-lifecycle-label')?.checkVisibility() && !grandTotal?.checkVisibility(),
    'Mobile bookings must keep the company and meeting, status, commission, start date and next action')
  check(singleLineCells.every(cell => getComputedStyle(cell.firstElementChild!).whiteSpace === 'nowrap'),
    'Booking status and dates should stay on one line in the mobile layout')
  click('Collapse lines for Spring summit', springRow)
  check(!springRow.nextElementSibling?.matches('.ta-booking-detail'), 'The trailing booking chevron did not collapse the row')
  check(bookingSearch.checkVisibility() && bookingSearch === document.querySelector('input[type="search"]') &&
    bookingSearch.getBoundingClientRect().top >= lifecycleFilters.getBoundingClientRect().bottom,
    'Search should remain available on a second row at narrow widths')
  const narrowViewCount = lifecycleFilters.querySelectorAll('button').length
  check((narrowViewCount === 0 || findButton('All', lifecycleFilters)) && !findButton('Operating', lifecycleFilters) &&
    lifecycleFilters.textContent?.includes('|') === (narrowViewCount > 2),
    'Move shortcuts that no longer fit into Advanced and omit a stranded divider')
  click('Advanced filters')
  const bookingAdvanced = document.querySelector('[aria-label="Advanced filter options"]')!
  check(findButton('Priority Bookings', lifecycleFilters) || findButton('Priority Bookings', bookingAdvanced),
    'Priority Bookings must stay reachable at narrow widths')
  click('Operating', bookingAdvanced)
  check(hasBooking('Ends today') && !hasBooking('Pipeline prospect') &&
    findButton('Operating', bookingAdvanced)?.getAttribute('aria-pressed') === 'true', 'Overflow views must retain their one-click selection')
  click('Clear filters', bookingAdvanced)
  click('Advanced filters')
  check(!document.querySelector('dialog[open]'), 'Closed mobile navigation entered the tab order')
  click('Open navigation')
  check(document.querySelector('dialog[open]'), 'Drawer did not open')
  const mobileNav = document.querySelector('dialog[open] nav')!
  check(!mobileNav.querySelector('[aria-label="CRM"], [aria-label="Booking Lifecycle"], [aria-label="Experimental"]') &&
    ['Home', 'Commissions', 'Bookings', 'Invoices', 'Points'].every(label => mobileNav.querySelector(`[aria-label="${label}"]`)),
    'The mobile drawer must keep the main workflow and omit the three desktop links')
  click('Close navigation', document.querySelector('dialog[open]')!)
  await tick()
  check(document.activeElement?.getAttribute('aria-label') === 'Open navigation', 'Drawer did not restore focus')
  check(!document.querySelector('main select'), 'Bookings should have a single view without a view picker')
  const bookingsCreateLink = document.querySelector<HTMLAnchorElement>('header a[href="/bookings/new"]')
  check(bookingsCreateLink?.getAttribute('aria-label') === 'Create New Booking' &&
    bookingsCreateLink.querySelector('svg')?.checkVisibility(), 'Mobile header must keep the booking action available')
  await fit(320)
  check(bookingsCreateLink.innerText.trim() === 'Booking' && bookingsCreateLink.querySelector('svg path[d="M12 5v14M5 12h14"]')?.checkVisibility(),
    'A narrow header should show the plus icon and Booking label')
  await fit(1440)
  check(bookingsCreateLink.innerText.trim() === 'Create New Booking' &&
    getComputedStyle(bookingsCreateLink).backgroundColor === 'rgb(4, 120, 87)' &&
    bookingsCreateLink.querySelector('svg[aria-hidden="true"] path[d="M12 5v14M5 12h14"]')?.checkVisibility() &&
    bookingsCreateLink.nextElementSibling?.classList.contains('ta-theme-toggle') &&
    bookingsCreateLink.getBoundingClientRect().height === 44 &&
    !document.querySelector('main a[href="/bookings/new"]'),
    'The green booking action must live directly before the theme switch with no duplicate in Bookings')
  check(document.querySelectorAll('table').length === 1 && document.querySelectorAll('button').length > 0, 'The Bookings table did not render')
  check([...document.querySelectorAll('button')].filter(button => button.textContent?.trim() === 'Download CSV').length === 1, 'Bookings duplicated the CSV action')
  check(!findButton('Open navigation')?.checkVisibility(), 'Desktop showed the mobile trigger')
  const account = findButton('Open account menu')
  check(account, 'Missing Sports-style account trigger')
  account.focus()
  flushSync(() => account.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })))
  const menu = document.querySelector('#stellina-account')
  check(menu?.textContent?.includes('Build fixture') && menu.textContent.includes('System info') &&
    menu.textContent.includes('development') && menu.textContent.includes(user.email), 'Sports account fields are missing')
  check(document.activeElement?.textContent?.trim() === 'Account profile', 'The first menu action did not receive keyboard focus')
  flushSync(() => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  check(document.activeElement === account && !document.querySelector('#stellina-account'), 'Escape did not dismiss the account menu and restore focus')
  click('Open account menu')
  const profile = document.querySelector<HTMLAnchorElement>('a[href="/account"]')
  check(profile, 'Account profile is missing')
  flushSync(() => profile.click())
  await tick()
  check(document.querySelector('h1')?.textContent === 'Profile' &&
    document.querySelector('main')?.textContent?.includes('Idle timeout'), 'Account profile did not open the session details page')
  click('Open account menu')
  const signOut = document.querySelector<HTMLAnchorElement>('a[href="/sign-out"]')
  check(signOut, 'Sign-out link is missing')
  flushSync(() => signOut.click())
  await tick()
  check(signOuts === 1 && document.querySelector('h1')?.textContent === 'Sign in', 'Sign out did not close one session and return to login')

  const future = { ...data[0], id: 'future', booking_status: 'tentative' as const, line_items: [{
    ...data[0].line_items[0], id: 'future-line', payment_status: 'upcoming' as const,
    arrival_date: `${year + 2}-02-08`, depart_date: `${year + 2}-02-10`,
  }] }
  const springLine = { ...data[0].line_items[0], depart_date: `${year}-11-10` }
  const springWithThreeLines = { ...data[0], booked_at: `${year}-05-01T14:00:00Z`, line_items: [
    springLine,
    ...(['dmc', 'air'] as const).map(line_type => ({
      ...springLine, id: `spring-${line_type}`, line_type, commission_amount: '0',
    })),
  ] }
  commissionApi.listEvents = async () => [springWithThreeLines, { ...data[1], booked_at: `${year}-05-01T09:00:00Z` }, future, {
    ...future, id: 'distant-future', line_items: [{ ...future.line_items[0], id: 'distant-line', arrival_date: `${year + 4}-02-08`, depart_date: `${year + 4}-02-10` }],
  }, {
    ...future, id: 'cancelled-future', booking_status: 'cancelled', line_items: [
      { ...future.line_items[0], id: 'cancelled-line', arrival_date: `${year + 5}-02-08`, depart_date: `${year + 5}-02-10` },
    ],
  }, {
    ...future, id: 'past', line_items: [{ ...future.line_items[0], id: 'past-line', arrival_date: `${year - 1}-02-08`, depart_date: `${year - 1}-02-10` }],
  }]
  await render('/commissions', 'Period breakdown')
  commissionApi.listEvents = async () => data
  await fit(1440)
  const filterArea = document.querySelector('[aria-label="Commission filters"]')!
  const chartPanel = document.querySelector('section[aria-labelledby="commission-chart-title"]')!
  const annualSnapshot = () => document.querySelector('[aria-label$=" annual snapshot"]')!
  const snapshotAmounts = (title: string) => [...annualSnapshot().querySelectorAll(`[aria-label="${title}"] dd`)]
    .map(amount => amount.textContent).join(',')
  const breakdownPanel = document.querySelector('section[aria-labelledby="commission-breakdown-title"]')!
  const chartHeader = chartPanel.querySelector('header')!
  const breakdownHeader = breakdownPanel.querySelector('header')!
  const breakdownFrame = breakdownHeader.nextElementSibling!
  const breakdownTable = breakdownFrame.querySelector('table')!
  const plot = chartPanel.querySelector('.recharts-responsive-container')!
  check(chartHeader.textContent?.includes('Commission by End Date') && chartPanel.contains(filterArea) &&
    getComputedStyle(chartHeader).backgroundColor === 'rgb(48, 83, 94)' &&
    getComputedStyle(breakdownHeader).backgroundColor === 'rgb(48, 83, 94)' &&
    getComputedStyle(chartPanel).backgroundColor === 'rgb(255, 255, 255)' &&
    Math.abs(plot.getBoundingClientRect().width - chartPanel.clientWidth) < 2 &&
    breakdownTable.getBoundingClientRect().top === breakdownHeader.getBoundingClientRect().bottom &&
    Math.abs(breakdownTable.getBoundingClientRect().width - breakdownPanel.clientWidth) < 2 &&
    annualSnapshot().nextElementSibling === chartPanel && chartPanel.nextElementSibling === breakdownPanel &&
    [...annualSnapshot().querySelectorAll('h2')].map(heading => heading.textContent).join(',') ===
      `${year},${year + 1},${year + 2}`,
    'The default End Date chart and flush breakdown table should fill their separate teal-titled cards')
  check([...annualSnapshot().querySelectorAll('section')].every(card =>
    getComputedStyle(card).boxShadow.includes('rgb(21, 128, 61)') && getComputedStyle(card).boxShadow.includes('inset')),
    'All three commission snapshot cards should use the green inset edge')
  const snapshotCard = annualSnapshot().querySelector(`[aria-label="${year} Commission"]`)!
  const snapshotHeading = snapshotCard.querySelector('h2')!
  const snapshotRows = [...snapshotCard.querySelectorAll('dl > div')]
  check(snapshotRows.map(row => row.querySelector('dt')?.textContent).join(',') === 'Definite,Pipeline,Total' &&
    snapshotRows.every((row, index) => !index || row.getBoundingClientRect().top > snapshotRows[index - 1].getBoundingClientRect().top) &&
    snapshotHeading.getBoundingClientRect().right < snapshotRows[0].getBoundingClientRect().left &&
    parseFloat(getComputedStyle(snapshotRows[2].querySelector('dd')!).fontSize) >
      parseFloat(getComputedStyle(snapshotRows[0].querySelector('dd')!).fontSize),
    'Snapshot cards should show the year on the left and emphasize Total among the stacked amounts on the right')
  const icon = filterArea.querySelector('[data-quick-filter-icon]')
  check(icon?.getAttribute('aria-hidden') === 'true' && !icon.hasAttribute('tabindex'), 'FUX-FLT-003: the leading funnel must be decorative')
  check([...filterArea.querySelectorAll('button.ta-chip')].map(chip => chip.textContent).join(',') === 'Tracked,Paid,Invoiced,In Pipeline' &&
    findButton('Tracked', filterArea)?.getAttribute('aria-pressed') === 'true',
    'Tracked should be selected first and the empty Booked shortcut should be hidden')
  const yearControl = filterArea.querySelector<HTMLDetailsElement>('.ta-multi-quick')!
  check(yearControl?.checkVisibility() && yearControl.previousElementSibling?.textContent === '|' &&
    yearControl.previousElementSibling.getAttribute('aria-hidden') === 'true' &&
    yearControl.parentElement?.previousElementSibling?.getAttribute('aria-label') === 'Filters in bar',
    'Year should appear after the quick filters and decorative divider on desktop')
  check(checkedOptions(yearControl) === expectedYears &&
    yearControl.querySelector('summary strong')?.textContent === `${year}, ${year + 2}, ${year + 4}`,
    'The year dropdown must check and display the exact default years')
  check([...yearControl.querySelectorAll('label')].map(node => node.textContent?.trim()).join(',') ===
    `${year - 1},${year},${year + 2},${year + 4},${year + 5}`,
    'Year should offer only individual years in chronological order')
  const periodLabels = () => [...document.querySelectorAll('tbody > tr > [data-label="Period"]')]
    .map(cell => cell.firstChild?.textContent).join(',')
  check(document.querySelector<HTMLSelectElement>('[aria-label="Chart grouping controls"] label:nth-child(2) select')?.value === 'year' &&
    periodLabels() === `${year},${year + 2},${year + 4}`, 'Default annual periods must include only the current year and populated future years')
  yearControl.querySelector('summary')?.click()
  const toggleYear = (label: string) => flushSync(() => [...yearControl.querySelectorAll('label')]
    .find(option => option.textContent === label)?.querySelector('input')?.click())
  toggleYear(String(year + 2))
  await tick()
  check(periodLabels() === `${year},${year + 4}` && ![...document.querySelectorAll('.recharts-xAxis .recharts-cartesian-axis-tick-value')]
    .some(tickLabel => tickLabel.textContent === String(year + 2)), 'Unchecking an individual future year must update both the chart and table')
  toggleYear(String(year + 4))
  await tick()
  const groupingControl = () => document.querySelector<HTMLSelectElement>('[aria-label="Chart grouping controls"] label:nth-child(2) select')?.value
  check(groupingControl() === 'quarter' && periodLabels() === [1, 2, 3, 4].map(quarter => `${year}-Q${quarter}`).join(','),
    'Narrowing the selection to one year must group both the chart and breakdown by quarter')
  select('Period', 'year')
  check(groupingControl() === 'year' && periodLabels() === String(year), 'A single year must still allow manual annual grouping')
  if (!yearControl.open) yearControl.querySelector('summary')?.click()
  toggleYear(String(year + 2))
  check(groupingControl() === 'year', 'Adding a year should keep the manual grouping')
  toggleYear(String(year + 2))
  check(groupingControl() === 'quarter', 'Narrowing to one year again should restore quarterly grouping')
  toggleYear(String(year + 2))
  select('Period', 'year')
  const pipelineRow = [...document.querySelectorAll('tbody > tr')].find(row => row.querySelector('[data-label="Period"]')?.firstChild?.textContent === String(year + 2))
  check(pipelineRow?.querySelector('[data-label="Tentative"]')?.textContent === '$1,250' &&
    pipelineRow.querySelector('[data-label="Other"]')?.textContent === '—', 'Pipeline and Other double-counted a tentative commission')
  click('Advanced filters', filterArea)
  const advanced = filterArea.querySelector('[aria-label="Advanced filter options"]')!
  check([...advanced.querySelectorAll('summary > span')].map(node => node.textContent).join(',') === 'Deal Stage,Line Type',
    'Advanced should contain Deal Stage and Line Type on desktop')
  check(advanced.textContent?.includes('On Hold'), 'Deal Stage omitted individual statuses')
  click('Clear filters', advanced)
  check(checkedOptions(yearControl) === expectedYears, 'Clear did not restore the exact default years')
  click('Advanced filters', filterArea)
  const legend = () => [...document.querySelectorAll<HTMLElement>('.recharts-legend-item-text')]
  for (let i = 0; i < 20 && legend().length === 0; i++) await tick()
  check(legend().map(node => node.textContent).join(',') === 'Paid,Invoiced,Tentative',
    'Chart legend must keep the stack order and omit stages without plotted data')
  check(!filterArea.querySelector('.ta-chip-swatches') && legend().every(item => item.style.color),
    'Chart categories should keep their colors while filter controls use a common selection style')
  click('Paid', filterArea)
  await tick()
  check(legend().map(node => node.textContent).join(',') === 'Paid' && periodLabels() === `${year},${year + 2},${year + 4}`,
    'Paid must replace the combined view and preserve the selected years')
  click('Paid', filterArea)
  check(findButton('Paid', filterArea)?.getAttribute('aria-pressed') === 'true', 'Clicking the same stage must keep it selected')
  click('In Pipeline', filterArea)
  await tick()
  check(legend().map(node => node.textContent).join(',') === 'Tentative' &&
    findButton('In Pipeline', filterArea)?.getAttribute('aria-pressed') === 'true', 'In Pipeline should isolate the pipeline stages')
  click('Tracked', filterArea)
  await fit(320)
  const periodRow = document.querySelector<HTMLTableRowElement>('.ta-expandable-row')!
  const expander = periodRow.querySelector<HTMLButtonElement>('.ta-row-toggle')!
  const collapsedColor = getComputedStyle(periodRow).backgroundColor
  flushSync(() => periodRow.querySelector<HTMLElement>('[data-label="Total"]')!.click())
  check(expander.getAttribute('aria-expanded') === 'true' && periodRow.nextElementSibling?.querySelector('[data-line-type="hotel"]') &&
    getComputedStyle(periodRow).backgroundColor !== collapsedColor, 'Clicking a period amount did not open and highlight the whole row')
  const firstExpandedBooking = () => periodRow.nextElementSibling?.querySelector('[data-label="Booking"] button')?.textContent
  check(firstExpandedBooking() === 'Fall summit', 'Expanded bookings must sort by End Date by default')
  select('Group Bookings By', 'start_date')
  check(firstExpandedBooking() === 'Spring summit', 'Expanded bookings must re-sort by Start Date')
  select('Group Bookings By', 'booked_at')
  check(firstExpandedBooking() === 'Fall summit', 'Expanded bookings must sort by booking time within the same day')
  select('Group Bookings By', 'start_date')
  check(firstExpandedBooking() === 'Spring summit', 'Returning to Start Date must restore chronological detail order')
  function checkPeriodStripes() {
    const first = periodRow.nextElementSibling
    const second = first?.nextElementSibling
    const third = second?.nextElementSibling
    check(first?.matches('.ta-expanded-detail') && second?.matches('.ta-expanded-detail') && third?.matches('.ta-expanded-detail'),
      'The expanded period should have three detail rows')
    const [headingColor, firstColor, secondColor, thirdColor] = [periodRow, first!, second!, third!].map(row => getComputedStyle(row).backgroundColor)
    check(firstColor === thirdColor && firstColor !== secondColor && headingColor !== firstColor && headingColor !== secondColor,
      'Detail rows should alternate two shades distinct from the period heading')
  }
  checkPeriodStripes()
  const lightRowColor = getComputedStyle(periodRow).backgroundColor
  const themeKey = 'unoventi.stellina.theme'
  const darkButton = findButton('Use dark theme')!
  check(darkButton.querySelector('svg path')?.getAttribute('d') === 'M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z', 'Theme button must use the Sports moon icon')
  click('Use dark theme')
  check(document.documentElement.classList.contains('dark') && localStorage.getItem(themeKey) === 'dark' &&
    findButton('Use light theme')?.querySelector('svg circle')?.getAttribute('r') === '4' &&
    getComputedStyle(periodRow).backgroundColor !== lightRowColor, 'Sports theme toggle did not persist or recolor the expanded row')
  checkPeriodStripes()
  click('Use light theme')
  check(!document.documentElement.classList.contains('dark') && localStorage.getItem(themeKey) === 'light', 'Light theme did not restore')
  flushSync(() => expander.click())
  check(expander.getAttribute('aria-expanded') === 'false' && !periodRow.nextElementSibling?.matches('.ta-expanded-detail'),
    'The trailing chevron did not collapse the period')
  await fit(320)
  click('Advanced filters', filterArea)
  const mobileYearControl = filterArea.querySelector('[aria-label="Advanced filter options"] .ta-multi')
  check(mobileYearControl && checkedOptions(mobileYearControl) === expectedYears &&
    Boolean(filterArea.querySelector('[data-quick-filter-icon]')?.checkVisibility()), 'Narrow layout did not preserve Year in Advanced and keep the funnel visible')
  click('Advanced filters', filterArea)
  const footer = document.querySelector('[aria-label="Chart grouping controls"]')
  const chart = document.querySelector('.recharts-wrapper')
  check(footer && chart && Boolean(chart.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING),
    'Chart grouping controls must follow the chart')
  const measure = footer.querySelector<HTMLSelectElement>('label:last-child select')
  check(measure?.value === 'commission' &&
    [...measure.options].map(option => option.textContent).join(',') === 'Commission,Total Contract Value,Commissionable Revenue',
    'The dollar control should offer the three chart measures and default to Commission')
  click('Period', document.querySelector('table')!)
  check(document.querySelector('th[aria-sort=descending]')?.textContent?.trim() === 'Period', 'Commission period did not sort via its header')
  check(periodLabels() === `${year + 4},${year + 2},${year}`, 'Commission years did not sort chronologically')
  select('Period', 'quarter')
  const firstPeriod = document.querySelector('tbody th')?.textContent
  check(firstPeriod?.includes(`${year + 4}-Q4`), 'Manual quarter view did not preserve chronological sorting')
  const estimatedBooking = { ...data[0], id: 'estimate-only', meeting_name: 'Estimate-only retreat', booking_status: 'prospect' as const,
    booked_at: null, created_at: `${year}-06-01T12:00:00Z`, arrival_date: `${year + 1}-11-29`, depart_date: `${year + 1}-12-02`, estimated_commission: '3000', line_items: [] }
  commissionApi.listEvents = async () => [estimatedBooking, {
    ...estimatedBooking, id: 'estimate-and-actual', meeting_name: 'Retreat with actual commission', estimated_commission: '9500',
    line_items: [{ ...data[0].line_items[0], id: 'actual-commission', arrival_date: estimatedBooking.arrival_date,
      depart_date: estimatedBooking.depart_date, payment_status: 'upcoming', commission_amount: '1800',
      total_contract_value: '17000' }],
  }]
  await render('/commissions?test=estimate', '$4,800')
  check(snapshotAmounts(`${year + 1} Commission`) === '$0,$4,800,$4,800',
    'Pipeline estimates and actual amounts must count in the meeting year')
  const forecastTotal = () => document.querySelector('tfoot [data-label="Prospect"]')?.textContent
  check(forecastTotal() === '$4,800' && legend().some(node => node.textContent === 'Prospect'),
    'A prospect estimate should chart and roll up under Prospect only when there is no actual commission')
  click(`Expand ${year + 1}`)
  const estimateDetail = findButton('Estimate-only retreat')?.closest('tr')
  check(estimateDetail?.textContent?.includes('Estimate') && estimateDetail.querySelector('[data-label="Prospect"]')?.textContent === '$3,000' &&
    findButton('Retreat with actual commission')?.closest('tr')?.querySelector('[data-label="Prospect"]')?.textContent === '$1,800',
    'The breakdown should label estimates and report actual commission without double counting')
  const checkMeasure = (label: string, expected: string) => {
    const detail = findButton('Retreat with actual commission')?.closest('tr')
    check(document.querySelector('#commission-chart-title')?.textContent?.startsWith(`${label} by`) &&
      legend().some(node => node.textContent === 'Prospect') &&
      annualSnapshot().getAttribute('aria-label') === `${label} annual snapshot` &&
      snapshotAmounts(`${year + 1} Commission`) === `$0,${expected},${expected}` &&
      forecastTotal() === expected && detail?.querySelector('[data-label="Prospect"]')?.textContent === expected &&
      !findButton('Estimate-only retreat'), `${label} must drive the chart, cards, breakdown and expanded detail without commission estimates`)
  }
  select('Page measure', 'contractValue')
  await tick()
  checkMeasure('Total Contract Value', '$17,000')
  select('Page measure', 'revenue')
  await tick()
  checkMeasure('Commissionable Revenue', '$12,500')
  select('Page measure', 'commission')
  check(forecastTotal() === '$4,800' && findButton('Estimate-only retreat'), 'Switching back to Commission must restore commission estimates')
  select('Period', 'quarter')
  for (const [value, label, expected] of [
    ['commission', 'Commission', '$4,800'],
    ['contractValue', 'Total Contract Value', '$17,000'],
    ['revenue', 'Commissionable Revenue', '$12,500'],
  ]) {
    select('Page measure', value)
    await tick()
    const heading = document.querySelector('#commission-chart-title')?.textContent
    check(heading?.startsWith(`${label} by`) && heading.endsWith('/ Quarter') &&
      snapshotAmounts(`${year + 1} Commission`) === `$0,${expected},${expected}` && forecastTotal() === expected,
      `${label} should use the same measure in the chart, snapshots, and quarterly breakdown`)
  }
  select('Page measure', 'commission')
  select('Group Bookings By', 'paid_date')
  check(!legend().some(node => node.textContent === 'Prospect'), 'Planning estimates should not appear under paid dates')
  await fit(1440)
  commissionApi.listEvents = async () => [year + 2, year + 3, year + 4].map((meetingYear, index) => ({
    ...estimatedBooking, id: `future-pipeline-${meetingYear}`, meeting_name: `Future pipeline ${meetingYear}`,
    created_at: `${index === 2 ? year - 1 : year}-06-01T12:00:00Z`,
    arrival_date: `${meetingYear}-02-12`, depart_date: `${meetingYear}-02-14`,
    estimated_commission: String(1000 * (index + 1)),
  }))
  await render('/commissions?test=future-pipeline-commission', 'Period breakdown')
  check(snapshotAmounts(`${year} Commission`) === '$0,$0,$0' && snapshotAmounts(`${year + 1} Commission`) === '$0,$0,$0' &&
    snapshotAmounts(`${year + 2} Commission`) === '$0,$1,000,$1,000',
    'Snapshots must include pipeline in the second future year and stop there')
  const stackStages = [
    ['Prospect', 'prospect', 'upcoming'], ['Tentative', 'tentative', 'upcoming'], ['Booked', 'definite', 'upcoming'],
    ['Invoiced', 'definite', 'invoiced'], ['Paid', 'definite', 'paid'],
  ] as const
  commissionApi.listEvents = async () => [year, year + 1].flatMap(y => stackStages.map(([stage, booking_status, payment_status], index) => ({
    ...data[0], id: `stack-${y}-${index}`, meeting_name: `Stack ${stage}`, booking_status,
    depart_date: `${y}-02-14`,
    line_items: [{ ...data[0].line_items[0], id: `stack-line-${y}-${index}`, arrival_date: `${y}-02-12`,
      depart_date: index === 0 ? null : `${y}-02-14`, payment_status }],
  })))
  const matchMedia = window.matchMedia.bind(window)
  window.matchMedia = query => {
    const result = matchMedia(query)
    if (query === '(prefers-reduced-motion: reduce)') Object.defineProperty(result, 'matches', { value: true })
    return result
  }
  try {
    await render('/commissions?test=stack-order', '$12,500')
  } finally {
    window.matchMedia = matchMedia
  }
  const expectedStack = 'Paid,Invoiced,Booked,Tentative,Prospect'
  const stackedBars = () => [...document.querySelectorAll<SVGPathElement>('.recharts-bar-rectangle path')]
    .map(path => ({ color: getComputedStyle(path).fill, bounds: path.getBoundingClientRect() }))
    .filter(({ bounds }) => bounds.height > 1)
  for (let i = 0; i < 35 && stackedBars().length < 10; i++) await tick()
  const plotted = legend()
  check(plotted.map(item => item.textContent).join(',') === expectedStack, 'The legend must list all five stages in stack order')
  const bars = stackedBars()
  const xPositions = [...new Set(bars.map(({ bounds }) => Math.round(bounds.x)))];
  const stackOrders = xPositions.map(x => bars.filter(({ bounds }) => Math.round(bounds.x) === x)
    .sort((a, b) => b.bounds.y - a.bounds.y).map(bar => plotted.find(item => item.style.color === bar.color)?.textContent ?? bar.color)
    .join(','))
  check(stackOrders.length === 2 && stackOrders.every(order => order === expectedStack),
    `Each period bar must stack the five stages from Paid to Prospect. Found: ${stackOrders.join(' | ')}`)
  check(snapshotAmounts(`${year} Commission`) === '$3,750,$2,500,$6,250' &&
    snapshotAmounts(`${year + 1} Commission`) === '$3,750,$2,500,$6,250' &&
    snapshotAmounts(`${year + 2} Commission`) === '$0,$0,$0',
    'Commission snapshots must use meeting end dates and separate Definite, Pipeline, and Total')
  click('Paid', document.querySelector('[aria-label="Commission filters"]')!)
  check(snapshotAmounts(`${year + 1} Commission`) === '$3,750,$2,500,$6,250', 'Chart filters must leave the annual snapshot totals intact')
  click('Tracked', document.querySelector('[aria-label="Commission filters"]')!)
  const breakdown = document.querySelector('table')!
  check([...breakdown.querySelectorAll('thead th button')].map(header => header.textContent).join(',') === `Period,${expectedStack},Other,Total` &&
    [...breakdown.querySelectorAll('tbody tr, tfoot tr')].every(row => [...row.querySelectorAll('td[data-label]')]
      .map(cell => cell.getAttribute('data-label')).join(',') === `${expectedStack},Other,Total`),
    'The breakdown header, period rows and footer must use the same stage order as the chart')
  const checkCommissionColors = () => {
    const stages = expectedStack.split(',')
    const periodAmounts = stages.map(stage => breakdown.querySelector<HTMLElement>(`tfoot [data-label="${stage}"] span`)!)
    const snapshot = annualSnapshot().querySelector(`[aria-label="${year} Commission"]`)!
    const amounts = [...snapshot.querySelectorAll('dd')]
    const colors = periodAmounts.map(amount => getComputedStyle(amount).color)
    check(new Set(colors).size === stages.length &&
      periodAmounts.every((amount, index) => amount.style.color.startsWith('color-mix') && legend()[index]?.style.color),
      'Period amounts should use distinct colors for chart stages')
    check(amounts.map(amount => getComputedStyle(amount).color).join('|') === [colors[2], colors[3], colors[0]].join('|'),
      'Definite, Pipeline, and Total must use Booked, Tentative, and Paid colors')
    check([...snapshot.querySelectorAll('dt')].every(label => !label.hasAttribute('style')) &&
      [...breakdown.querySelectorAll('thead th button')].every(label => !label.hasAttribute('style')),
      'Snapshot and period labels must stay neutral')
    return colors.join('|')
  }
  const lightAmountColors = checkCommissionColors()
  click('Use dark theme')
  check(checkCommissionColors() !== lightAmountColors, 'Dollar colors should adapt for readability in dark mode')
  click('Use light theme')
  commissionApi.listEvents = async () => [{
    ...data[0], arrival_date: dateInDays(-40), depart_date: dateInDays(-35), line_items: [{
      ...data[0].line_items[0], resort_hotel: 'Fixture hotel', company_name: 'Fixture hotel vendor',
      payment_status: 'upcoming', invoice_sent_date: null,
    }, {
      ...data[0].line_items[0], id: 'paid-invoice', resort_hotel: 'Paid fixture hotel',
      payment_status: 'paid', invoice_sent_date: dateInDays(-38), paid_date: dateInDays(-34),
    }],
  }, {
    ...data[1], arrival_date: dateInDays(-40), depart_date: dateInDays(-35), line_items: [{
      ...data[1].line_items[0], payment_status: 'pending_booking', invoice_sent_date: null, line_type: 'dmc',
      company_name: 'Fixture DMC', resort_hotel: 'Fixture property',
    }],
  }, {
    ...data[1], id: 'early-invoice', meeting_name: 'Future meeting with invoice', arrival_date: dateInDays(14), depart_date: dateInDays(15),
    line_items: [{ ...data[1].line_items[0], id: 'early-line', payment_status: 'invoiced', invoice_sent_date: dateInDays(-5) }],
  }]
  commissionApi.listLineItemNotes = async id => id === 'spring-line' ? [{
    id: 'invoice-note', parent_type: 'line_item', parent_id: id, body: 'Invoice follow-up',
    author_id: null, author_name: null, created_at: `${year}-03-08T12:00:00Z`,
  }] : []
  await render('/invoices', 'Future meeting with invoice')
  await tick()
  const invoiceTotals = [...document.querySelectorAll('[aria-label="Outstanding invoice totals across all bookings"] > div')]
  check(invoiceTotals.length === 3 && invoiceTotals.every(card =>
    getComputedStyle(card).boxShadow.includes('rgb(180, 83, 9)') && getComputedStyle(card).boxShadow.includes('inset')),
    'Outstanding invoice summaries should use the same orange inset edge as Awaiting Payment on Home')
  const invoiceFilters = document.querySelector('[aria-label="Invoice filters"]')!
  const invoiceRows = () => [...document.querySelectorAll('tbody > tr')]
  check([...invoiceFilters.querySelectorAll('button.ta-chip')].map(chip => chip.textContent).join(',') === 'All,Priority Invoices,Needs Invoice,Awaiting Payment,Paid Invoices' &&
    findButton('All', invoiceFilters)?.getAttribute('aria-pressed') === 'false' &&
    findButton('Priority Invoices', invoiceFilters)?.getAttribute('aria-pressed') === 'true' &&
    invoiceRows().length === 3 && invoiceRows().some(row => row.querySelector('[data-label="Age"]')?.textContent?.trim() === '5 days'),
    'Invoice Tracker must default to Awaiting Payment and Needs Invoice')
  const invoiceChip = (name: string) => invoiceRows().find(row => row.textContent?.includes(name))
    ?.querySelector('[data-label="Invoice Status"] .ta-lifecycle-label[data-exception]')
  check(invoiceChip('Future meeting with invoice')?.textContent === 'Awaiting Payment' &&
    invoiceChip('Spring summit')?.textContent === 'Needs Invoice',
    'Invoice rows must show their labeled exceptions')
  check(!findButton('Awaiting Invoice', invoiceFilters), 'Invoice Tracker must use the established lifecycle names')
  click('Awaiting Payment', invoiceFilters)
  check(invoiceRows().length === 1 && invoiceRows()[0].textContent?.includes('Future meeting with invoice'),
    'Awaiting Payment must replace the combined invoice view')
  click('Paid Invoices', invoiceFilters)
  check(invoiceRows().length === 1 && invoiceRows()[0].querySelector('[data-label="Invoice Status"]')?.textContent === 'Paid' &&
    invoiceRows()[0].textContent?.includes('Paid fixture hotel'), 'Paid Invoices must replace the current view with only paid rows')
  click('Priority Invoices', invoiceFilters)
  click('Advanced filters', invoiceFilters)
  const invoiceLifecycle = invoiceFilters.querySelector('details')!
  flushSync(() => invoiceLifecycle.querySelector('summary')!.click())
  const completedInvoice = [...invoiceLifecycle.querySelectorAll('label')].find(label => label.textContent === 'Paid')
  flushSync(() => completedInvoice?.querySelector('input')?.click())
  check(invoiceRows().some(row => row.textContent?.includes('Paid fixture hotel') &&
    row.querySelector('[data-label="Age"]')?.textContent === '—' &&
    row.querySelector('[data-label="Invoice Status"] [data-pill]')?.textContent === 'Paid'),
    'Paid invoices must show their status in the dedicated column')
  click('Advanced filters', invoiceFilters)
  click('Needs Invoice', invoiceFilters)
  check(invoiceRows().length === 2 && invoiceRows().every(row => row.querySelector('[data-label="Age"]')?.textContent === '—'),
    'Needs Invoice must show only unbilled lines')
  check(invoiceRows().every(row => row.querySelector('[data-label="Date invoiced"]')?.textContent === '—'),
    'Missing invoice dates must show a dash')
  await tick()
  commissionApi.listEvents = async () => data
  commissionApi.listLineItemNotes = async () => []
  check([...document.querySelectorAll('thead th')].map(cell => cell.textContent?.trim()).join(',') ===
    'Who owes you,Meeting,Invoice Status,Meeting end date,Date invoiced,Age,Amount,Notes', 'Invoice columns are out of order')
  check(document.querySelector('tbody [data-label="Who owes you"] .font-semibold')?.textContent?.trim() === 'Fixture hotel' &&
    document.querySelector('tbody [data-label="Meeting"]')?.textContent?.trim() === 'Spring summit',
    'The hotel payer and meeting cells must show the primary names')
  const meetingLink = document.querySelector<HTMLAnchorElement>('tbody [data-label="Meeting"] a[href="/commissions/spring"]')
  check(meetingLink?.getAttribute('target') === '_blank', 'Invoice meeting links must open in a new tab')
  const payerLink = meetingLink.closest('tr')?.querySelector<HTMLAnchorElement>('[data-label="Who owes you"] a')
  check(payerLink?.href === meetingLink.href && payerLink?.target === '_blank' &&
    payerLink?.textContent === 'Fixture hotel', 'The payer name must link to the same booking in a new tab')
  const dmcPayer = [...document.querySelectorAll('tbody [data-label="Who owes you"]')]
    .find(cell => cell.firstElementChild?.textContent === 'Fixture DMC')
  const [payerName, payerProperty] = dmcPayer?.children ?? []
  check(payerName?.textContent === 'Fixture DMC' && payerProperty?.textContent === 'Fixture property' &&
    Number.parseFloat(getComputedStyle(payerProperty).fontSize) < Number.parseFloat(getComputedStyle(payerName).fontSize) &&
    payerProperty.getBoundingClientRect().top >= payerName.getBoundingClientRect().bottom,
    'A distinct property must appear below its payer in smaller type')
  await fit(320)
  click('Amount')
  check(document.querySelector('th[aria-sort=ascending]')?.textContent?.trim() === 'Amount', 'Invoice sorting is missing')
  check(visibleResultColumns(invoiceRows()[0]) === 'Who owes you,Meeting,Invoice Status,Amount' && payerLink?.checkVisibility() &&
    meetingLink.checkVisibility(), 'Mobile invoices must retain both booking links, status and amount')
  await fit(1440)
  check(document.querySelector('th[aria-sort=ascending]')?.textContent?.trim() === 'Amount' &&
    visibleResultColumns(invoiceRows()[0]).includes('Date invoiced'), 'Widening invoices must restore detail and preserve sort')
  const noteCells = () => [...document.querySelectorAll('tbody [data-label="Notes"]')]
  check(noteCells().some(cell => cell.textContent === '—' && !cell.querySelector('button')),
    'Invoices without notes must show a dash')
  async function checkNotesDialog(text: string) {
    check(!document.querySelector('tbody')?.textContent?.includes(text), 'The full note must stay out of the table')
    const notesButton = findButton('View 1 note')
    check(notesButton?.querySelector('svg') && notesButton.textContent === '1', 'The tracker should use the shared comment icon and count')
    click('View 1 note')
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')
    check(dialog?.textContent?.includes(text), 'The notes dialog did not show the full note')
    const drawer = dialog!.getBoundingClientRect()
    const drawerStyle = getComputedStyle(dialog!)
    check(drawer.top === 0 && drawer.right >= document.documentElement.clientWidth && drawer.right <= window.innerWidth &&
      drawer.bottom === window.innerHeight,
      `Tracker notes should open in a full-height right drawer (${drawer.top}, ${drawer.right}, ${drawer.bottom}; viewport ${document.documentElement.clientWidth}–${window.innerWidth} × ${window.innerHeight}, position ${drawerStyle.position}, top ${drawerStyle.top}, margin ${drawerStyle.marginTop})`)
    click('Close notes', dialog!)
    await tick()
    check(!document.querySelector('dialog[open]'), 'The notes dialog did not close')
  }
  await checkNotesDialog('Invoice follow-up')
  const editTrackerSearch = (field: HTMLInputElement, value: string) => flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const invoiceSearch = invoiceFilters.querySelector<HTMLInputElement>('input[aria-label="Search invoices"]')!
  const invoiceSearchWidth = invoiceSearch.parentElement!.getBoundingClientRect().width
  flushSync(() => invoiceSearch.focus())
  await tick()
  check(invoiceSearch.parentElement!.getBoundingClientRect().width === invoiceSearchWidth * 2,
    'Invoice search must expand on focus like Bookings')
  editTrackerSearch(invoiceSearch, 'Spring summit')
  check(findButton('All', invoiceFilters)?.getAttribute('aria-pressed') === 'true' &&
    invoiceRows().length === 2 && findButton('Awaiting Payment', invoiceFilters)?.checkVisibility(),
    'Invoice search must include paid matches and keep shortcuts while typing')
  flushSync(() => invoiceSearch.blur())
  await tick()
  click('Paid Invoices', invoiceFilters)
  check(invoiceRows().length === 1 && invoiceRows()[0].textContent?.includes('Paid fixture hotel') &&
    invoiceSearch.value === 'Spring summit', 'Changing invoice views must narrow the current search')
  click('All', invoiceFilters)
  check(invoiceRows().length === 2 && invoiceSearch.value === 'Spring summit', 'All must keep the invoice search text')

  const setText = (field: HTMLInputElement | HTMLTextAreaElement, text: string) => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!
    field.focus()
    flushSync(() => { setter.call(field, text); field.dispatchEvent(new Event('input', { bubbles: true })) })
    flushSync(() => field.blur())
  }
  const listEventNotesBeforePoints = commissionApi.listEventNotes
  const addEventNoteBeforePoints = commissionApi.addEventNote
  const trackerBookingThread: CommissionNote[] = [{
    id: 'migrated-booking-points-note', parent_type: 'event', parent_id: 'spring', body: 'Double rewards offered',
    author_id: null, author_name: null, created_at: today.toISOString(),
  }]
  commissionApi.listEventNotes = async id => id === 'spring' ? [...trackerBookingThread] : []
  commissionApi.addEventNote = async (id, body) => {
    check(id === 'spring', 'An unlinked points row must write comments to the booking')
    const note = { ...trackerBookingThread[0], id: 'tracker-booking-comment', body }
    trackerBookingThread.push(note)
    return note
  }
  await render('/points', 'Spring summit')
  check(document.querySelector('thead')?.textContent?.includes('Meeting End') &&
    !document.querySelector('thead')?.textContent?.includes('Start Date'), 'Points must show only Meeting End')
  await tick()
  click('Notes for Spring summit (1)')
  const bookingComments = document.querySelector('dialog[open]')
  const trackedNoteInput = bookingComments?.querySelector('textarea')
  check(bookingComments?.textContent?.includes('Double rewards offered') && trackedNoteInput,
    'The tracker should show migrated comments in the booking thread')
  setText(trackedNoteInput, 'Updated from Points Tracker')
  click('Add note', bookingComments)
  await tick()
  check(trackerBookingThread.length === 2 && bookingComments.textContent?.includes('Updated from Points Tracker'),
    'Adding a tracker comment should update the booking thread')
  click('Close notes', bookingComments)
  check(document.querySelector('tbody [data-label="Hotel Flag"]')?.textContent === 'Marriott', 'The tracker did not normalize Marriot Bonvoy')
  const negotiatingHotel = findButton('Negotiating hotel')?.closest('tr')
  check(negotiatingHotel?.querySelector('[data-label="Hotel Flag"]')?.textContent === 'Hyatt' &&
    negotiatingHotel.querySelector('[data-label="Number of Points"]')?.textContent === 'In negotiations' &&
    findButton('Undetermined hotel')?.closest('tr')?.querySelector('[data-label="Number of Points"]')?.textContent === 'To be determined' &&
    !findButton('Unavailable hotel'),
    'The tracker should use the hotel flag and points status and omit hotels with no points available')
  const priorListLineNotes = commissionApi.listLineItemNotes
  const priorAddLineNote = commissionApi.addLineItemNote
  let trackerComment: CommissionNote = {
    id: 'existing-tracker-note', parent_type: 'line_item', parent_id: 'negotiating-line', body: 'Existing hotel points comment',
    author_id: null, author_name: 'Fixture Admin', created_at: today.toISOString(),
  }
  commissionApi.listLineItemNotes = async line => line === 'negotiating-line' ? [trackerComment] : []
  commissionApi.addLineItemNote = async (line, body) => {
    check(line === 'negotiating-line', 'The tracker must write to the hotel thread')
    trackerComment = { id: 'tracker-hotel-note', parent_type: 'line_item', parent_id: line, body,
      author_id: null, author_name: 'Fixture Admin', created_at: today.toISOString() }
    return trackerComment
  }
  await render('/points?test=hotel-comments', 'Negotiating hotel')
  await tick()
  const countedNotes = findButton('Notes for Negotiating property (1)')
  check(countedNotes?.querySelector('svg') && countedNotes.textContent === '1',
    'The Points Tracker should use the comment bubble and badge for real hotel comments')
  click('Notes for Negotiating property (1)')
  await tick()
  const trackerComments = document.querySelector('dialog[open]')
  const trackerComposer = trackerComments?.querySelector('textarea')
  check(trackerComments && trackerComposer, 'A hotel should support points comments before there is an award amount')
  setText(trackerComposer, 'Confirm the hotel offer.')
  click('Add note', trackerComments)
  await tick()
  check(trackerComments.textContent?.includes('Confirm the hotel offer.'), 'The tracker should reload the saved hotel comment')
  click('Close notes', trackerComments)
  commissionApi.listLineItemNotes = priorListLineNotes
  commissionApi.addLineItemNote = priorAddLineNote
  check(!document.querySelector('tbody')?.textContent?.includes('Fall summit'), 'Points showed received rows by default')
  const statusFor = (booking: string) => [...document.querySelectorAll('tbody tr')]
    .find(row => findButton(booking, row))?.querySelector('[data-label="Status"] [data-pill]')?.textContent
  check(statusFor('Spring summit') === 'Outstanding' && statusFor('Meeting ends today') === 'Pending' &&
    statusFor('Undated meeting') === 'Pending', 'Unreceived points were not classified by their meeting end date')
  await fit(1440)
  const pointsFilters = document.querySelector('[aria-label="Points filters"]')!
  check([...pointsFilters.querySelectorAll('button.ta-chip')].map(chip => chip.textContent).join(',') === 'All,Open Points,Outstanding,Pending,Received' &&
    findButton('All', pointsFilters)?.getAttribute('aria-pressed') === 'false' &&
    findButton('Open Points', pointsFilters)?.getAttribute('aria-pressed') === 'true', 'Open Points must be the default view and lead the shortcuts')
  click('Outstanding', pointsFilters)
  check(statusFor('Spring summit') === 'Outstanding' && !statusFor('Meeting ends today'), 'Outstanding must replace the Open Points selection')
  click('Pending', pointsFilters)
  check(!statusFor('Spring summit') && statusFor('Meeting ends today') === 'Pending', 'Pending must replace the Outstanding selection')
  click('Received', pointsFilters)
  check(!statusFor('Meeting ends today') && statusFor('Fall summit') === 'Received', 'Received must show only received points')
  check(findButton('Fall summit')?.closest('tr')?.querySelector('time')?.dateTime === '2026-01-15',
    'The tracker should show the receipt date below the Received status')
  click('Open Points', pointsFilters)
  const pointsSearch = pointsFilters.querySelector<HTMLInputElement>('input[aria-label="Search points"]')!
  flushSync(() => pointsSearch.focus())
  editTrackerSearch(pointsSearch, 'summit')
  check(findButton('All', pointsFilters)?.getAttribute('aria-pressed') === 'true' &&
    statusFor('Fall summit') === 'Received' && statusFor('Spring summit') === 'Outstanding' &&
    !statusFor('Meeting ends today') && findButton('Pending', pointsFilters)?.checkVisibility(),
    'Points search must include received matches and keep shortcuts while typing')
  flushSync(() => pointsSearch.blur())
  await tick()
  click('Received', pointsFilters)
  check(pointsSearch.value === 'summit' && !statusFor('Spring summit') && statusFor('Fall summit') === 'Received',
    'Received must filter within the points search')
  click('Advanced filters', pointsFilters)
  click('Clear filters', pointsFilters)
  check(!pointsSearch.value && findButton('Open Points', pointsFilters)?.getAttribute('aria-pressed') === 'true',
    'Clear filters must restore Open Points and clear the search')
  const pointsAdvanced = pointsFilters.querySelector('[aria-label="Advanced filter options"]')!
  const pointsStatus = [...pointsAdvanced.querySelectorAll('details')].find(control => control.querySelector('summary span')?.textContent === 'Points Status')!
  flushSync(() => pointsStatus.querySelector('summary')!.click())
  const receivedOption = [...pointsStatus.querySelectorAll('label')].find(label => label.textContent === 'Received')
  flushSync(() => receivedOption?.querySelector('input')?.click())
  check(statusFor('Fall summit') === 'Received', 'Received should take precedence over the end date')
  const pointPills = [...document.querySelectorAll('[data-label="Status"] [data-pill]')]
  check(pointPills.length > 0 && new Set(pointPills.map(pill => getComputedStyle(pill, '::before').backgroundColor)).size === 3,
    'Points statuses must use distinct dot colors')
  const emptyPointNotes = findButton('Fall summit')?.closest('tr')?.querySelector('[data-label="Notes"]')
  check(emptyPointNotes?.querySelector('button[data-empty]'), 'The tracker should let users start an empty booking thread')
  if (!pointsFilters.querySelector('[aria-label="Advanced filter options"]')) click('Advanced filters', pointsFilters)
  const typeFilter = [...pointsFilters.querySelectorAll('[aria-label="Advanced filter options"] details')].find(control =>
    control.querySelector('summary span')?.textContent === 'Hotel Flag')
  check(typeFilter, 'The Points Tracker advanced filters did not open')
  typeFilter.querySelector('summary')?.click()
  click('Select no Hotel Flag', typeFilter)
  const setTypeFilter = (name: string) => flushSync(() =>
    [...typeFilter.querySelectorAll('label')].find(label => label.textContent === name)?.querySelector('input')?.click())
  setTypeFilter('Other')
  check(document.querySelector('tbody')?.textContent?.includes('Fall summit') &&
    !document.querySelector('tbody')?.textContent?.includes('Spring summit'), 'Other did not isolate custom point types')
  setTypeFilter('Marriott')
  check(document.querySelector('tbody')?.textContent?.includes('Spring summit'), 'Point type multi-select did not add Marriott')
  await fit(320)
  const mobilePointsRow = findButton('Spring summit')?.closest('tr')
  check(mobilePointsRow && visibleResultColumns(mobilePointsRow) === 'Booking Name,Status' && findButton('Spring summit')?.checkVisibility(),
    'Mobile points must retain the booking action and status')
  click('Fall summit')
  await tick()
  const receivedBookingPoints = document.querySelector('[aria-label="Points summary"] article [aria-label="Booking points"]')
  check(document.querySelector('main h1')?.textContent === 'Fall summit' && receivedBookingPoints?.textContent?.includes('Number of Points900ReceivedYes'),
    'Opening a received tracker row should show the saved booking points under its hotel')

  commissionApi.listEventNotes = listEventNotesBeforePoints
  commissionApi.addEventNote = addEventNoteBeforePoints
  await render('/commissions/projections', 'Weighted Commission')
  await fit(320)
  check(document.querySelector('tbody th')?.textContent === `${year}-Q1`, 'Projection periods did not start chronologically')
  click('Commission', document.querySelector('thead')!)
  check(document.querySelector('tbody th')?.textContent === `${year}-Q4`, 'Projection amounts did not sort numerically')
  click('Advanced filters', document.querySelector('[aria-label="Projection filters"]')!)
  check(document.querySelector('[aria-label="Advanced filter options"]')?.textContent?.includes('Probability weights'), 'Projection weights are missing from Advanced')
  select('Period', 'year')
  await tick()
  check(document.querySelector('tbody th')?.textContent === String(year), 'Projection period control did not refresh the data')

  const originalSpring = data[0]
  data[0] = {
    ...originalSpring,
    arrival_date: dateInDays(-5),
    depart_date: dateInDays(-1),
    notes: 'Original booking note',
    hotels_considered: [hotel('Historic candidate', 'considered')],
    line_items: [{ ...originalSpring.line_items[0], resort_hotel: 'Historic property', arrival_date: `${year}-03-07` }],
  }
  const savedSpring = JSON.stringify(data[0])
  await render('/commissions/spring', 'Spring summit')
  check(document.querySelectorAll('main').length === 1, 'The booking detail has competing main landmarks')
  await fit(320)
  const historicHotel = document.querySelector('[aria-label="Commission lines"] > article')
  check(document.querySelector('[aria-label="Booking details"]') && document.querySelector('[aria-label="Booking summary"]') &&
    historicHotel?.textContent?.includes('Historic property') &&
    JSON.stringify(data[0]) === savedSpring, 'A historic booking should open in the new layout without changing its record')
  const historicPage = document.querySelector('main')
  check(historicPage && !['RFPs', 'Site Selection Forms', 'Hotel Comparison', 'Historic candidate', 'Edit Full Event']
    .some(label => historicPage.textContent?.toLowerCase().includes(label.toLowerCase())),
    'The new booking view should omit legacy tools and the Edit Full Event link')
  const oldBookingComment = findButton('Booking Notes (1)')
  const historicBookingNotes = commentPanel(oldBookingComment)
  check(historicBookingNotes, 'Historic booking notes should open from the shared sidebar')
  click('Booking Notes (1)')
  check(historicBookingNotes.checkVisibility() && historicBookingNotes.textContent?.includes('Original booking note'),
    'The previous free-text booking note should remain readable')
  click('Close comments', historicBookingNotes)
  click('Edit Historic property', historicHotel)
  const historicLineEditor = document.querySelector('dialog[open]')
  const historicInvoice = historicLineEditor?.querySelector('[aria-label="Invoices"]')
  check(historicLineEditor && historicLineEditor.querySelectorAll('input[type="date"]').length === 2 &&
    historicInvoice?.querySelector('select')?.value === 'invoiced' &&
    historicInvoice.querySelector('input[type="date"]')?.getAttribute('value') === `${year}-01-01`,
    'The Hotel form should load the existing invoice fields without adding booking dates')
  await fit(1440)
  check(historicInvoice.matches('.bg-white') &&
    [...historicInvoice.querySelectorAll('select, input')].every(control =>
      Math.abs(control.getBoundingClientRect().top - historicInvoice.querySelector('select')!.getBoundingClientRect().top) < 1),
    'The three invoice fields should align in one row in the full-width modal')
  click('Cancel', historicLineEditor)
  click('Use dark theme')
  await fit(320)
  click('Use light theme')
  await render('/commissions/spring/edit', 'Save Changes')
  await fit(320)
  check(document.querySelectorAll('main').length === 1 && findButton('Save Changes'), 'Booking edit lost its landmark or save action')
  data[0] = originalSpring
  const listCompanies = nimbleApi.listAllCompanies
  const lookupCompanyContacts = nimbleApi.listContactsByCompany
  const createEvent = commissionApi.createEvent
  const getBookingEvent = commissionApi.getEvent
  const updateBookingEvent = commissionApi.updateEvent
  const updateBookingLine = commissionApi.updateLineItem
  const addBookingLine = commissionApi.addLineItem
  const deleteBookingLine = commissionApi.deleteLineItem
  let savedPipelineLine: Parameters<typeof commissionApi.addLineItem>[1] | undefined
  let addedPipelineLines = 0
  const savedPointsFlags: boolean[] = []
  const deletedPipelineLines: string[] = []
  const addBookingNote = commissionApi.addEventNote
  const listBookingNotes = commissionApi.listEventNotes
  const listLineNotes = commissionApi.listLineItemNotes
  const addLineNote = commissionApi.addLineItemNote
  const notesByLine = new Map<string, CommissionNote[]>()
  let newPipelineBooking: CommissionEventWithLineItems | undefined
  let contactCompanyId: string | null | undefined
  const submittedBookings: Parameters<typeof commissionApi.createEvent>[0][] = []
  nimbleApi.listAllCompanies = async () => [{ id: 'nimble-company', name: 'Fixture Company' }]
  nimbleApi.listContactsByCompany = async ({ company_id }) => {
    contactCompanyId = company_id
    return company_id === 'nimble-company' ? [{
      id: 'nimble-person', name: 'Fixture Contact', first_name: 'Fixture', last_name: 'Contact',
      email: 'contact@example.test', phone: '', title: 'Planner', company: 'Fixture Company',
    }] : []
  }
  commissionApi.createEvent = async payload => {
    submittedBookings.push(payload)
    if (submittedBookings.length === 1) {
      throw Object.assign(new Error('Conflict'), { isAxiosError: true, response: { status: 409 } })
    }
    const line_items = (payload.line_items ?? []).map((line, index) => ({
      ...data[0].line_items[0], ...line, id: `placeholder-${index}`, event_id: 'new-prospect',
    }))
    newPipelineBooking = {
      ...data[0], can_earn_points: false, ...payload, id: 'new-prospect', line_items, event_notes: [], points: [],
    } as CommissionEventWithLineItems
    return newPipelineBooking
  }
  commissionApi.getEvent = async id => id === newPipelineBooking?.id ? newPipelineBooking : getBookingEvent(id)
  commissionApi.updateEvent = async (id, patch) => {
    check(newPipelineBooking?.id === id, 'Edits must target the opened booking')
    if (patch.can_earn_points !== undefined) savedPointsFlags.push(patch.can_earn_points)
    newPipelineBooking = { ...newPipelineBooking, ...patch }
    return newPipelineBooking
  }
  commissionApi.updateLineItem = async (id, payload) => {
    const index = newPipelineBooking?.line_items.findIndex(line => line.id === id) ?? -1
    check(newPipelineBooking && index >= 0, 'Updating a hotel should target an existing line')
    savedPipelineLine = payload
    const updated = { ...newPipelineBooking.line_items[index], ...payload }
    newPipelineBooking.line_items[index] = updated
    if (payload.hotel_points) {
      const point = payload.hotel_points
      const previous = newPipelineBooking.points.find(saved => saved.id === point.request_id)
      newPipelineBooking.can_earn_points = true
      newPipelineBooking.points = [...newPipelineBooking.points.filter(saved => saved.id !== point.request_id), {
        id: point.request_id, event_id: newPipelineBooking.id, hotel_line_item_id: id,
        point_type: point.point_type ?? previous?.point_type ?? '',
        points: point.points ?? previous?.points ?? null, notes: previous?.notes ?? '',
        received: point.received ?? previous?.received ?? false,
        received_date: point.received_date === undefined ? previous?.received_date : point.received_date,
        created_at: today.toISOString(), updated_at: today.toISOString(),
      }]
    }
    if (payload.commission_amount != null) newPipelineBooking.estimated_commission = null
    return updated
  }
  commissionApi.addLineItem = async (id, payload) => {
    check(newPipelineBooking?.id === id, 'Additional lines should target the opened booking')
    addedPipelineLines++
    const added = { ...data[0].line_items[0], ...payload, id: `additional-${payload.line_type}`, event_id: id }
    newPipelineBooking.line_items.push(added)
    return added
  }
  commissionApi.deleteLineItem = async id => {
    check(newPipelineBooking?.line_items.some(line => line.id === id), 'Delete must target a saved line in the booking')
    deletedPipelineLines.push(id)
    newPipelineBooking = { ...newPipelineBooking, line_items: newPipelineBooking.line_items.filter(line => line.id !== id) }
  }
  commissionApi.addEventNote = async (id, body) => {
    check(newPipelineBooking?.id === id, 'The note must be saved to the created booking')
    const noteNumber = newPipelineBooking.event_notes.length
    const note = { id: `new-pipeline-note-${noteNumber}`, parent_type: 'event' as const, parent_id: id, body,
      author_id: null, author_name: 'Fixture Admin', created_at: new Date(today.getTime() + noteNumber * 60000).toISOString() }
    newPipelineBooking.event_notes.unshift(note)
    return note
  }
  commissionApi.listEventNotes = async id => id === newPipelineBooking?.id ? newPipelineBooking.event_notes : []
  commissionApi.listLineItemNotes = async id => notesByLine.get(id) ?? []
  commissionApi.addLineItemNote = async (lineId, body) => {
    check(newPipelineBooking?.line_items.some(line => line.id === lineId), 'A card note should target its saved line item')
    const key = lineId
    const existing = notesByLine.get(key) ?? []
    const note: CommissionNote = { id: `${key}-note-${existing.length}`, parent_type: 'line_item', parent_id: lineId, body,
      author_id: null, author_name: 'Fixture Admin', created_at: new Date(today.getTime() + existing.length * 60000).toISOString() }
    notesByLine.set(key, [note, ...existing])
    return note
  }
  await render('/commissions/new', 'Create Booking')
  check(document.querySelector('nav a[aria-label="Bookings"][data-current="true"]'), 'The old creation path must redirect to the new Bookings URL')
  await render('/bookings/new', 'Create Booking')
  await fit(320)
  const newBookingForm = document.querySelector('main form')
  check(newBookingForm && !newBookingForm.textContent?.includes('Booking Status'), 'The create form should assume Prospect')
  check([...newBookingForm.querySelectorAll('input')].at(-1)?.id === 'booking-meeting-name',
    'Meeting Name should be the last New Booking field')
  const newBookingHeader = newBookingForm.parentElement?.querySelector('.ta-card-header')
  check(newBookingHeader?.querySelector('h1')?.textContent === 'New Booking',
    'The new booking form must share its panel with the teal title bar')
  const bookingHeaderColor = getComputedStyle(newBookingHeader).backgroundColor
  check(findButton('Create Booking', newBookingForm)?.disabled, 'Creating a booking must require a company and name')
  const hotelChoice = findButton('Hotel', newBookingForm)
  const airChoice = findButton('Air', newBookingForm)
  check(hotelChoice?.getAttribute('aria-pressed') === 'true' && getComputedStyle(hotelChoice).backgroundColor !== getComputedStyle(airChoice!).backgroundColor &&
    airChoice?.getAttribute('aria-pressed') === 'false', 'Only Hotel should start selected and colored')
  const considerationChips = [...hotelChoice!.closest('fieldset')!.querySelectorAll('button[aria-pressed]')]
  check(considerationChips.length === 5 && considerationChips.every(chip => {
    const icon = chip.querySelector('svg[aria-hidden="true"]')
    return icon?.checkVisibility() && icon.getBoundingClientRect().width === 20 && getComputedStyle(chip).columnGap === '8px'
  }) &&
    new Set(considerationChips.map(chip => chip.querySelector('path')?.getAttribute('d'))).size === 5,
    'Each Considering option must use its own line-type icon')
  const formInput = (selector: string) => {
    const input = newBookingForm.querySelector<HTMLInputElement>(selector)
    check(input, `Missing new booking input: ${selector}`)
    return input
  }
  const pickNimbleResult = (field: HTMLInputElement, name: string) => {
    flushSync(() => field.focus())
    const result = [...newBookingForm.querySelectorAll('li')].find(node => node.firstElementChild?.textContent === name)
    check(result, `Missing Nimble result: ${name}`)
    flushSync(() => result.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
  }
  pickNimbleResult(formInput('#booking-company'), 'Fixture Company')
  await tick()
  pickNimbleResult(formInput('#booking-contact'), 'Fixture Contact')
  check(contactCompanyId === 'nimble-company', 'Primary Contact is not looking up the selected Nimble company')
  const roomField = (name: string) => [...newBookingForm.querySelectorAll('label')]
    .find(label => label.textContent?.trim() === name)?.querySelector('input')
  click('Hotel', newBookingForm)
  check(!roomField('Peak Rooms') && !roomField('Total Room Nights'), 'Room counts should be hidden when Hotel is off')
  click('Hotel', newBookingForm)
  const peakRoomInput = roomField('Peak Rooms')
  const roomNightInput = roomField('Total Room Nights')
  check(peakRoomInput && roomNightInput, 'Selecting Hotel should show both room counts')
  setText(peakRoomInput, '75')
  setText(roomNightInput, '220')
  click('Air', newBookingForm)
  check(airChoice.getAttribute('aria-pressed') === 'true' && getComputedStyle(airChoice).backgroundColor === getComputedStyle(hotelChoice!).backgroundColor, 'Selecting Air should color it')
  const newBookingStartDate = formInput('input[aria-label="Meeting start date"]')
  const endDate = formInput('input[aria-label="Meeting end date"]')
  const meetingName = formInput('#booking-meeting-name')
  newBookingStartDate.focus()
  const nativeDateSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  flushSync(() => {
    nativeDateSetter.call(newBookingStartDate, '2027-08-30')
    newBookingStartDate.dispatchEvent(new Event('input', { bubbles: true }))
  })
  check(endDate.value === '', 'Changing a focused start date should not update the end date')
  flushSync(() => newBookingStartDate.blur())
  check(endDate.value === '2027-09-02', 'An empty end date should default to three days after start across months')
  setText(endDate, '')
  setText(newBookingStartDate, '2027-09-04')
  check(endDate.value === '2027-09-07', 'A cleared end date should default again when the start date changes')
  check(meetingName.value === 'Fixture Company 2027', 'The default name must be company plus start year')
  setText(endDate, '2027-09-01')
  check(findButton('Create Booking', newBookingForm)?.disabled, 'A reversed date range should block creation')
  setText(endDate, '2027-09-06')
  setText(newBookingStartDate, '2027-09-05')
  check(endDate.value === '2027-09-06', 'A manually entered end date should survive later start-date edits')
  setText(newBookingStartDate, '2027-09-04')
  check(!newBookingForm.querySelector('fieldset input[type="checkbox"]'), 'New Booking should not ask whether dates are flexible')
  setText(formInput('input[placeholder="e.g. Cancún, Mexico"]'), 'Cancún, Mexico')
  click('Add destination', newBookingForm)
  setText(formInput('input[aria-label="Destination 2"]'), 'Playa del Carmen, Mexico')
  click('Add destination', newBookingForm)
  setText(formInput('input[aria-label="Destination 3"]'), 'Remove this city')
  const originalConfirm = window.confirm
  let confirmedRemoval = false
  let confirmationCount = 0
  window.confirm = () => { confirmationCount++; return confirmedRemoval }
  try {
    click('Remove destination 3', newBookingForm)
    check(formInput('input[aria-label="Destination 3"]').value === 'Remove this city', 'Cancel should keep the destination')
    confirmedRemoval = true
    click('Remove destination 3', newBookingForm)
    check(!newBookingForm.querySelector('input[aria-label="Destination 3"]'), 'Confirmed removal should delete the destination row')
    click('Add destination', newBookingForm)
    click('Remove destination 3', newBookingForm)
    check(confirmationCount === 2 && !newBookingForm.querySelector('input[aria-label="Destination 3"]'),
      'Removing a blank destination should skip confirmation')
  } finally {
    window.confirm = originalConfirm
  }
  click('Add destination', newBookingForm)
  click('Create Booking', newBookingForm)
  await tick()
  check(newBookingForm.querySelector('#booking-name-error')?.textContent?.includes('already exists') &&
    findButton('Create Booking', newBookingForm)?.disabled && meetingName.value === 'Fixture Company 2027',
    'Duplicate names should keep the draft and prompt for a different name')
  setText(meetingName, 'Fixture Company Sales Meeting')
  setText(newBookingStartDate, '2027-09-03')
  check(endDate.value === '2027-09-06', 'An existing end date should stay as entered')
  check(meetingName.value === 'Fixture Company Sales Meeting', 'Changing dates should preserve a custom name')
  setText(endDate, '')
  newBookingStartDate.focus()
  flushSync(() => newBookingForm.requestSubmit())
  await tick()
  const savedBooking = submittedBookings[1]
  check(savedBooking?.booking_status === 'prospect' && savedBooking.meeting_name === 'Fixture Company Sales Meeting' &&
    savedBooking.client_company_id === 'nimble-company' && savedBooking.primary_contact_id === 'nimble-person' &&
    savedBooking.destinations?.join('|') === 'Cancún, Mexico|Playa del Carmen, Mexico' && savedBooking.destination === 'Cancún, Mexico' &&
    savedBooking.peak_rooms === 75 && savedBooking.total_room_nights === 220 &&
    savedBooking.dates_flexible === false && savedBooking.arrival_date === '2027-09-03' && savedBooking.depart_date === '2027-09-06' &&
    savedBooking.line_items?.map(line => line.line_type).join(',') === 'hotel,air',
    'The creation request lost one or more booking details')
  const liveBookingCard = document.querySelector<HTMLElement>('main [aria-label="Booking details"]')
  const liveBookingHeader = document.querySelector('main h1')?.closest('header')
  const notesButton = liveBookingHeader && findButton('Booking Notes', liveBookingHeader)
  const liveEventNotes = commentPanel(notesButton)
  check(document.querySelector('main h1')?.textContent === 'Fixture Company Sales Meeting' &&
    liveBookingCard?.textContent?.includes('75 peak rooms') && liveBookingCard.textContent.includes('220 total room nights') &&
    liveBookingCard.textContent.includes('Fixture Contact') && liveBookingHeader && liveEventNotes && !findButton('Edit full event'),
    'Creating a Prospect should open the new view with booking and room details alongside Booking Notes')
  await fit(320)
  const notesIcon = notesButton?.querySelector('svg')
  const prospectButton = bookingStatusTrigger('Prospect', liveBookingHeader)
  check(notesButton && notesIcon && !notesButton.textContent?.trim() &&
    notesIcon.getBoundingClientRect().width === 20 && notesButton.getBoundingClientRect().height >= 48 &&
    getComputedStyle(notesButton).backgroundColor === 'rgba(0, 0, 0, 0)' &&
    notesButton.getAttribute('aria-expanded') === 'false' && liveEventNotes.hidden && prospectButton &&
    prospectButton.getBoundingClientRect().right < notesButton.getBoundingClientRect().left &&
    !findButton('Booking Notes', liveBookingCard),
    'The Booking Notes icon should start closed to the right of the status badge')
  flushSync(() => prospectButton.click())
  const statusMenuBounds = liveBookingHeader.querySelector('ul')?.getBoundingClientRect()
  check(statusMenuBounds && statusMenuBounds.left >= 0 && statusMenuBounds.right <= window.innerWidth,
    'The status menu should stay within the viewport beside the new notes button')
  click('Booking Notes', liveBookingHeader)
  const pipelineNoteInput = liveEventNotes.querySelector('textarea')
  const mobileNotesBounds = liveEventNotes.closest('aside')?.getBoundingClientRect()
  check(pipelineNoteInput?.checkVisibility() && mobileNotesBounds?.right === document.documentElement.clientWidth &&
    mobileNotesBounds.left >= 0, 'Opening Booking Notes should reveal the composer in a mobile-width right panel')
  check(!liveEventNotes.textContent?.includes('No notes yet') && !liveEventNotes.textContent?.includes('Ctrl+Enter'),
    'The Booking Notes composer should omit the empty-state copy and shortcut hint')
  setText(pipelineNoteInput, 'Confirm catering by Friday.')
  click('Add note', liveEventNotes)
  await tick()
  check(liveEventNotes.textContent?.includes('Confirm catering by Friday.') &&
    notesButton.getAttribute('aria-expanded') === 'true' && notesButton.textContent?.trim() === '1',
    'Adding a booking note should display the note and update the count on the comment icon')
  click('Close comments', liveEventNotes)
  check(liveEventNotes.hidden && notesButton.textContent?.trim() === '1' && document.activeElement === notesButton,
    'Closing comments should hide the panel, keep the count, and return focus')
  click('Booking Notes (1)', liveBookingHeader)
  check(!liveEventNotes.hidden && liveEventNotes.querySelector('article')?.checkVisibility(), 'Reopening notes should expose the saved note')
  setText(pipelineNoteInput, 'Send the rooming list next week.')
  click('Add note', liveEventNotes)
  await tick()
  const bookingNotes = [...liveEventNotes.querySelectorAll('article')]
  check(bookingNotes.length === 2 && bookingNotes[0].textContent?.includes('Confirm catering by Friday.') &&
    bookingNotes[1].textContent?.includes('Send the rooming list next week.') &&
    Boolean(bookingNotes[1].compareDocumentPosition(pipelineNoteInput) & Node.DOCUMENT_POSITION_FOLLOWING) &&
    notesButton.textContent?.trim() === '2',
    'Booking Notes should display oldest first even when returned newest first, with the composer below the last note')
  click('Close comments', liveEventNotes)
  await fit(1440)
  click('Booking Notes (2)', liveBookingHeader)
  const desktopBookingNotes = liveEventNotes.closest('aside')?.getBoundingClientRect()
  check(desktopBookingNotes?.top === 0 && desktopBookingNotes.right === document.documentElement.clientWidth &&
    desktopBookingNotes.bottom === window.innerHeight,
    'Desktop Booking Notes should show in the full-height right drawer')
  click('Close comments', liveEventNotes)
  await fit(320)
  const editDetailsButton = findButton('Edit booking details', liveBookingCard)
  check(editDetailsButton && editDetailsButton.getBoundingClientRect().height >= 44 &&
    getComputedStyle(editDetailsButton).borderTopStyle === 'solid', 'Booking details Edit should be an outlined button with a larger target')
  click('Edit booking details', liveBookingCard)
  const liveEdit = document.querySelector('dialog[open]')
  const liveMeetingName = liveEdit?.querySelector<HTMLInputElement>('#booking-meeting-name')
  check(liveEdit && liveMeetingName?.value === 'Fixture Company Sales Meeting', 'The live booking card should open the shared editor')
  check(liveEdit.querySelector('form input') === liveMeetingName, 'Meeting Name should be the first Edit Booking Details field')
  const editHeader = liveEdit.querySelector('.ta-card-header')
  const editCompany = liveEdit.querySelector<HTMLInputElement>('#booking-company')
  const editCompanyField = editCompany?.closest('.ta-field')
  check(document.activeElement === editHeader?.querySelector('h2') && editCompanyField && !editCompanyField.querySelector('.z-30'),
    'The dialog must open without focusing Company or opening its picker')
  flushSync(() => editCompany!.focus())
  check(editCompanyField.querySelector('.z-30')?.checkVisibility(), 'The Company picker should open when the user focuses the field')
  check(editHeader && getComputedStyle(editHeader).backgroundColor === bookingHeaderColor &&
    editHeader.getBoundingClientRect().width === liveEdit.clientWidth,
    'Edit booking details must use the same full-width teal header as New Booking')
  const cancelEdit = findButton('Cancel', liveEdit)
  check(cancelEdit && cancelEdit.nextElementSibling === findButton('Save changes', liveEdit) &&
    !findButton('Close', liveEdit), 'Cancel belongs next to Save changes in the editor footer')
  setText(liveMeetingName, 'Unsaved draft')
  click('Cancel', liveEdit)
  check(!document.querySelector('dialog[open]'), 'Cancel should dismiss the booking editor')
  click('Edit booking details', liveBookingCard)
  const reopenedEdit = document.querySelector('dialog[open]')
  const reopenedMeetingName = reopenedEdit?.querySelector<HTMLInputElement>('#booking-meeting-name')
  check(reopenedEdit && reopenedMeetingName?.value === 'Fixture Company Sales Meeting',
    'Reopening after Cancel should load the saved meeting name')
  setText(reopenedMeetingName, 'Updated pipeline meeting')
  click('Save changes', reopenedEdit)
  await tick()
  check(document.querySelector('main h1')?.textContent === 'Updated pipeline meeting' &&
    !document.querySelector('dialog[open]') && liveEventNotes.textContent?.includes('Confirm catering by Friday.'),
    'Saving booking details should update the card without losing Booking Notes')
  const contractCard = document.querySelector('[aria-label="Booking actions"] [aria-label="Commission estimate"]')
  const estimateInput = contractCard?.querySelector('input')
  check(contractCard && estimateInput && !document.querySelector('[aria-label="Booking summary"]'),
    'An empty estimate belongs in the action column and the reference column should omit the Commission box')
  check(contractCard.parentElement?.firstElementChild === contractCard &&
    getComputedStyle(contractCard).boxShadow.includes('rgb(21, 128, 61)') &&
    getComputedStyle(contractCard).boxShadow.includes('inset'), 'The empty estimate should lead the right column with a green left edge')
  check(estimateInput.value === '' && estimateInput.placeholder === 'Enter amount' && contractCard.textContent?.includes('$') &&
    findButton('Save', contractCard)?.disabled && newPipelineBooking?.estimated_commission == null,
    'An empty estimate should prompt for an amount and disable Save')
  setText(estimateInput, '1250.0')
  click('Save', contractCard)
  await tick()
  check(newPipelineBooking?.estimated_commission === '1250.0' && !contractCard.isConnected &&
    document.querySelector('[aria-label="Commission total"] dd')?.textContent === '$1,250',
    'Saving the first estimate must remove the prompt and display the amount in the Commission box')
  await render('/commissions/new-prospect', 'Updated pipeline meeting')
  const commissionBox = document.querySelector('[aria-label="Booking summary"]')!
  check(!document.querySelector('[aria-label="Commission estimate"]') &&
    commissionBox.querySelector('[aria-label="Commission total"] dd')?.textContent === '$1,250',
    'Reopening a booking with an estimate should show the saved amount and no upfront prompt')
  click('Edit estimated commission', commissionBox)
  const inlineEstimate = commissionBox.querySelector<HTMLInputElement>('[aria-label="Commission estimate"] input')
  check(inlineEstimate && document.activeElement === inlineEstimate && inlineEstimate.value.replaceAll(',', '') === '1250',
    'Edit must focus the whole-dollar estimate without a decimal suffix')
  setText(inlineEstimate, '1450.50')
  click('Save', commissionBox)
  await tick()
  check(commissionBox.querySelector('[aria-label="Commission total"] dd')?.textContent === '$1,450.50' &&
    !document.querySelector('[aria-label="Commission estimate"]'),
    'Saving inline must update the estimate and restore the read-only display')
  click('Edit estimated commission', commissionBox)
  check(commissionBox.querySelector<HTMLInputElement>('input')?.value.replaceAll(',', '') === '1450.50', 'Edit must preserve meaningful cents')
  click('Cancel', commissionBox)
  const lineActions = document.querySelector('[aria-label="Booking and category actions"]')
  check(lineActions && findButton('Add Hotel', lineActions) && findButton('Add Air', lineActions) &&
    !findButton('Add DMC', lineActions), 'The pipeline should show Add buttons only for selected categories')
  const pipelineDetails = document.querySelector('main [aria-label="Booking details"]')
  const financials = document.querySelector('main [aria-label="Booking summary"]')
  const bookingActions = document.querySelector('main [aria-label="Booking actions"]')
  check(pipelineDetails && financials && bookingActions && !bookingActions.querySelector('[aria-label="Booking follow-ups"]') &&
    !financials.querySelector('input'), 'The action column should omit the follow-up card when there is nothing to follow up on')
  const bookingViewport = (window.frameElement as HTMLIFrameElement).width
  await fit(1440)
  const detailsBounds = pipelineDetails.getBoundingClientRect()
  const financialsBounds = financials.getBoundingClientRect()
  const actionsBounds = bookingActions.getBoundingClientRect()
  const addButtonBounds = [...lineActions.querySelectorAll('button[aria-haspopup="dialog"]')].map(button => button.getBoundingClientRect())
  check(bookingStatusTrigger('Prospect') && !findButton('Change Booking Status', lineActions),
    'Prospect should offer status changes only in its header')
  const createButtonBounds = document.querySelector('header a[href="/bookings/new"]')!.getBoundingClientRect()
  check(Math.abs(financialsBounds.left - detailsBounds.left) < 1 &&
    Math.abs(financialsBounds.width - detailsBounds.width) < 1 && financialsBounds.top >= detailsBounds.bottom &&
    actionsBounds.left > detailsBounds.right && Math.abs(actionsBounds.top - detailsBounds.top) < 2,
    'Commission belongs below Booking Details and actions belong on the right')
  check(addButtonBounds.length === 2 && addButtonBounds.every(bounds => bounds.height === 40 &&
    Math.abs(bounds.width - createButtonBounds.width) < 32 && bounds.left >= actionsBounds.left && bounds.right <= actionsBounds.right) &&
    addButtonBounds[0].top === addButtonBounds[1].top && addButtonBounds[0].right < addButtonBounds[1].left,
    'Add buttons should retain their 40px height, compact width and side-by-side layout')
  await fit(Number(bookingViewport))
  for (const [type, label] of [['hotel', 'Hotel'], ['air', 'Air']] as const) {
    const lineBadge = document.querySelector(`[aria-label="Booking details"] [data-line-type="${type}"]`)
    const lineButton = findButton(`Add ${label}`, lineActions)
    check(lineBadge && lineButton && lineBadge.textContent === type && lineButton.querySelector('svg') &&
      getComputedStyle(lineButton).backgroundColor === 'rgb(4, 120, 87)' && getComputedStyle(lineButton).color === 'rgb(255, 255, 255)',
      `The ${label} action should pair its icon and label with the same green as Create New Booking`)
  }
  const hotelIcon = findButton('Add Hotel', lineActions)?.querySelector('svg path')?.getAttribute('d')
  click('Add Hotel', lineActions)
  const hotelPopup = document.querySelector<HTMLDialogElement>('dialog[open]')
  check(hotelPopup && !hotelPopup.querySelector('[aria-label="Invoices"], input[type="date"]') &&
    [...hotelPopup.querySelectorAll('label:has(select)')].map(label => label.querySelector('span')?.textContent).join(',') ===
      'Flag,Hotel Points',
    'An ineligible booking should not show invoice or booking dates in Add Hotel')
  check(!findButton('Delete', hotelPopup), 'The add form should not offer deletion for a new entry')
  const checkHotelModal = () => {
    const bounds = hotelPopup.getBoundingClientRect()
    check(hotelPopup.matches(':modal') &&
      Math.abs(bounds.left + bounds.right - window.innerWidth) < 2 &&
      Math.abs(bounds.top + bounds.bottom - window.innerHeight) < 2,
      `The hotel form should open as a viewport-centered modal (${window.innerWidth}×${window.innerHeight}; ${bounds.x}, ${bounds.y}, ${bounds.width}, ${bounds.height}; position ${getComputedStyle(hotelPopup).position}; margin ${getComputedStyle(hotelPopup).margin})`)
    check(getComputedStyle(hotelPopup, '::backdrop').backgroundColor === 'rgba(15, 23, 42, 0.72)' &&
      getComputedStyle(document.documentElement).overflow === 'hidden',
      'The hotel modal should dim the background and keep it from scrolling')
  }
  const hotelFrame = window.frameElement as HTMLIFrameElement
  const originalWidth = Number(hotelFrame.width)
  const originalHeight = hotelFrame.height
  await fit(1440)
  checkHotelModal()
  hotelFrame.height = '420'
  await fit(320)
  checkHotelModal()
  check(hotelPopup.scrollHeight > hotelPopup.clientHeight && getComputedStyle(hotelPopup).overflowY === 'auto',
    'The hotel form should scroll inside the modal on small screens')
  hotelFrame.height = originalHeight
  await fit(originalWidth)
  const popupField = (label: string) => [...hotelPopup.querySelectorAll('label')]
    .find(node => (node.querySelector(':scope > span')?.textContent || node.textContent?.trim()) === label)
    ?.querySelector('input')
  const hotelProperty = popupField('Hotel / Property')
  const hotelRevenue = popupField('Commissionable Revenue')
  const hotelCommissionRate = [...hotelPopup.querySelectorAll('label')]
    .find(label => label.textContent?.startsWith('Commission Rate'))?.querySelector('input')
  check(hotelProperty && hotelRevenue && hotelCommissionRate?.value === '10',
    'Add Hotel should show the new financials fields with a 10% default')
  check([...hotelPopup.querySelectorAll('[aria-label="Financials"] label')].map(label =>
    label.textContent?.replace(/[$%]/g, '').trim()).join(',') ===
    'Total Contract Value,Commissionable Revenue,Commission Rate,Commission Owed',
    'Financials should put contract value and revenue on the first row, then commission rate and owed')
  click('Add Hotel', hotelPopup)
  check(hotelProperty.required && hotelPopup.querySelector('[role="alert"]')?.textContent === 'Hotel / Property is required.' &&
    !savedPipelineLine, 'Saving a hotel should require a property name')
  setText(hotelProperty, 'Fixture Hotel')
  setText(hotelRevenue, '12000')
  await tick()
  check(popupField('Commission Owed')?.value === '1,200', 'The hotel popup should calculate commission from room revenue and rate')
  const contractInput = popupField('Total Contract Value')
  check(contractInput && !hotelPopup.textContent?.includes('If different'), 'The contract value should have no disclaimer')
  setText(contractInput, '15000.75')
  check(!popupField('Number of Points') && !hotelPopup.querySelector('[aria-label="Hotel loyalty points"]')?.textContent?.includes('Received'),
    'Unknown points should not show amount or receipt fields')
  select('Flag', 'Marriott')
  select('Hotel Points', 'contracted_known')
  const hotelPointCount = [...hotelPopup.querySelectorAll('label')].find(label => label.textContent === 'Number of Points')?.querySelector('input')
  check(hotelPointCount && !hotelPopup.querySelector('textarea'), 'Add Hotel should show the points count without a separate point note field')
  const receivedSelect = [...hotelPopup.querySelectorAll('label')]
    .find(label => label.querySelector('span')?.textContent === 'Received')?.querySelector('select')
  check(receivedSelect?.value === 'no' &&
    Math.abs(receivedSelect.getBoundingClientRect().top - hotelPointCount.getBoundingClientRect().top) < 1,
    'Received should start at No and sit alongside the points amount')
  select('Received', 'yes')
  check(popupField('Date Received')?.value === todayDate, 'The hotel form should default a new receipt date to today')
  setText(hotelPointCount, '12000')
  click('Add Hotel', hotelPopup)
  await tick()
  check(savedPipelineLine?.commission_amount === '1200.00' && savedPipelineLine.resort_hotel === 'Fixture Hotel' &&
    savedPipelineLine.total_contract_value === '15000.75' && savedPipelineLine.hotel_flag === 'Marriott' &&
    savedPipelineLine.hotel_points_status === 'contracted_known' && savedPipelineLine.hotel_points?.point_type === 'Marriott' &&
    savedPipelineLine.hotel_points.points === 12000 && savedPipelineLine.hotel_points.received === true &&
    savedPipelineLine.hotel_points.received_date === todayDate &&
    savedPipelineLine.hotel_points.notes === undefined &&
    savedPipelineLine.hotel_points.request_id === 'placeholder-0' &&
    newPipelineBooking?.can_earn_points === true && savedPointsFlags.length === 0 &&
    savedPipelineLine.arrival_date === '2027-09-03' && savedPipelineLine.depart_date === '2027-09-06' &&
    savedPipelineLine.payment_status === 'pending_booking' && !savedPipelineLine.invoice_sent_date &&
    addedPipelineLines === 0 && !document.querySelector('dialog[open]') &&
    getComputedStyle(document.documentElement).overflow !== 'hidden' &&
    document.querySelector('[aria-label="Booking summary"]')?.textContent?.includes('$1,200') &&
    !document.querySelector('[aria-label="Booking summary"]')?.textContent?.includes('$1,200.00'),
    'Adding the first hotel should fill the seeded line, inherit booking dates, and replace the estimate')
  const pointsSummary = document.querySelector('[aria-label="Points summary"]')
  const newHotelPoints = pointsSummary?.querySelector('[aria-label="Available points"]')
  check(newHotelPoints?.textContent?.startsWith('StatusContractedFlagMarriottNumber of Points12,000ReceivedYesReceived Date') &&
    pointsSummary?.previousElementSibling?.getAttribute('aria-label') === 'Booking summary' &&
    [...document.querySelectorAll('[aria-label="Commission for Fixture Hotel"] dt')]
      .map(label => label.textContent).join(',') === 'Total Contract Value,Commissionable Revenue,Commission Rate,Commission Owed',
    'The Points card should show the saved award and the Commission card should show the four financial fields')
  const pointsTotal = pointsSummary.querySelector('[aria-label="Points total"] dd')
  const commissionTotal = document.querySelector('[aria-label="Commission total"] dd')
  const pointsHotelHeading = pointsSummary.querySelector('article h3')
  const commissionHotelHeading = document.querySelector('[aria-label="Commission for Fixture Hotel"] h3')
  const pointsEdit = findButton('Edit booking points', pointsSummary)
  check(pointsTotal?.textContent === '12,000' && commissionTotal &&
    getComputedStyle(pointsTotal).fontSize === getComputedStyle(commissionTotal).fontSize &&
    pointsEdit?.parentElement?.tagName === 'HEADER' && pointsEdit.querySelector('svg'),
    'The Points total and the pencil Edit button should match the Commission card hierarchy')
  check(pointsHotelHeading?.textContent === 'Fixture Hotel' && commissionHotelHeading &&
    getComputedStyle(pointsHotelHeading).fontSize === getComputedStyle(commissionHotelHeading).fontSize,
    'The hotel headings should have the same font size and show the flag only in the Points breakdown')
  check(!findButton('Add Hotel', lineActions) && findButton('Add Air', lineActions),
    'A category’s main Add button should disappear after the first line is saved')
  check(!document.querySelector('main')?.textContent?.includes('Add Additional Hotel, DMC or Air') && !findButton('add multiple'),
    'The additional entry control should only appear while editing the booking details')
  click('Edit booking details')
  const detailsWithAdditional = document.querySelector('dialog[open]')
  const addMultiple = detailsWithAdditional && findButton('add multiple', detailsWithAdditional)
  check(detailsWithAdditional && addMultiple &&
    addMultiple.previousElementSibling?.textContent?.trim() === 'Other',
    'The additional-entry control should sit beside Other in Edit Booking Details')
  check(findButton('Hotel', detailsWithAdditional)?.textContent?.trim() === 'Hotel' &&
    findButton('DMC', detailsWithAdditional)?.textContent?.trim() === 'DMC',
    'Consideration chips must omit the count at zero and one')
  click('add multiple', detailsWithAdditional)
  const additionalCategories = detailsWithAdditional.querySelector('[aria-label="Additional line categories"]')
  check(additionalCategories && addMultiple.getAttribute('aria-expanded') === 'true' &&
    [...additionalCategories.querySelectorAll('button')].map(button => button.textContent?.trim()).join() === 'Hotel,DMC,Air,Cruise,Other',
    'The additional entry menu should show Cruise directly before Other')
  click('Hotel', additionalCategories)
  check(findButton('Hotel, 2 planned', detailsWithAdditional), 'Adding another hotel should show a count of two')
  click('Hotel', additionalCategories)
  click('DMC', additionalCategories)
  check(findButton('Hotel, 3 planned', detailsWithAdditional) && findButton('DMC, 2 planned', detailsWithAdditional),
    'Multiple categories should have independent counts that can exceed two')
  click('Save changes', detailsWithAdditional)
  await tick()
  check(!document.querySelector('dialog[open]') && addedPipelineLines === 0 &&
    newPipelineBooking?.considerations.filter(type => type === 'hotel').length === 3 &&
    findButton('Add Hotel (1 of 2)', lineActions) && findButton('Add Hotel (2 of 2)', lineActions) &&
    findButton('Add DMC (1 of 2)', lineActions) && findButton('Add DMC (2 of 2)', lineActions),
    'Saving the plan should show one button per unfilled entry and create no vendor lines')
  click('Add Hotel (1 of 2)', lineActions)
  const secondHotelPopup = document.querySelector('dialog.ta-lab-dialog-prominent[open]')
  const secondHotel = secondHotelPopup?.querySelector<HTMLInputElement>('input[placeholder="e.g., Secrets Cap Cana"]')
  check(secondHotelPopup && secondHotel && ![...secondHotelPopup.querySelectorAll('label')]
    .some(label => label.textContent === 'Number of Points'), 'A second hotel should start with an independent points status')
  setText(secondHotel, 'Second Hotel')
  select('Flag', 'Other')
  const customFlag = [...secondHotelPopup.querySelectorAll('label')].find(label => label.textContent === 'Other flag')
  const otherFlag = customFlag?.querySelector('input')
  check(otherFlag && customFlag?.previousElementSibling?.textContent?.startsWith('Flag'),
    'The custom flag should render next to the Flag dropdown')
  setText(otherFlag, 'Fixture Collection')
  select('Hotel Points', 'negotiating')
  click('Add Hotel', secondHotelPopup)
  await tick()
  check(addedPipelineLines === 1 && findButton('Add Hotel', lineActions) && !findButton('Add Hotel (1 of 2)', lineActions) &&
    !secondHotelPopup.isConnected && savedPointsFlags.length === 0 && newPipelineBooking?.points.length === 1,
    'Saving a negotiating hotel should keep the first hotel’s points independent')
  const savedLines = document.querySelector('main [aria-label="Commission lines"]')
  const hotelCards = savedLines?.querySelectorAll(':scope > article')
  check(savedLines && hotelCards?.length === 2 && hotelCards[0].textContent?.includes('Fixture Hotel') &&
    !hotelCards[0].textContent?.includes('$15,000.75') && hotelIcon &&
    hotelCards[0].querySelector('header svg path')?.getAttribute('d') === hotelIcon &&
    hotelCards[1].textContent?.includes('Second Hotel') &&
    hotelCards[0].getBoundingClientRect().width === savedLines.getBoundingClientRect().width,
    'Saved vendor actions should render full-width and leave out blank placeholders')
  const primaryHotelPoints = newHotelPoints.closest('article')
  const secondHotelPoints = pointsSummary.querySelector('[aria-label="Points for Second Hotel"]')
  check(primaryHotelPoints && secondHotelPoints && pointsSummary.querySelectorAll('[aria-label="Available points"]').length === 2 &&
    primaryHotelPoints.textContent?.includes('12,000') && secondHotelPoints.textContent?.includes('In negotiations') &&
    !savedLines.querySelector('[aria-label="Available points"]'), 'The Points card should show both hotels and keep the vendor cards compact')
  check(savedLines.parentElement === bookingActions && financials.parentElement === pipelineDetails.parentElement,
    'Saved line cards belong in the right action column')
  const hotelHeader = hotelCards[0].querySelector('header')
  const hotelActions = hotelHeader?.querySelector('[aria-label="Vendor actions"]')
  const hotelAmounts = financials.querySelector('[aria-label="Commission for Fixture Hotel"]')
  const secondHotelAmounts = financials.querySelector('[aria-label="Commission for Second Hotel"]')
  const editHotel = hotelHeader && findButton('Edit Fixture Hotel', hotelHeader)
  const hotelNotesButton = hotelActions && findButton('Notes for Fixture Hotel', hotelActions)
  check(hotelHeader && hotelActions && hotelAmounts && editHotel && hotelNotesButton && !hotelCards[0].querySelector('footer'),
    'The Hotel card should put Edit and its financial notes button together in the header')
  check(hotelAmounts.textContent?.includes('Total Contract Value') && hotelAmounts.textContent.includes('$15,000.75') &&
    hotelAmounts.textContent.includes('$1,200') && secondHotelAmounts && !secondHotelAmounts.textContent?.includes('Total Contract Value') &&
    !hotelHeader.textContent?.includes('Total Contract Value'), 'Only entered Total Contract Value belongs in the left breakdown')
  check(hotelIcon && hotelAmounts.querySelector('h3 svg path')?.getAttribute('d') === hotelIcon,
    'Commission breakdown names should use their matching category icon')
  const checkHotelActionAlignment = () => {
    const edit = editHotel.getBoundingClientRect()
    const notes = hotelNotesButton.getBoundingClientRect()
    check(edit.height >= 44 && getComputedStyle(editHotel).borderTopStyle === 'solid' &&
      edit.right < notes.left && Math.abs((edit.top + edit.height / 2) - (notes.top + notes.height / 2)) < 1,
      'The financial comment icon should stay next to Edit in the action row')
  }
  checkHotelActionAlignment()
  await fit(1440)
  checkHotelActionAlignment()
  const savedHotelIcon = hotelHeader.querySelector('svg')
  check(savedHotelIcon?.getBoundingClientRect().width === 40, 'The saved vendor category icon should be 40px on desktop')
  const noteButtonOffset = () => hotelNotesButton.getBoundingClientRect().top - hotelCards[0].getBoundingClientRect().top
  const emptyNoteButtonBounds = hotelNotesButton.getBoundingClientRect()
  const emptyNoteButtonColor = getComputedStyle(hotelNotesButton).backgroundColor
  check(emptyNoteButtonColor === 'rgba(0, 0, 0, 0)' && hotelNotesButton.hasAttribute('data-empty') &&
    hotelNotesButton.getBoundingClientRect().width >= 48 && !hotelNotesButton.querySelector('.ta-comment-count'),
    'Empty line comments should retain the hit area and display only the quiet icon')
  hotelNotesButton.scrollIntoView({ block: 'center' })
  await tick()
  const hotelWidthBeforeNotes = hotelCards[0].getBoundingClientRect().width
  click('Notes for Fixture Hotel', hotelCards[0])
  const hotelNotes = commentPanel(hotelNotesButton)
  const hotelComposer = hotelNotes?.querySelector('textarea')
  check(hotelNotes && hotelComposer?.checkVisibility(), 'A saved hotel should open its own note composer')
  const desktopSidebar = hotelNotes.closest('aside')
  const desktopDrawer = desktopSidebar?.getBoundingClientRect()
  check(desktopSidebar && desktopDrawer?.top === 0 && desktopDrawer.right === document.documentElement.clientWidth &&
    desktopDrawer.bottom === window.innerHeight && hotelCards[0].getBoundingClientRect().width === hotelWidthBeforeNotes &&
    hotelNotes.querySelector('h2')?.textContent === 'Notes for Fixture Hotel',
    'The desktop comments drawer should take the full right edge without squeezing the booking columns')
  setText(hotelComposer, 'Ask about group check-in.')
  click('Add note', hotelNotes)
  await tick()
  setText(hotelComposer, 'Confirm the room block.')
  click('Add note', hotelNotes)
  await tick()
  const hotelComments = [...hotelNotes.querySelectorAll('article')]
  check(hotelComments.length === 2 && hotelComments[0].textContent?.includes('Ask about group check-in.') &&
    hotelComments[1].textContent?.includes('Confirm the room block.') &&
    Boolean(hotelComments[1].compareDocumentPosition(hotelComposer) & Node.DOCUMENT_POSITION_FOLLOWING) &&
    findButton('Notes for Fixture Hotel (2)', hotelCards[0]) && findButton('Notes for Second Hotel', hotelCards[1]) &&
    findButton('Booking Notes (2)'), 'Hotel notes should be chronological and independent of both the booking and other hotels')
  const filledNoteButtonBounds = hotelNotesButton.getBoundingClientRect()
  const countBadgeBounds = hotelNotesButton.querySelector('span')?.getBoundingClientRect()
  check(countBadgeBounds && filledNoteButtonBounds.width === emptyNoteButtonBounds.width &&
    filledNoteButtonBounds.height === emptyNoteButtonBounds.height &&
    countBadgeBounds.top < filledNoteButtonBounds.top && countBadgeBounds.right > filledNoteButtonBounds.right,
    'The comment count should sit in the upper-right corner without making the button bigger')
  const checkCommentWidth = () => {
    const comment = hotelComments[0]
    const body = comment.querySelector('p')
    check(body, 'The saved comment should show its full text')
    const cardStyle = getComputedStyle(comment)
    const contentWidth = comment.clientWidth - parseFloat(cardStyle.paddingLeft) - parseFloat(cardStyle.paddingRight)
    const textRange = document.createRange()
    textRange.selectNodeContents(body)
    check(Math.abs(body.getBoundingClientRect().width - contentWidth) < 1 && textRange.getClientRects().length === 1,
      'A short comment should use the full card width and fit on one line')
  }
  checkCommentWidth()
  const commentFrame = window.frameElement as HTMLIFrameElement
  const commentFrameHeight = commentFrame.height
  commentFrame.height = '340'
  await fit(1440)
  const shortSidebar = desktopSidebar.getBoundingClientRect()
  check(shortSidebar.top === 0 && shortSidebar.bottom === window.innerHeight,
    'The drawer should remain full height in short windows')
  commentFrame.height = commentFrameHeight
  await fit(820)
  check(desktopSidebar.getBoundingClientRect().right === document.documentElement.clientWidth && desktopSidebar.getBoundingClientRect().top === 0,
    'Tablet comments should use the same right drawer')
  await fit(320)
  check(desktopSidebar.getBoundingClientRect().width === document.documentElement.clientWidth,
    'The comments drawer should fill a phone viewport')
  checkCommentWidth()
  checkHotelActionAlignment()
  check(savedHotelIcon.getBoundingClientRect().width === 30, 'The saved vendor category icon should be 30px on narrow screens')
  const openNoteButtonOffset = noteButtonOffset()
  click('Close comments', hotelNotes)
  check(hotelNotes.hasAttribute('hidden') && Math.abs(noteButtonOffset() - openNoteButtonOffset) < 1,
    'Closing a populated note feed should leave the Hotel comment icon in place')
  check(getComputedStyle(hotelNotesButton).backgroundColor !== emptyNoteButtonColor,
    'A closed comments button should use a different fill when it has notes')
  click('Edit Fixture Hotel', hotelHeader)
  const hotelEditor = document.querySelector('dialog[open]')
  const editProperty = hotelEditor?.querySelector<HTMLInputElement>('input[placeholder="e.g., Secrets Cap Cana"]')
  check(hotelEditor?.textContent?.includes('Edit Hotel') && editProperty?.value === 'Fixture Hotel' &&
    hotelEditor.querySelector('select')?.value === 'Marriott' &&
    [...hotelEditor.querySelectorAll('input')].some(input => input.value === '15,000.75'),
    'Editing a saved hotel should open the same form with the saved values')
  setText(editProperty, 'Renamed Hotel')
  click('Save', hotelEditor)
  await tick()
  check(savedPipelineLine?.resort_hotel === 'Renamed Hotel' && savedPipelineLine?.total_contract_value === '15000.75' &&
    !savedPipelineLine.hotel_points && addedPipelineLines === 1 && savedLines.querySelectorAll(':scope > article').length === 2 &&
    savedPointsFlags.length === 0 &&
    savedLines.querySelector('h2')?.textContent === 'Renamed Hotel' && !document.querySelector('dialog[open]'),
    'Editing a saved card should update that line in place without creating another line or another points entry')
  check(primaryHotelPoints.querySelector('[aria-label="Available points"]')?.textContent?.includes('12,000') &&
    secondHotelPoints.querySelector('[aria-label="Available points"]')?.textContent?.includes('StatusIn negotiations'),
    'Each hotel should display its own points status and amount')
  check(!findButton('Points notes for Renamed Hotel', hotelCards[0]) &&
    !pointsSummary.querySelector('[aria-label^="Notes for"]'), 'A hotel should have just one comment control')
  await fit(1440)
  hotelNotesButton.scrollIntoView({ block: 'center' })
  await tick()
  click('Notes for Renamed Hotel (2)', hotelActions)
  const hotelNoteInput = hotelNotes.querySelector('textarea')
  check(hotelNoteInput?.checkVisibility(), 'The shared hotel thread should open after a rename')
  setText(hotelNoteInput, 'Confirm the bonus points cap.')
  click('Add note', hotelNotes)
  await tick()
  check(notesByLine.get('placeholder-0')?.[0].body === 'Confirm the bonus points cap.' &&
    findButton('Notes for Renamed Hotel (3)', hotelActions) &&
    hotelNotes.textContent?.includes('Confirm the room block.'),
    'The same hotel thread should hold points and financial comments')
  const closeHotelComments = findButton('Close comments', hotelNotes)
  check(closeHotelComments, 'Hotel comments should offer a close control')
  flushSync(() => closeHotelComments.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })))
  check(hotelNotes.hidden && document.activeElement === hotelNotesButton, 'Escape should close comments and restore focus')
  await fit(Number(bookingViewport))
  click('Edit booking points', pointsSummary)
  const pointsEditor = document.querySelector('dialog[open]')
  const renamedPointsForm = pointsEditor?.querySelector('form[aria-label="Points for Renamed Hotel"]')
  const editPointCount = [...(renamedPointsForm?.querySelectorAll('label') ?? [])]
    .find(label => label.textContent === 'Number of Points')?.querySelector('input')
  check(pointsEditor && renamedPointsForm && pointsEditor.querySelector('form[aria-label="Points for Second Hotel"]') &&
    [...renamedPointsForm.querySelectorAll('select')].some(field => field.value === 'Marriott') &&
    editPointCount?.value === '12000' && !pointsEditor.querySelector('textarea'),
    'Edit Hotel should prefill the points program and amount without a separate point note field')
  check(renamedPointsForm.querySelector('input[type="date"]')?.getAttribute('value') === todayDate,
    'The summary editor should load the saved receipt date')
  select('Loyalty Program', 'Hilton')
  setText(editPointCount, '15000')
  click('Save', renamedPointsForm)
  await tick()
  check(savedPipelineLine?.hotel_points?.request_id === 'placeholder-0' &&
    newPipelineBooking?.points.length === 1 && newPipelineBooking.points[0].id === 'placeholder-0' && newPipelineBooking.points[0].received &&
    primaryHotelPoints.querySelector('[aria-label="Available points"]')?.textContent?.includes('15,000') &&
    pointsTotal.textContent === '15,000' && pointsEditor.isConnected,
    'Editing points should update the same record and immediately refresh the Points card')
  click('Done', pointsEditor)
  click('Edit Renamed Hotel', hotelCards[0])
  const receiptEditor = document.querySelector('dialog[open]')
  const savedReceipt = [...(receiptEditor?.querySelectorAll('label') ?? [])]
    .find(label => label.querySelector('span')?.textContent === 'Received')?.querySelector('select')
  check(receiptEditor && savedReceipt?.value === 'yes', 'Reopening the hotel should load its saved receipt status')
  select('Received', 'no')
  click('Save', receiptEditor)
  await tick()
  check(savedPipelineLine?.hotel_points?.received === false && savedPipelineLine.hotel_points.points === undefined &&
    savedPipelineLine.hotel_points.received_date === null &&
    newPipelineBooking?.points[0].points === 15000 && !newPipelineBooking.points[0].received &&
    primaryHotelPoints.querySelector('[aria-label="Available points"]')?.textContent?.includes('ReceivedNo'),
    'A receipt-only save should update the same record and preserve the amount')
  click('Edit booking points', pointsSummary)
  const newReceiptEditor = document.querySelector('dialog[open]')
  check(newReceiptEditor && !newReceiptEditor.querySelector('input[type="date"]'),
    'The Points editor should hide the date before an award is received')
  select('Received', 'yes')
  check(newReceiptEditor.querySelector<HTMLInputElement>('input[type="date"]')?.value === todayDate,
    'Changing Received to Yes in the Points editor should default the date to today')
  click('Done', newReceiptEditor)
  const reopenedBookingHeader = document.querySelector('main h1')?.closest('header')
  const reopenedNotes = commentPanel(reopenedBookingHeader && findButton('Booking Notes (2)', reopenedBookingHeader))
  check(reopenedBookingHeader && reopenedNotes?.hidden && reopenedNotes.closest('aside[aria-label="Comments"]'),
    'Booking Notes should keep their count in the header and use the shared comments sidebar')
  click('Edit Second Hotel', savedLines)
  const availabilityEditor = document.querySelector('dialog[open]')
  check(availabilityEditor, 'An existing hotel can change its points availability')
  select('Hotel Points', 'unavailable')
  click('Save', availabilityEditor)
  await tick()
  check(!secondHotelPoints.isConnected,
    'The card should hide the entire points row when no points are available')
  click('Edit Second Hotel', savedLines)
  const secondHotelEditor = document.querySelector('dialog[open]')
  check(secondHotelEditor && [...secondHotelEditor.querySelectorAll('label')]
    .find(label => label.querySelector('span')?.textContent === 'Hotel Points')?.querySelector('select')?.value === 'unavailable',
    'The editor should still show the saved No points available status')
  const confirmDelete = window.confirm
  let approveDelete = false
  let confirmationMessage = ''
  window.confirm = message => {
    confirmationMessage = message ?? ''
    return approveDelete
  }
  try {
    click('Delete', secondHotelEditor)
    check(confirmationMessage.startsWith('Are you sure') && deletedPipelineLines.length === 0 &&
      secondHotelEditor.matches(':modal') && savedLines.querySelectorAll(':scope > article').length === 2,
      'Declining confirmation should leave both entries and the editor intact')
    approveDelete = true
    click('Delete', secondHotelEditor)
    await tick()
    check(deletedPipelineLines.join(',') === 'additional-hotel' &&
      savedLines.querySelectorAll(':scope > article').length === 1 && findButton('Edit Renamed Hotel', savedLines) &&
      !document.querySelector('dialog[open]'),
      'Confirming deletion should remove only the selected entry and close its editor')
  } finally {
    window.confirm = confirmDelete
  }
  check(newPipelineBooking, 'Missing pipeline test booking')
  const prospectVendor = {
    ...data[0].line_items[0], payment_status: 'pending_booking' as const, invoice_sent_date: null, paid_date: null,
  }
  newPipelineBooking = { ...newPipelineBooking, id: 'prospect-with-actual', meeting_name: 'Prospect with actual',
    estimated_commission: null,
    considerations: ['other', 'air', 'dmc', 'hotel', 'other', 'air', 'dmc', 'hotel'],
    points: [{ ...data[0].points[0], event_id: 'prospect-with-actual', hotel_line_item_id: null, received: true }], line_items: [
      { ...prospectVendor, id: 'saved-other', line_type: 'other', company_name: 'Fixture Other', commission_amount: null },
      { ...prospectVendor, id: 'saved-air', line_type: 'air', company_name: 'Fixture Air', commission_amount: null },
      { ...prospectVendor, id: 'saved-dmc', line_type: 'dmc', company_name: 'Fixture DMC', commission_amount: null },
      { ...prospectVendor, event_id: 'prospect-with-actual', resort_hotel: 'Fixture hotel', commission_amount: '1800.25' },
    ] }
  const getEventBeforeBatchTest = commissionApi.getEvent
  const getLineNotesBeforeBatchTest = commissionApi.listLineItemNotes
  let bookingReads = 0
  let initialNoteReads = 0
  commissionApi.getEvent = async (id, signal) => {
    bookingReads += 1
    return { ...await getEventBeforeBatchTest(id, signal), line_notes: [{
      id: 'migrated-hotel-note', parent_type: 'line_item', parent_id: 'spring-line', body: 'Double rewards offered',
      author_id: null, author_name: null, created_at: today.toISOString(),
    }] }
  }
  commissionApi.listLineItemNotes = async (...args) => {
    initialNoteReads += 1
    return getLineNotesBeforeBatchTest(...args)
  }
  try {
    await render('/commissions/prospect-with-actual', 'Prospect with actual')
    await tick()
    check(bookingReads === 1 && initialNoteReads === 0,
      'Booking detail should load once without one note request per vendor or scope')
  } finally {
    commissionApi.getEvent = getEventBeforeBatchTest
    commissionApi.listLineItemNotes = getLineNotesBeforeBatchTest
  }
  check([...document.querySelectorAll('[aria-label="Booking details"] [data-line-type]')]
    .map(badge => badge.getAttribute('data-line-type')).join() === 'hotel,dmc,air,other',
    'Booking detail icons should use the preferred order for unordered saved considerations')
  check([...document.querySelectorAll('[aria-label="Booking and category actions"] button[aria-haspopup="dialog"]')]
    .map(button => button.textContent?.trim()).join() === 'Add Hotel,Add DMC,Add Air,Add Other',
    'Pending buttons should show in the preferred order')
  check([...document.querySelectorAll('[aria-label="Commission lines"] article h2')]
    .map(heading => heading.textContent).join() === 'Fixture hotel,Fixture DMC,Fixture Air,Fixture Other',
    'Saved cards should show in the preferred order even if Hotel was added last')
  const actualCard = document.querySelector('[aria-label="Booking summary"]')
  check(actualCard?.textContent?.includes('$1,800.25') && !actualCard.querySelector('input'),
    'Financials should show real commission as soon as it exists')
  const hotelPointsSummary = document.querySelector('[aria-label="Points summary"] article [aria-label="Booking points"]')
  check(hotelPointsSummary?.textContent?.includes('FlagMarriottNumber of Points900ReceivedYes') &&
    !document.querySelector('[aria-label="Available points"]'), 'The hotel card should show received booking points without inventing a hotel points status')
  click('Edit Fixture hotel')
  const legacyPointsEditor = document.querySelector('dialog[open]')
  const legacyPointsCount = [...(legacyPointsEditor?.querySelectorAll('label') ?? [])]
    .find(label => label.textContent === 'Number of Points')?.querySelector('input')
  check(legacyPointsEditor && !legacyPointsCount && !legacyPointsEditor.querySelector('select')?.value,
    'Booking-wide points should not be assigned to a hotel in the editor')
  click('Save', legacyPointsEditor)
  await tick()
  check(!document.querySelector('dialog[open]') &&
    newPipelineBooking.points.length === 1 && newPipelineBooking.points[0].id === 'spring-points' &&
    newPipelineBooking.points[0].received && !newPipelineBooking.points[0].notes &&
    newPipelineBooking.points[0].points === 900 &&
    hotelPointsSummary.textContent?.includes('Number of Points900ReceivedYes'),
    'Editing a hotel should preserve the original booking points count, note, and received status')
  click('Notes for Fixture hotel (1)')
  const savedLegacyNote = commentPanel(findButton('Notes for Fixture hotel (1)'))
  check(savedLegacyNote?.checkVisibility() && savedLegacyNote.textContent?.includes('Double rewards offered') &&
    savedLegacyNote.querySelector('textarea'), 'The hotel thread should show migrated points comments and a shared composer')
  click('Close comments', savedLegacyNote)
  check(['Fixture DMC', 'Fixture Air', 'Fixture Other'].every(name => findButton(`Notes for ${name}`)),
    'The comment icon should appear on every saved entry category')
  const dmcCard = findButton('Edit Fixture DMC')?.closest('article')
  check(dmcCard?.childElementCount === 1 && dmcCard.firstElementChild?.tagName === 'HEADER',
    'A saved vendor without invoice or points details should be a single action row')
  click('Notes for Fixture DMC')
  const dmcNotes = commentPanel(findButton('Notes for Fixture DMC'))
  const dmcComposer = dmcNotes?.querySelector('textarea')
  check(dmcNotes && dmcComposer, 'DMC entries should have an independent note composer')
  setText(dmcComposer, 'Confirm the airport transfer.')
  click('Add note', dmcNotes)
  await tick()
  check(findButton('Notes for Fixture DMC (1)') && notesByLine.get('saved-dmc')?.[0].body === 'Confirm the airport transfer.',
    'Adding a DMC comment should persist it against the DMC line ID')
  const otherNotes = Array.from({ length: 16 }, (_, index): CommissionNote => ({
    id: `long-line-note-${index}`, parent_type: 'line_item', parent_id: 'saved-other',
    body: `Vendor follow-up ${index + 1} with enough detail to wrap across multiple lines in the comments drawer.`,
    author_id: null, author_name: 'Fixture Admin', created_at: new Date(today.getTime() + index * 60000).toISOString(),
  }))
  notesByLine.set('saved-other', otherNotes)
  newPipelineBooking = { ...newPipelineBooking, id: 'long-vendor-thread', meeting_name: 'Long vendor thread' }
  await render('/commissions/long-vendor-thread', 'Long vendor thread')
  const shortFrame = window.frameElement as HTMLIFrameElement
  const fullHeight = shortFrame.height
  shortFrame.height = '460'
  await fit(1440)
  const longThreadButton = findButton('Notes for Fixture Other (16)')
  check(longThreadButton, 'A booking line at the bottom should show its long thread')
  longThreadButton.scrollIntoView({ block: 'end' })
  await tick()
  flushSync(() => longThreadButton.click())
  await tick()
  const longThreadPanel = commentPanel(longThreadButton)
  const longThreadScroll = longThreadPanel?.querySelector<HTMLElement>('[data-comments-scroll]')
  check(longThreadPanel && longThreadScroll && longThreadScroll.scrollHeight > longThreadScroll.clientHeight &&
    longThreadPanel.getBoundingClientRect().top <= 1 &&
    longThreadPanel.getBoundingClientRect().bottom <= window.innerHeight,
    'Long comments should scroll inside the right drawer regardless of where its button was clicked')
  longThreadScroll.scrollTop = longThreadScroll.scrollHeight
  await tick()
  const lastComposer = longThreadScroll.querySelector('textarea')
  check(lastComposer && lastComposer.getBoundingClientRect().bottom <= longThreadPanel.getBoundingClientRect().bottom,
    'The final comment and composer should be reachable by scrolling the panel')
  click('Close comments', longThreadPanel)
  shortFrame.height = fullHeight
  await fit(Number(bookingViewport))
  newPipelineBooking = { ...newPipelineBooking, id: 'tentative-no-room-counts', meeting_name: 'Tentative booking', booking_status: 'tentative',
    peak_rooms: null, total_room_nights: null }
  await render('/commissions/tentative-no-room-counts', 'Tentative booking')
  check(!document.querySelector('main [aria-label="Booking details"]')?.textContent?.includes('Room counts'),
    'Room counts should be hidden when both values are missing')
  await fit(320)
  const tentativeStatusAction = bookingStatusTrigger('Tentative')
  check(tentativeStatusAction && !findButton('Change Booking Status'),
    'Tentative should offer status changes only in its header')
  flushSync(() => tentativeStatusAction.click())
  const actionMenuBounds = tentativeStatusAction.parentElement?.querySelector('ul')?.getBoundingClientRect()
  check(actionMenuBounds && actionMenuBounds.left >= 0 && actionMenuBounds.right <= window.innerWidth,
    'The Change Booking Status menu should fit on mobile')
  const statusOptions = [...tentativeStatusAction.parentElement!.querySelectorAll('ul button')]
  const statusDots = statusOptions.map(option => option.querySelector<HTMLElement>('span[aria-hidden="true"]'))
  check(statusDots.length === 6 && statusDots.every(dot => dot && getComputedStyle(dot).backgroundColor === getComputedStyle(dot).color),
    'Each option in Change Booking Status should have a matching status dot')
  const definiteStatus = statusOptions.find(button => button.textContent?.includes('Contracted / booked'))
  check(definiteStatus, 'The Change Booking Status menu should offer Definite')
  flushSync(() => definiteStatus.click())
  await tick()
  check(newPipelineBooking.booking_status === 'definite' && bookingStatusTrigger('Definite') && !findButton('Change Booking Status') &&
    document.querySelector('[role="dialog"][aria-label="Definite!"]') && document.querySelector('[aria-label="Booking details"]') &&
    !document.querySelector('main a[href$="/edit"]'),
    'Saving a Definite status should persist the change, keep the new layout, and play the celebration')
  click('Continue →')
  flushSync(() => bookingStatusTrigger('Definite')!.click())
  const prospectStatus = [...document.querySelectorAll('main button')].find(button =>
    button.textContent?.includes('Early lead, not yet committed'))
  check(prospectStatus, 'The full booking view should also offer status changes')
  flushSync(() => prospectStatus.click())
  await tick()
  check(bookingStatusTrigger('Prospect') && document.querySelector('main [aria-label="Booking details"]'),
    'Changing the status back to Prospect should keep the new booking layout')
  for (const [booking_status, label] of [['on_hold', 'On Hold'], ['cancelled', 'Cancelled'], ['lost', 'Lost']] as const) {
    newPipelineBooking = { ...newPipelineBooking, id: `historic-${booking_status}`, booking_status, meeting_name: `Historic ${label}` }
    await render(`/commissions/historic-${booking_status}`, `Historic ${label}`)
    check(bookingStatusTrigger(label) && document.querySelector('[aria-label="Booking details"]') &&
      document.querySelector('[aria-label="Booking summary"]'), `The ${label} booking should use the same new layout`)
  }
  const existingFactsBooking = newPipelineBooking
  newPipelineBooking = { ...existingFactsBooking, id: 'existing-invoice-facts', booking_status: 'prospect',
    meeting_name: 'Existing invoice facts', depart_date: dateInDays(5),
    line_items: existingFactsBooking.line_items.map(line => line.line_type === 'hotel'
      ? { ...line, payment_status: 'invoiced', invoice_sent_date: dateInDays(-1), paid_date: null } : line) }
  await render('/commissions/existing-invoice-facts', 'Existing invoice facts')
  click('Edit Fixture hotel')
  const existingFactsEditor = document.querySelector('dialog[open]')!
  check(existingFactsEditor.querySelector<HTMLInputElement>('[aria-label="Invoices"] input[type=date]')?.value === dateInDays(-1),
    'Existing invoice facts must remain editable before eligibility')
  click('Cancel', existingFactsEditor)
  newPipelineBooking = existingFactsBooking
  const priorInvoiceBooking = newPipelineBooking
  const invoiceLine = priorInvoiceBooking.line_items.find(line => line.line_type === 'hotel')!
  for (const [id, booking_status, depart_date] of [
    ['ended-prospect', 'prospect', dateInDays(-1)],
    ['definite-ends-today', 'definite', todayDate],
    ['ended-definite', 'definite', dateInDays(-1)],
  ] as const) {
    const eligible = id === 'ended-definite'
    newPipelineBooking = { ...priorInvoiceBooking, id, booking_status, meeting_name: id,
      arrival_date: dateInDays(-5), depart_date, line_items: [{
        ...invoiceLine, payment_status: 'pending_booking', invoice_sent_date: null, paid_date: null,
      }] }
    await render(`/commissions/${id}`, id)
    check(!document.querySelector('[aria-label="Invoice details"]'),
      'The card should hide pending or ineligible invoices')
    click('Edit Fixture hotel')
    const invoiceEditor = document.querySelector('dialog[open]')
    check(invoiceEditor, 'The test hotel should open for editing')
    const invoiceBox = invoiceEditor.querySelector('[aria-label="Invoices"]')
    if (!eligible) {
      check(!invoiceBox, 'Ineligible lines without invoice facts should hide invoice controls')
      click('Cancel', invoiceEditor)
      continue
    }
    const invoiceDates = invoiceBox?.querySelectorAll<HTMLInputElement>('input[type="date"]')
    check(invoiceBox && invoiceDates?.length === 2 &&
      invoiceBox.previousElementSibling?.getAttribute('aria-label') === 'Financials' &&
      invoiceBox.nextElementSibling?.getAttribute('aria-label') === 'Hotel loyalty points' &&
      invoiceBox.querySelector('svg path')?.getAttribute('d') === document.querySelector('a[href="/invoices"] svg path')?.getAttribute('d'),
      'The eligible editor should show the invoice fields and matching icon between Financials and Points')
    select('Invoice Status', 'invoiced')
    check(invoiceDates[0].value === '' && !invoiceDates[0].disabled && invoiceDates[0].required,
      'Marking an invoice invoiced must ask for the actual sent date')
    check(Array.from(invoiceEditor.querySelectorAll('button')).some(button => button.textContent?.trim() === 'Save' && button.disabled),
      'Required invoice conflict must disable Save')
    check(invoiceEditor.querySelector('[role="alert"]')?.textContent?.includes('Invoice Sent'),
      'Marking an invoice invoiced should require the sent date')
    setText(invoiceDates[0], dateInDays(-1))
    select('Invoice Status', 'paid')
    check(invoiceDates[0].value === dateInDays(-1) && invoiceDates[1].value === '' && invoiceDates[1].required,
      'Marking an invoice paid must preserve the sent date and ask for the actual received date')
    check(Array.from(invoiceEditor.querySelectorAll('button')).some(button => button.textContent?.trim() === 'Save' && button.disabled),
      'Required payment conflict must disable Save')
    check(invoiceEditor.querySelector('[role="alert"]')?.textContent?.includes('Payment Received Date'),
      'Marking an invoice paid should require the received date')
    setText(invoiceDates[1], todayDate)
    click('Save', invoiceEditor)
    await tick()
    const vendorReceipt = document.querySelector('[aria-label="Paid commission"]')
    check(!document.querySelector('dialog[open]') && savedPipelineLine?.payment_status === 'paid' &&
      savedPipelineLine.invoice_sent_date === dateInDays(-1) && savedPipelineLine.paid_date === todayDate &&
      vendorReceipt?.querySelector('svg') && vendorReceipt.querySelector('time')?.dateTime === todayDate,
      'The paid invoice should persist both dates and show a paid checkmark and received date on the hotel card')
  }
  newPipelineBooking = { ...priorInvoiceBooking, id: 'vendor-invoices', booking_status: 'definite',
    meeting_name: 'Vendor invoices', arrival_date: dateInDays(-5), depart_date: dateInDays(-1),
    line_items: [], considerations: ['other', 'cruise', 'air', 'dmc'], points: [] }
  await render('/commissions/vendor-invoices', 'Vendor invoices')
  await fit(1440)
  const vendorAttention = document.querySelector('[aria-label="Needs Attention"]')!
  check(['Add DMC', 'Add Air', 'Add Cruise', 'Add Other'].every(label => findButton(label, vendorAttention)),
    'An ended booking should surface its missing planned vendors in Needs Attention')
  for (const [type, category] of [['dmc', 'DMC'], ['air', 'Air'], ['cruise', 'Cruise'], ['other', 'Other']] as const) {
    click(`Add ${category}`)
    const vendorEditor = document.querySelector('dialog[open]')
    const vendorLabel = [...(vendorEditor?.querySelectorAll('label') ?? [])].find(label => label.textContent === 'Vendor')
    const propertyLabel = vendorLabel?.nextElementSibling
    const vendorInput = vendorLabel?.querySelector('input')
    const propertyInput = propertyLabel?.querySelector('input')
    const financials = vendorEditor?.querySelector('[aria-label="Financials"]')
    const invoiceBox = vendorEditor?.querySelector('[aria-label="Invoices"]')
    check(vendorEditor && vendorInput && propertyInput && propertyLabel?.textContent === 'Property / Destination' &&
      propertyInput.getBoundingClientRect().top > vendorInput.getBoundingClientRect().bottom &&
      Math.abs(propertyInput.getBoundingClientRect().left - vendorInput.getBoundingClientRect().left) < 1 &&
      financials?.nextElementSibling === invoiceBox && financials?.textContent?.includes('Commissionable Revenue') &&
      invoiceBox?.querySelector('select')?.value === 'pending_booking' &&
      !vendorEditor.querySelector('[aria-label="Hotel loyalty points"]'),
      `${category} should stack its identity fields above the common Financials and Invoices sections`)
    setText(vendorInput, `Fixture ${category}`)
    setText(propertyInput, 'Fixture destination')
    const owedLabel = [...financials!.querySelectorAll('label')].find(label => label.firstElementChild?.textContent === 'Commission Owed')
    check(owedLabel?.querySelector('input'), 'The vendor editor must expose commission owed')
    setText(owedLabel.querySelector('input')!, '125.00')
    click(`Add ${category}`, vendorEditor)
    await tick()
    const savedCard = findButton(`Edit Fixture ${category}`)?.closest('article')
    check(savedCard && !savedCard.querySelector('[aria-label="Invoice details"]'),
      `A new ${category} card should hide Pending Booking`)
    click(`Edit Fixture ${category}`, savedCard)
    const editVendor = document.querySelector('dialog[open]')
    const invoiceSent = editVendor?.querySelector<HTMLInputElement>('[aria-label="Invoices"] input[type="date"]')
    check(editVendor && invoiceSent && !editVendor.querySelector('[aria-label="Hotel loyalty points"]'),
      `${category} should use the same layout when editing`)
    select('Invoice Status', 'invoiced')
    check(invoiceSent.value === '' && invoiceSent.required, `${category} must ask for the actual sent date`)
    check(Array.from(editVendor.querySelectorAll('button')).some(button => button.textContent?.trim() === 'Save' && button.disabled),
      `${category} invoice conflict must disable Save`)
    check(editVendor.querySelector('[role="alert"]')?.textContent?.includes('Invoice Sent'),
      `${category} should require the sent date`)
    setText(invoiceSent, todayDate)
    click('Save', editVendor)
    await tick()
    check(!document.querySelector('dialog[open]') &&
      savedPipelineLine?.line_type === type && savedPipelineLine.payment_status === 'invoiced' &&
      document.querySelector('[aria-label="Awaiting Payment"]')?.textContent?.includes(`Fixture ${category}`) &&
      !savedCard.querySelector('[aria-label="Invoice details"]') &&
      savedCard.querySelectorAll('.ta-comment-button').length === 1,
      `${category} should move the saved invoice to Awaiting Payment and keep the vendor card compact`)
  }
  const summaryBooking = {
    ...priorInvoiceBooking,
    id: 'summary-mixed',
    meeting_name: 'Summary with open invoices',
    booking_status: 'definite' as const,
    arrival_date: dateInDays(-14),
    depart_date: dateInDays(-10),
    can_earn_points: true,
    considerations: ['hotel', 'dmc', 'hotel', 'hotel'] satisfies CommissionEventWithLineItems['considerations'],
    line_items: [
      { ...invoiceLine, id: 'summary-hotel', resort_hotel: 'Cedar Hotel', hotel_flag: 'Hyatt',
        hotel_points_status: 'contracted_known' as const, payment_status: 'pending_booking' as const,
        commission_amount: '1100.75', invoice_sent_date: null, paid_date: null },
      { ...invoiceLine, id: 'summary-dmc', line_type: 'dmc' as const, company_name: 'Riviera DMC', resort_hotel: null,
        payment_status: 'invoiced' as const, commission_amount: '500', invoice_sent_date: dateInDays(-4), paid_date: null },
      { ...invoiceLine, id: 'summary-points-tbd', resort_hotel: 'Park Hotel', hotel_flag: 'Hilton',
        hotel_points_status: 'negotiating' as const, payment_status: 'paid' as const, commission_amount: '400',
        invoice_sent_date: dateInDays(-8), paid_date: dateInDays(-5) },
      { ...invoiceLine, id: 'summary-settled', resort_hotel: 'Lake Hotel', hotel_points_status: 'contracted_known' as const,
        payment_status: 'paid' as const, commission_amount: '200', invoice_sent_date: dateInDays(-8), paid_date: dateInDays(-5) },
      { ...invoiceLine, id: 'summary-no-points', resort_hotel: 'Harbor Hotel', hotel_points_status: 'unavailable' as const,
        payment_status: 'cancelled' as const, commission_amount: '1000', invoice_sent_date: null, paid_date: null },
    ],
    points: [
      { ...priorInvoiceBooking.points[0], id: 'summary-points', hotel_line_item_id: 'summary-hotel', points: 15000, received: false },
      { ...priorInvoiceBooking.points[0], id: 'summary-received', hotel_line_item_id: 'summary-settled', points: 7500, received: true },
    ],
  }
  newPipelineBooking = { ...summaryBooking, id: 'legacy-points-multiple-hotels', meeting_name: 'Points with multiple hotels',
    points: [
      { ...data[0].points[0], id: 'matched-points', hotel_line_item_id: null, point_type: 'Hilton', points: 7000, received: true },
      { ...data[0].points[0], id: 'unmatched-points', hotel_line_item_id: null, point_type: 'Marriott', points: 5000, received: true },
    ] }
  await render('/commissions/legacy-points-multiple-hotels', 'Points with multiple hotels')
  const matchingHotelPoints = document.querySelector('[aria-label="Points for Park Hotel"] [aria-label="Booking points"]')
  const unassignedBookingPoints = [...document.querySelectorAll('[aria-label="Booking points"]')].find(section => !section.closest('article'))
  check(matchingHotelPoints?.textContent?.includes('7,000ReceivedYes') &&
    unassignedBookingPoints?.textContent?.includes('5,000ReceivedYes') &&
    document.querySelectorAll('[aria-label="Booking points"]').length === 2,
    'Legacy points should appear by a uniquely matching hotel or at booking level when there is no match')
  newPipelineBooking = summaryBooking
  await render('/commissions/summary-mixed', 'Summary with open invoices')
  const bookingSummary = document.querySelector('[aria-label="Booking summary"]')
  const summaryHeader = bookingSummary?.querySelector('header')
  const summaryBookingDetails = document.querySelector('[aria-label="Booking details"]')!
  const summaryTitle = summaryHeader?.querySelector('h2')
  const companyName = summaryBookingDetails.querySelector('dl > div:first-child dd > span')
  check(bookingSummary && summaryHeader && summaryTitle?.textContent === 'Commission' &&
    getComputedStyle(summaryHeader).backgroundColor === 'rgb(70, 107, 89)' &&
    summaryHeader.querySelector('span[aria-hidden="true"] svg')?.checkVisibility() &&
    summaryHeader.getBoundingClientRect().width === bookingSummary.clientWidth &&
    getComputedStyle(summaryBookingDetails).boxShadow.includes('rgb(48, 83, 94)'),
    'The Commission header should span the card in muted green and the booking details should keep their teal edge')
  check(summaryTitle && companyName && [summaryTitle, companyName].every(title => getComputedStyle(title).fontSize === '20px'),
    'The main company and Commission titles should have the same larger type')
  const vendorCards = [...document.querySelectorAll('[aria-label="Commission lines"] > article')]
  for (const name of ['Cedar Hotel', 'Riviera DMC', 'Park Hotel', 'Lake Hotel']) {
    const card = vendorCards.find(element => element.querySelector('h2')?.textContent === name)
    const titleBar = card?.querySelector('header')
    const title = titleBar?.querySelector('h2')
    check(card && titleBar && title && getComputedStyle(titleBar).backgroundColor === 'rgb(48, 83, 94)' &&
      getComputedStyle(title).color === 'rgb(255, 255, 255)' && getComputedStyle(title).fontSize === '20px' &&
      titleBar.getBoundingClientRect().width === card.clientWidth,
      `${name} should keep a full-width teal title bar across follow-up states`)
  }
  const summaryActions = document.querySelector('[aria-label="Booking actions"]')
  const invoiceActions = summaryActions?.querySelector('[aria-label="Needs Invoice"]')
  const unpaidInvoice = summaryActions?.querySelector('[aria-label="Awaiting Payment"] li')
  const outstandingCard = summaryActions?.querySelector('[aria-label="Outstanding points"]')
  const pointAlerts = outstandingCard?.textContent
  check(summaryActions && !summaryActions.querySelector('[aria-label="Booking lifecycle"]') &&
    bookingSummary?.querySelector('[aria-label="Commission total"]')?.textContent === 'Total Commission Owed$2,200.75' &&
    !bookingSummary?.querySelector('[aria-label="Awaiting Payment"], [aria-label="Outstanding points"]') &&
    summaryActions.firstElementChild === invoiceActions && invoiceActions?.querySelectorAll('li').length === 1 &&
    ['Cedar Hotel', '$1,100.75', 'Mark Invoice Sent'].every(value => invoiceActions.textContent?.includes(value)) &&
    summaryActions.querySelectorAll('[aria-label="Awaiting Payment"] li').length === 1 &&
    ['Riviera DMC', '$500', 'Mark Payment Received', '4 days'].every(value => unpaidInvoice?.textContent?.includes(value)) &&
    !summaryActions.querySelector('[aria-label="Invoice details"]') &&
    !summaryActions.textContent?.includes('Commission Owed'),
    'The invoice action should lead the right column and keep invoice details out of the vendor cards')
  check(outstandingCard?.previousElementSibling?.getAttribute('aria-label') === 'Awaiting Payment' &&
    outstandingCard.querySelector('header')?.getAttribute('data-work-action') === 'outstanding' &&
    pointAlerts && ['Cedar Hotel', 'Hyatt', '15,000 points', 'Park Hotel', 'In negotiations'].every(value => pointAlerts.includes(value)) &&
    !pointAlerts.includes('Lake Hotel') && !pointAlerts.includes('Harbor Hotel'),
    'Outstanding points should show each unsettled hotel with its amount or status and omit received or unavailable points')
  newPipelineBooking = { ...summaryBooking, id: 'summary-invoice-actions', meeting_name: 'Mark invoices sent',
    line_items: summaryBooking.line_items.map(line => line.id === 'summary-dmc'
      ? { ...line, payment_status: 'pending_booking', invoice_sent_date: null } : line) }
  await render('/commissions/summary-invoice-actions', 'Mark invoices sent')
  const invoiceQueue = document.querySelector('[aria-label="Needs Invoice"]')
  const [hotelInvoice, dmcInvoice] = invoiceQueue?.querySelectorAll('li') ?? []
  check(hotelInvoice?.textContent?.includes('Cedar Hotel') && dmcInvoice?.textContent?.includes('Riviera DMC') &&
    invoiceQueue?.querySelectorAll('li').length === 2, 'The action panel needs one row per vendor needing an invoice')
  await fit(320)
  click('Mark Invoice Sent', dmcInvoice)
  const sentDialog = document.querySelector('dialog[open]')
  const sentDate = sentDialog?.querySelector<HTMLInputElement>('input[type="date"]')
  check(sentDialog?.textContent?.includes('Riviera DMC') && sentDate?.value === todayDate,
    'Invoice confirmation should identify the vendor and use today as the default date')
  click('Cancel', sentDialog)
  check(invoiceQueue.querySelectorAll('li').length === 2 && newPipelineBooking.line_items[1].invoice_sent_date === null,
    'Cancel should leave both vendors in the queue')
  click('Mark Invoice Sent', hotelInvoice)
  const hotelSentDialog = document.querySelector('dialog[open]')
  const hotelSentDate = hotelSentDialog?.querySelector<HTMLInputElement>('input[type="date"]')
  check(hotelSentDialog && hotelSentDate, 'The Hotel should open its own date confirmation')
  setText(hotelSentDate, dateInDays(-2))
  click('Confirm', hotelSentDialog)
  await tick()
  const savedHotelInvoice = newPipelineBooking.line_items.find(line => line.id === 'summary-hotel')
  check(savedHotelInvoice?.payment_status === 'invoiced' && savedHotelInvoice.invoice_sent_date === dateInDays(-2) &&
    savedHotelInvoice.commission_amount === '1100.75' && invoiceQueue.querySelectorAll('li').length === 1 &&
    invoiceQueue.textContent?.includes('Riviera DMC'), 'Saving should update only the selected invoice and preserve its commission')
  click('Mark Invoice Sent', invoiceQueue)
  const finalSentDialog = document.querySelector('dialog[open]')
  check(finalSentDialog, 'The last vendor should still have an invoice action')
  click('Confirm', finalSentDialog)
  await tick()
  const paymentQueue = document.querySelector('[aria-label="Booking actions"] > [aria-label="Awaiting Payment"]')
  check(newPipelineBooking.line_items[1].payment_status === 'invoiced' && newPipelineBooking.line_items[1].invoice_sent_date === todayDate &&
    !document.querySelector('[aria-label="Needs Invoice"]') && paymentQueue?.querySelectorAll('li').length === 2 &&
    paymentQueue.parentElement?.firstElementChild === paymentQueue,
    'Confirming the last invoice should leave both vendors awaiting payment')
  const paymentHeader = paymentQueue.querySelector('header')
  check(paymentHeader && getComputedStyle(paymentHeader).backgroundColor === 'rgb(180, 83, 9)',
    'Awaiting Payment should use the orange action card header')
  const hotelPayment = paymentQueue.querySelector('li')
  check(hotelPayment?.textContent?.includes('Cedar Hotel'), 'The hotel should be first in the payment queue')
  click('Mark Payment Received', hotelPayment)
  const paidDialog = document.querySelector('dialog[open]')
  const paidDate = paidDialog?.querySelector<HTMLInputElement>('input[type="date"]')
  check(paidDialog?.textContent?.includes('Cedar Hotel') && paidDate?.value === todayDate,
    'Payment confirmation should identify the vendor and use today as the default date')
  setText(paidDate, dateInDays(-1))
  click('Confirm', paidDialog)
  await tick()
  const paidHotel = newPipelineBooking.line_items.find(line => line.id === 'summary-hotel')
  const cedarReceipt = findButton('Edit Cedar Hotel')?.closest('article')?.querySelector('[aria-label="Paid commission"]')
  check(paidHotel?.payment_status === 'paid' && paidHotel.paid_date === dateInDays(-1) &&
    paidHotel.invoice_sent_date === dateInDays(-2) && paymentQueue.querySelectorAll('li').length === 1 &&
    paymentQueue.textContent?.includes('Riviera DMC'), 'Recording payment should preserve the sent date and remove just the paid vendor')
  check(cedarReceipt?.textContent?.includes('$1,100.75') && cedarReceipt.querySelector('time')?.dateTime === dateInDays(-1) &&
    !cedarReceipt.textContent.includes('Invoice Sent') && !cedarReceipt.textContent.includes('Payment Received Date'),
    'A paid vendor should show the commission and received date without labels while another vendor still awaits payment')
  click('Mark Payment Received', paymentQueue)
  const finalPaidDialog = document.querySelector('dialog[open]')
  check(finalPaidDialog, 'The last vendor should still have a payment action')
  click('Confirm', finalPaidDialog)
  await tick()
  const paidDmc = newPipelineBooking.line_items.find(line => line.id === 'summary-dmc')
  check(paidDmc?.payment_status === 'paid' && paidDmc.paid_date === todayDate &&
    !paymentQueue.isConnected && document.querySelector('[aria-label="Commission lines"]')?.textContent?.includes('Riviera DMC'),
    'Recording the last payment should remove the queue and keep the vendor cards')
  const completionBannerSelector = '[aria-label="Booking is complete with all invoices paid"]'
  check(document.querySelector(completionBannerSelector) && document.querySelector('[aria-label="Outstanding points"]'),
    'Settled invoices should show the booking completion banner and leave outstanding points available')
  click('Edit commission financials')
  const financialEditor = document.querySelector('dialog[open]')
  const hotelFinancials = financialEditor?.querySelector('form[aria-label="Financials for Cedar Hotel"]')
  const dmcFinancials = financialEditor?.querySelector('form[aria-label="Financials for Riviera DMC"]')
  const financialInput = (form: Element, name: string) => [...form.querySelectorAll('label')]
    .find(label => label.textContent?.startsWith(name))?.querySelector('input')
  check(financialEditor && hotelFinancials && dmcFinancials && hotelFinancials.querySelector('h3')?.textContent?.includes('Hyatt') &&
    hotelFinancials.querySelectorAll('input').length === 4 && dmcFinancials.querySelectorAll('input').length === 4 &&
    financialEditor.getBoundingClientRect().right <= window.innerWidth,
    'One mobile dialog should present readonly vendor identities and four financial fields per vendor')
  const hotelOwed = financialInput(hotelFinancials, 'Commission Owed')
  const dmcContract = financialInput(dmcFinancials, 'Total Contract Value')
  check(hotelOwed && dmcContract, 'Both vendor forms should offer financial inputs')
  setText(hotelOwed, '1150.25')
  setText(dmcContract, '12345.67')
  click('Save financials for Cedar Hotel', hotelFinancials)
  await tick()
  const editedHotel = newPipelineBooking.line_items.find(line => line.id === 'summary-hotel')
  check(financialEditor.isConnected && hotelFinancials.querySelector('[role="status"]')?.textContent === 'Saved' &&
    editedHotel?.commission_amount === '1150.25' && editedHotel.hotel_flag === 'Hyatt' && editedHotel.paid_date === dateInDays(-1) &&
    newPipelineBooking.line_items.find(line => line.id === 'summary-dmc')?.total_contract_value === paidDmc.total_contract_value &&
    document.querySelector('[aria-label="Commission total"]')?.textContent?.includes('$2,250.25'),
    'Saving one vendor should update the commission total while preserving payment data and other vendor drafts')
  click('Save financials for Riviera DMC', dmcFinancials)
  await tick()
  check(newPipelineBooking.line_items.find(line => line.id === 'summary-dmc')?.total_contract_value === '12345.67' &&
    dmcFinancials.querySelector('[role="status"]')?.textContent === 'Saved', 'The second vendor draft should save independently')
  click('Done', financialEditor)
  check(!financialEditor.isConnected, 'Done should close the financial editor')
  await fit(1440)
  const pointsQueue = document.querySelector('[aria-label="Outstanding points"]')
  const [cedarPoints, parkPoints] = pointsQueue?.querySelectorAll('li') ?? []
  check(cedarPoints?.textContent?.includes('Cedar Hotel') && parkPoints?.textContent?.includes('Park Hotel'),
    'The receipt queue should show the outstanding hotels')
  const initialUpdatePoint = commissionApi.updatePoint
  commissionApi.updatePoint = async (id, patch) => {
    const current = newPipelineBooking?.points.find(point => point.id === id)
    check(newPipelineBooking && current, 'Mark Received should update the original points record')
    const updated = { ...current, ...patch }
    newPipelineBooking.points = newPipelineBooking.points.map(point => point.id === id ? updated : point)
    return updated
  }
  try {
    click('Mark Received', cedarPoints)
    const dateConfirmation = document.querySelector('dialog[open]')
    const receivedDate = dateConfirmation?.querySelector<HTMLInputElement>('input[type="date"]')
    check(dateConfirmation && receivedDate?.value === todayDate && !dateConfirmation.querySelector('input[type="number"]'),
      'Mark Received should ask only for the date when the award amount is known')
    setText(receivedDate, dateInDays(-1))
    click('Confirm', dateConfirmation)
    await tick()
    const cedarPoint = newPipelineBooking.points.find(point => point.id === 'summary-points')
    const cedarCard = findButton('Edit Cedar Hotel')?.closest('article')
    const paidRow = cedarCard?.querySelector('[aria-label="Paid commission"]')
    const pointsRow = cedarCard?.querySelector('[aria-label="Received points"]')
    check(cedarPoint?.received && cedarPoint.received_date === dateInDays(-1) &&
      !cedarPoints.isConnected && parkPoints.isConnected &&
      document.querySelector('[aria-label="Points for Cedar Hotel"] [aria-label="Available points"]')?.textContent?.includes('ReceivedYes'),
      'Mark Received should update an existing award and refresh both columns')
    check(paidRow?.firstElementChild?.textContent === '$' && pointsRow?.firstElementChild?.querySelector('svg') &&
      pointsRow.querySelector('time')?.dateTime === dateInDays(-1) && pointsRow.textContent?.includes('15,000') &&
      [...pointsRow.children].every((cell, index) => Math.abs(cell.getBoundingClientRect().left -
        paidRow.children[index].getBoundingClientRect().left) < 1), 'The points receipt should align with the paid invoice columns')
  } finally {
    commissionApi.updatePoint = initialUpdatePoint
  }
  click('Mark Received', parkPoints)
  const receiptDetails = document.querySelector('dialog[open]')
  const receivedAmount = receiptDetails?.querySelector<HTMLInputElement>('input[type="number"]')
  check(receiptDetails && receivedAmount && receiptDetails.querySelector('input[type="date"]')?.getAttribute('value') === todayDate &&
    receiptDetails.textContent?.includes('Park Hotel'),
    'Mark Received should ask for the amount when one is missing')
  setText(receivedAmount, '8000')
  click('Confirm', receiptDetails)
  await tick()
  check(newPipelineBooking.points.some(point => point.hotel_line_item_id === 'summary-points-tbd' && point.received &&
    point.points === 8000 && point.received_date === todayDate) &&
    !pointsQueue?.isConnected, 'Entering the last amount should save and clear the outstanding card')
  const completedActions = document.querySelector('[aria-label="Booking actions"]')
  const completedBanner = completedActions?.querySelector(completionBannerSelector)
  check(completedActions?.firstElementChild === completedBanner && completedBanner?.querySelector('svg') &&
    completedBanner.textContent?.trim() === 'Booking is complete with all invoices paid',
    'An ended booking with paid invoices and no outstanding points should show a completion banner above vendor cards')
  newPipelineBooking = { ...summaryBooking, id: 'summary-today', meeting_name: 'Summary ending today', depart_date: todayDate }
  await render('/commissions/summary-today', 'Summary ending today')
  const operatingBanner = document.querySelector('[aria-label="Booking is currently operating"]')
  const operatingActions = document.querySelector('[aria-label="Booking actions"]')
  check(operatingBanner?.textContent?.trim() === 'Booking is currently operating' &&
    operatingActions?.firstElementChild === operatingBanner &&
    operatingBanner.getBoundingClientRect().width === operatingActions.getBoundingClientRect().width,
    'The operating banner should span only the action column, above the vendor cards')
  const operatingIcon = operatingBanner.querySelector('svg')
  const dmcIcon = findButton('Edit Riviera DMC')?.closest('header')?.querySelector('svg')
  check(operatingIcon?.getBoundingClientRect().width === dmcIcon?.getBoundingClientRect().width && dmcIcon,
    'The operating icon should match the DMC icon on desktop')
  await fit(320)
  check(operatingBanner.getBoundingClientRect().right <= window.innerWidth &&
    operatingIcon?.getBoundingClientRect().width === dmcIcon.getBoundingClientRect().width,
    'The banner should fit on mobile and keep the vendor icon size')
  await fit(1440)
  check(!document.querySelector('[aria-label="Booking actions"] [aria-label="Outstanding points"]') &&
    !document.querySelector('[aria-label="Booking actions"] [aria-label="Needs Invoice"]') &&
    document.querySelector('[aria-label="Booking actions"] [aria-label="Awaiting Payment"]')?.textContent?.includes('Riviera DMC'),
    'An operating meeting should show sent invoices awaiting payment while deferring unsent invoices and points')
  for (const [days, status] of [[1, 'definite'], [29, 'definite'], [30, 'definite'], [42, 'definite'], [7, 'tentative']] as const) {
    const id = `future-booking-${days}`
    const arrival_date = dateInDays(days)
    newPipelineBooking = { ...summaryBooking, id, meeting_name: id, booking_status: status, arrival_date,
      depart_date: dateInDays(days + 2), line_items: summaryBooking.line_items.map(line =>
        line.payment_status === 'cancelled' ? line : { ...line, payment_status: 'pending_booking', invoice_sent_date: null, paid_date: null }) }
    await render(`/commissions/${id}`, id)
    const actions = document.querySelector('[aria-label="Booking actions"]')
    const futureBanner = actions?.querySelector('[aria-label^="Booking is ready"], [aria-label^="Booking is coming soon"]')
    if (status === 'tentative') {
      check(!futureBanner, 'A future Tentative booking should not show a readiness banner')
      continue
    }
    const comingSoon = days < 30
    const startDate = new Date(`${arrival_date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    const expectedMessage = comingSoon ? `Booking is coming soon, starting in ${days} ${days === 1 ? 'day' : 'days'}`
      : `Booking is ready, starting on ${startDate}`
    check(futureBanner?.textContent?.trim() === expectedMessage && actions?.firstElementChild === futureBanner &&
      getComputedStyle(futureBanner).backgroundColor === 'rgb(236, 253, 245)',
      'Future Definite bookings should lead the action column with the appropriate message and color')
  }
  newPipelineBooking = { ...summaryBooking, id: 'delete-booking-fixture', meeting_name: 'Booking to delete' }
  const deleteEvent = commissionApi.deleteEvent
  let deletedEventId: string | undefined
  commissionApi.deleteEvent = async id => { deletedEventId = id }
  await render('/commissions/delete-booking-fixture', 'Booking to delete')
  check(!document.querySelector('[aria-label="Booking is currently operating"]') && !document.querySelector(completionBannerSelector),
    'An ended booking with an unpaid invoice should show neither banner')
  click('Edit booking details')
  const bookingEditor = document.querySelector('dialog[open]')
  const deleteBookingButton = bookingEditor && findButton('Delete Booking', bookingEditor)
  check(bookingEditor && deleteBookingButton && findButton('Save changes', bookingEditor) &&
    deleteBookingButton.getBoundingClientRect().left < findButton('Save changes', bookingEditor)!.getBoundingClientRect().left,
    'The Delete Booking button should sit at the lower left of the edit dialog')
  click('Delete Booking', bookingEditor)
  const confirmationDialog = [...document.querySelectorAll('dialog[open]')].at(-1)
  const confirmationInput = confirmationDialog?.querySelector('input')
  check(confirmationDialog && confirmationDialog !== bookingEditor && confirmationInput &&
    findButton('Delete Booking Permanently', confirmationDialog)?.disabled,
    'Deleting should open a separate confirmation with the dangerous action disabled')
  setText(confirmationInput, 'delete me')
  check(findButton('Delete Booking Permanently', confirmationDialog)?.disabled && !deletedEventId,
    'Deletion should require the exact confirmation phrase')
  setText(confirmationInput, 'DELETE ME')
  click('Delete Booking Permanently', confirmationDialog)
  await tick()
  check(deletedEventId === 'delete-booking-fixture' && !document.querySelector('dialog[open]') &&
    document.querySelector('main h1')?.textContent === 'Bookings',
    'Confirmed deletion should target the current booking and return to the Bookings list')
  commissionApi.deleteEvent = deleteEvent
  commissionApi.getEvent = getBookingEvent
  commissionApi.updateEvent = updateBookingEvent
  commissionApi.updateLineItem = updateBookingLine
  commissionApi.addLineItem = addBookingLine
  commissionApi.deleteLineItem = deleteBookingLine
  commissionApi.addEventNote = addBookingNote
  commissionApi.listEventNotes = listBookingNotes
  commissionApi.listLineItemNotes = listLineNotes
  commissionApi.addLineItemNote = addLineNote
  nimbleApi.listAllCompanies = listCompanies
  nimbleApi.listContactsByCompany = lookupCompanyContacts
  commissionApi.createEvent = createEvent

  await render('/nimble', 'First person')
  check(!document.querySelector('table')?.textContent?.includes('Tags'), 'CRM included the unused Tags column')
  const personLink = document.querySelector<HTMLAnchorElement>('th[data-label="Name"] a')
  check(personLink?.target === '_blank' && personLink.href === 'https://app.nimble.com/#/app/contacts/list/view?id=1' &&
    personLink.querySelector('svg[aria-hidden="true"]')?.checkVisibility(),
    'A person name must show the new-tab icon and open the corresponding Nimble contact')
  const phoneCell = () => document.querySelector('td[data-label="Phone"]')
  check(phoneCell()?.textContent === '(415) 555-0100' && !phoneCell()?.querySelector('[role="img"]'),
    'U.S. phone numbers must display without a country prefix or flag')
  click('Next')
  await tick()
  check(document.querySelector('tbody')?.textContent?.includes('Second person'), 'People pagination did not load page two')
  check(phoneCell()?.querySelector('[role="img"][aria-label="Mexico"]')?.textContent === '🇲🇽' &&
    phoneCell()?.textContent?.includes('+52 998 123 4567'), 'Mexican numbers must use local digit grouping and display a Mexican flag')
  click('Companies')
  await tick()
  check(document.querySelector('thead')?.textContent?.includes('Industry') && !document.querySelector('thead')?.textContent?.includes('Title'), 'Companies did not get a dedicated schema')
  const companyLink = document.querySelector<HTMLAnchorElement>('th[data-label="Company"] a')
  check(companyLink?.target === '_blank' && companyLink.href === 'https://app.nimble.com/#/app/contacts/list/view?id=company',
    'A company name must open the corresponding Nimble contact in a new tab')
  click('Deals')
  await tick()
  click('Next')
  await tick()
  check(document.querySelector('tbody')?.textContent?.includes('Deal page 2'), 'Deals lost pagination when has_more was omitted')
  check(requests.includes('company:1:'), 'Companies inherited People pagination')
  await fit(320)

  await render('/experimental/booking-designs', 'Leadership Retreat')
  for (const [mode, action] of [['Register', 'New booking'], ['Workbench', 'New booking'], ['Pipeline', 'New booking wizard'], ['Agenda', 'Plan a booking'], ['Card gallery', 'Quick add booking']]) {
    click(mode)
    await fit(320)
    click(action)
    const input = [...document.querySelectorAll('form label')].find(label => label.textContent?.includes('Booking name'))?.querySelector('input')
    check(input, `Missing entry flow for ${mode}`)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    flushSync(() => { setter.call(input, `Demo ${mode}`); input.dispatchEvent(new Event('input', { bubbles: true })) })
    if (mode === 'Pipeline') { click('Continue'); click('Continue') }
    click(mode === 'Card gallery' ? 'Add demo booking' : 'Save demo booking')
    await tick()
    check(document.querySelector('[role=status]')?.textContent?.includes(`Added Demo ${mode}`), `Failed to save ${mode} demo booking`)
    check([...document.querySelectorAll('button')].some(button => button.textContent?.includes(`Demo ${mode}`)), `Saved entry absent from ${mode} viewing layout`)
  }
  select('Booking source', 'live')
  await tick()
  check(document.getElementById('root')?.textContent?.includes('Spring summit'), 'Live booking preview failed')

  const newBookingLabLink = document.querySelector<HTMLAnchorElement>('a[href="/experimental/booking-designs/new"]')
  check(newBookingLabLink?.textContent === 'New booking concepts', 'New booking concepts are absent from the Booking Design Lab')
  await render('/experimental/booking-designs/new', 'New booking concepts')
  const bookingInputs = (label: string) => [...document.querySelectorAll('form label')]
    .find(node => node.textContent?.trim().replace(/ \*$/, '') === label)?.control as HTMLInputElement | undefined
  const fillBookingInput = (label: string, value: string) => {
    const input = bookingInputs(label)
    check(input, `Missing booking input: ${label}`)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    flushSync(() => { setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })) })
  }
  const chooseBookingContact = (name: string) => {
    const option = [...document.querySelectorAll('form li')].find(node => node.textContent?.trim() === name)
    check(option, `Missing sample CRM result: ${name}`)
    flushSync(() => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
  }
  const openBookingSection = (name: string) => {
    const button = [...document.querySelectorAll<HTMLButtonElement>('form button')].find(node => node.firstChild?.textContent === name)
    check(button, `Missing booking section: ${name}`)
    flushSync(() => button.click())
  }
  const bookingLayouts = [
    'Single column', 'Compact grid', 'Live summary', 'Accordion', 'Two-step wizard',
    'Section navigator', 'Side drawer', 'Centered dialog', 'Inline composer', 'One field at a time',
  ]
  for (const layout of bookingLayouts) {
    click(layout)
    await tick()
    click('Reset draft')
    if (['Side drawer', 'Centered dialog', 'Inline composer'].includes(layout)) click('New booking')
    if (['Side drawer', 'Centered dialog'].includes(layout)) check(document.querySelector('dialog[open]'), `${layout} did not open`)
    await fit(320)

    click('Change Booking Status. Saved decision: Prospect')
    const tentative = [...document.querySelectorAll('button')].find(button => button.textContent?.includes('Likely but not contracted'))
    check(tentative?.querySelector('span[style]'), `${layout} is missing the original colored dropdown options`)
    flushSync(() => tentative.click())
    check(bookingStatusTrigger('Tentative'), `${layout} did not change the booking status`)
    if (layout === 'One field at a time') click('Continue')
    fillBookingInput('Company', 'Northstar Labs')
    chooseBookingContact('Northstar Labs')
    if (layout === 'One field at a time') click('Continue')
    fillBookingInput('Primary Contact', 'Maya')
    chooseBookingContact('Maya Chen')
    if (layout === 'One field at a time') click('Continue')
    fillBookingInput('Meeting Name', `Demo ${layout}`)

    if (layout === 'Two-step wizard' || layout === 'One field at a time') click('Continue')
    if (layout === 'Accordion' || layout === 'Section navigator') openBookingSection('Dates & destinations')
    fillBookingInput('Start', '2027-03-01')
    fillBookingInput('End', '2027-03-04')
    if (layout === 'One field at a time') click('Continue')
    fillBookingInput('Destinations', 'Cancún, Mexico')
    click('Add')
    if (layout === 'One field at a time') click('Continue')
    if (layout === 'Accordion' || layout === 'Section navigator') openBookingSection('Considering')
    click('hotel')
    if (layout === 'One field at a time') click('Continue')
    await fit(1440)
    click('Create demo booking')
    const confirmation = document.querySelector('[role="status"]')?.parentElement
    check(confirmation?.textContent?.includes(`Demo ${layout}`) && confirmation.textContent.includes('Maya Chen') &&
      confirmation.textContent.includes('Cancún, Mexico') && confirmation.textContent.includes('tentative') && confirmation.querySelector('[data-line-type="hotel"]'),
    `${layout} did not capture the complete demo booking`)
  }
  click('Compact grid')
  await tick()
  check(bookingInputs('Meeting Name')?.value === 'Demo One field at a time', 'The draft was lost on switching layouts')
  click('Reset draft')
  click('Create demo booking')
  check(document.querySelector('[role="alert"]')?.textContent?.includes('company'), 'The form did not require a company')
  check(bookingStatusTrigger('Prospect'), 'Reset did not restore Prospect')
  await fit(320)

  await render('/experimental/pipeline-booking-designs', 'Pipeline Booking Design Lab')
  const pipelinePreview = document.querySelector<HTMLElement>('[aria-label="Pipeline booking preview"]')
  const bookingDetails = pipelinePreview?.querySelector<HTMLElement>('[aria-label="Booking details"]')
  check(pipelinePreview && bookingDetails && !bookingDetails.querySelector('input') && bookingDetails.textContent?.includes('Northstar Labs'),
    'Pipeline intake should appear as a locked details card')
  await fit(1440)
  const bookingWork = pipelinePreview.querySelector('[aria-label="Booking work"]')
  check(bookingWork && getComputedStyle(bookingDetails.parentElement!).position === 'sticky' &&
    bookingDetails.getBoundingClientRect().left < bookingWork.getBoundingClientRect().left,
    'The booking card should stay in the left column on desktop')
  await fit(320)
  click('Edit booking details')
  const editIntakeDialog = document.querySelector('dialog[open]')
  const intakeCompany = editIntakeDialog?.querySelector<HTMLInputElement>('#booking-company')
  check(editIntakeDialog && intakeCompany, 'Edit should open intake in a separate dialog')
  const editLabels = Array.from(editIntakeDialog.querySelector('form')!.children).slice(0, 7)
    .map(field => field.firstElementChild?.textContent?.trim()).join('|')
  check(editLabels === 'Company *|Primary Contact|Meeting Dates|Destination|Considering|Peak Rooms|Meeting Name *',
    'Workbench edit fields should follow the New Booking field order')
  setText(intakeCompany, 'Northstar Events')
  click('Save demo details', editIntakeDialog)
  check(!document.querySelector('dialog[open]') && bookingDetails.textContent?.includes('Northstar Events'), 'Saving demo details did not update the locked card')
  click('Change Booking Status. Saved decision: Tentative', pipelinePreview)
  const definiteOption = [...pipelinePreview.querySelectorAll('header ul button')].find(option => option.textContent?.includes('Contracted / booked'))
  check(definiteOption, 'The status badge did not open the shared status dropdown')
  flushSync(() => (definiteOption as HTMLButtonElement).click())
  const celebration = document.querySelector('[role="dialog"][aria-label="Definite!"]')
  check(celebration?.textContent?.includes('confetti-rise'), 'Changing to Definite should play the existing celebration')
  click('Continue →', celebration)
  check(bookingStatusTrigger('Definite', pipelinePreview), 'Changing status should update the badge')
  click('Focused tabs')
  await tick()
  click('Hotels & RFPs', pipelinePreview)
  click('Reviewed Desert House Resort', pipelinePreview)
  check(findButton('Reviewed Desert House Resort', pipelinePreview)?.getAttribute('aria-pressed') === 'true', 'The venue could not be marked reviewed')
  click('Activity first')
  await tick()
  const pipelineNote = pipelinePreview.querySelector('textarea')
  check(pipelineNote, 'The activity-first layout is missing its note composer')
  setText(pipelineNote, 'Confirm the updated dates before requesting rates.')
  click('Add note', pipelinePreview)
  check(pipelinePreview.textContent?.includes('Confirm the updated dates before requesting rates.'), 'The note did not appear in activity')
  click('Planning checklist')
  await tick()
  check(pipelinePreview.querySelector('details[open] summary')?.textContent?.includes('1/3 done') &&
    pipelinePreview.textContent?.includes('1/2 reviewed') && pipelinePreview.textContent?.includes('3 notes') &&
    bookingDetails.textContent?.includes('Northstar Events'), 'Switching concepts should preserve booking details, notes and reviewed venues')
  const nextAction = pipelinePreview.querySelector<HTMLInputElement>('details[open] input[type="checkbox"]')
  check(nextAction, 'Planning checklist did not expose the next actions')
  flushSync(() => nextAction.click())
  check(pipelinePreview.querySelector('details[open] summary')?.textContent?.includes('2/3 done'), 'Checking off an action did not update the completion count')
  await fit(320)

  await render('/experimental/commission-grouping', 'Commission Grouping Lab')
  await fit(320)
  const grouping = document.querySelector('[aria-label="Grouping design preview"]')!
  const summary = () => grouping.querySelector('p[role="status"]')?.textContent || ''
  const radio = async (label: string) => {
    const choice = [...grouping.querySelectorAll('label')].find(node => node.querySelector('input[type="radio"]') &&
      node.textContent?.trim().startsWith(label))?.querySelector('input')
    check(choice, `Missing grouping option: ${label}`)
    flushSync(() => choice.click())
    await tick()
  }
  const disclose = (label: string) => {
    const disclosure = [...grouping.querySelectorAll('summary')].find(node => node.textContent?.trim().startsWith(label))
    check(disclosure, `Missing grouping disclosure: ${label}`)
    disclosure.click()
  }
  select('Period', 'month')
  check(summary().includes('month buckets'), 'Icon selects did not update the sample chart')
  click('Date + scale')
  await tick()
  await radio('Year')
  check(summary().includes('1 year bucket'), 'Date + scale did not change the period')
  click('View menu')
  await tick()
  disclose('View')
  await fit(320)
  await radio('Date Commission Paid')
  check(summary().includes('$8,550'), 'View menu did not change the date basis')
  click('Chart footer')
  await tick()
  select('Group Bookings By', 'end_date')
  select('Period', 'quarter')
  check(summary().includes('quarter buckets') && summary().includes('$16,050'), 'The chart footer did not update both settings')
  click('Settings drawer')
  await tick()
  click('Chart settings', grouping)
  check(grouping.querySelector('dialog[open]'), 'Chart settings drawer did not open')
  await fit(320)
  await radio('Month')
  click('Done', grouping)
  check(!grouping.querySelector('dialog[open]') && summary().includes('month buckets'), 'The settings drawer did not apply the period')

  await fit(1440)
  const lifecycleLink = document.querySelector<HTMLAnchorElement>('aside a[href="/commissions/lifecycle"]')
  check(lifecycleLink?.getAttribute('aria-label') === 'Booking Lifecycle', 'Booking Lifecycle is missing from primary navigation')
  check(lifecycleLink.closest('li')?.nextElementSibling?.querySelector('button[aria-label="Experimental"]'),
    'Booking Lifecycle must sit directly above Experimental')
  flushSync(() => lifecycleLink!.click())
  await tick()
  check(document.querySelector('main h1')?.textContent === 'Booking Lifecycle', 'The desktop Booking Lifecycle link did not navigate')
  const cards = [...document.querySelectorAll('[aria-label="Booking lifecycle stages"] article')]
  check(cards.map(card => card.querySelector('h2')?.textContent).join(',') ===
    'Complete,Awaiting Payment,Needs Invoice,Operating,Coming Soon,Booked,In Pipeline,On Hold,Lost,Needs Attention',
    'The reference page is missing lifecycle stages')
  const backgrounds = () => cards.map(card => getComputedStyle(card).backgroundColor)
  const lightBackgrounds = backgrounds()
  check(cards.every(card => card.querySelector('p')?.textContent?.trim()) &&
    cards.filter(card => card.querySelector('[data-exception]')).length === 3 &&
    new Set(lightBackgrounds).size === 1, 'The lifecycle guide must show three exception chips on neutral panels')
  click('Use dark theme')
  check(new Set(backgrounds()).size === 1 && backgrounds()[0] !== lightBackgrounds[0],
    'Lifecycle panels must use the dark neutral surface')
  await fit(320)
  click('Use light theme')
  await fit(1440)
  check(document.querySelector('aside a[aria-label="Booking Lifecycle"]')?.getAttribute('aria-current') === 'page',
    'The lifecycle route must be marked active in desktop navigation')

  const homePipelineBookings = [{
    ...data[0], booking_status: 'prospect' as const, arrival_date: dateInDays(16), depart_date: dateInDays(18),
    primary_contact_name: 'Maya Chen', hotels_considered: [hotel('Legacy Selected Grand', 'considered', true)],
    line_items: [{ ...prospectVendor, resort_hotel: 'Commission Line Hotel' }],
  }, {
    ...data[1], booking_status: 'tentative' as const, arrival_date: dateInDays(24), depart_date: dateInDays(25),
    destinations: [], hotels_considered: [hotel('Candidate Lodge', 'considered')],
    line_items: [{ ...data[1].line_items[0], payment_status: 'pending_booking' as const, invoice_sent_date: null, paid_date: null }],
  }]
  const homeNeedsInvoice = {
    ...data[0], id: 'home-needs-invoice', meeting_name: 'Meeting to invoice', arrival_date: dateInDays(-10), depart_date: dateInDays(-8),
    line_items: [{ ...data[0].line_items[0], id: 'invoice-dmc', line_type: 'dmc' as const,
      company_name: 'Coastal Meetings', payment_status: 'upcoming' as const, invoice_sent_date: null }],
  }
  const homeAwaitingPayment = {
    ...data[1], id: 'home-payment', meeting_name: 'Meeting with an unpaid invoice', arrival_date: dateInDays(-60), depart_date: dateInDays(-58),
    line_items: [{ ...data[1].line_items[0], id: 'unpaid-dmc', line_type: 'dmc' as const,
      company_name: 'CONNECT', payment_status: 'invoiced' as const, invoice_sent_date: dateInDays(-28) },
    { ...data[1].line_items[0], id: 'unpaid-hotel', resort_hotel: 'Fixture Resort', hotel_flag: 'Hyatt',
      hotel_points_status: 'contracted_known' as const,
      payment_status: 'invoiced' as const, invoice_sent_date: todayDate }],
    points: [{ ...data[0].points[0], id: 'home-points', event_id: 'home-payment', hotel_line_item_id: 'unpaid-hotel',
      points: 12000, received: false }],
  }
  const homeUndatedInvoice = {
    ...homeAwaitingPayment, id: 'home-missing-invoice-date', meeting_name: 'Meeting with no invoice date',
    line_items: [
      { ...homeAwaitingPayment.line_items[0], id: 'undated-dmc', company_name: 'AMSTAR', invoice_sent_date: null },
      { ...homeAwaitingPayment.line_items[1], id: 'paid-hotel', resort_hotel: 'Already Paid Hotel',
        payment_status: 'paid' as const, paid_date: todayDate },
    ],
    points: [],
  }
  commissionApi.listEvents = async () => [...homePipelineBookings, homeNeedsInvoice, homeAwaitingPayment, homeUndatedInvoice]
  await render('/dashboard', 'Meeting with an unpaid invoice')
  const homeFrameColors = [
    ['Pipeline bookings', 'rgb(148, 112, 41)'], ['Needs Invoice', 'rgb(185, 28, 28)'],
    ['Awaiting Payment', 'rgb(180, 83, 9)'], ['Outstanding Points', 'rgb(185, 28, 28)'],
  ] as const
  for (const [label, expectedColor] of homeFrameColors) {
    const queue = document.querySelector(`section[aria-label="${label}"]`)
    const header = queue?.querySelector('header')
    const record = queue?.querySelector('li > a')
    check(header && record && getComputedStyle(record).boxShadow.includes(expectedColor),
      `${label} must use its stage color on the record edge`)
    if (label === 'Needs Invoice' || label === 'Awaiting Payment' || label === 'Outstanding Points') {
      const icon = header.querySelector('[data-home-queue-icon]')
      check(getComputedStyle(header).backgroundColor !== expectedColor && icon &&
        icon.getAttribute('aria-hidden') === 'true' && icon.getBoundingClientRect().width === 32 &&
        getComputedStyle(icon).color === expectedColor, `${label} should use a muted header and a prominent action icon`)
    } else {
      check(getComputedStyle(header).backgroundColor === expectedColor, `${label} should retain its header color`)
    }
  }
  const pipelineHeader = document.querySelector('[aria-label="Pipeline bookings"] header')!
  check(getComputedStyle(pipelineHeader.querySelector('h2')!).color === 'rgb(255, 255, 255)' &&
    getComputedStyle(pipelineHeader.querySelector('a')!).color === 'rgb(255, 255, 255)',
    'The pipeline should use white heading and link text')
  const homeSpring = document.querySelector('main a[href="/commissions/spring"]')
  const homeFall = document.querySelector('main a[href="/commissions/fall"]')
  check(homeSpring?.textContent?.includes('Commission Line Hotel') && homeFall?.textContent?.includes('Austin, TX') &&
    homeSpring.querySelector('time'), 'The entire pipeline card must link the booking and show its hotel or destination')
  const prospectPill = homeSpring?.querySelector('[data-pipeline-status="Prospect"]')
  const tentativePill = homeFall?.querySelector('[data-pipeline-status="Tentative"]')
  check(prospectPill?.textContent === 'Prospect' && tentativePill?.textContent === 'Tentative' &&
    getComputedStyle(prospectPill).backgroundColor === 'rgb(226, 232, 240)' &&
    getComputedStyle(tentativePill).backgroundColor === 'rgb(254, 243, 199)' &&
    [prospectPill, tentativePill].every(pill => {
      const dot = pill.querySelector('[aria-hidden="true"]')
      return dot && getComputedStyle(dot).backgroundColor === getComputedStyle(pill).color && dot.checkVisibility()
    }), 'Home pipeline cards must show slate Prospect and amber Tentative pills with matching dots')
  check(!document.querySelector('main .recharts-wrapper') && !document.querySelector('main')?.textContent?.includes('Welcome'),
    'Home must go directly to the operational board')
  const needsInvoiceCard = document.querySelector('[aria-label="Needs Invoice"] li > a[href="/commissions/home-needs-invoice"]')
  const awaitingPaymentCard = document.querySelector('[aria-label="Awaiting Payment"] li > a[href="/commissions/home-payment"]')
  check(needsInvoiceCard?.textContent?.startsWith('Meeting to invoiceCoastal Meetings') &&
    awaitingPaymentCard?.textContent?.startsWith('Meeting with an unpaid invoiceCONNECT') &&
    !awaitingPaymentCard.textContent.includes('Northstar Labs') && !needsInvoiceCard.textContent?.includes('Client ·') &&
    [...awaitingPaymentCard.querySelectorAll('time')].map(time => time.dateTime).join(',') === `${dateInDays(-58)},${dateInDays(-28)}`,
    'Invoice cards must show the meeting name and payer without a redundant client line')
  const sameMeetingCards = [...document.querySelectorAll('[aria-label="Awaiting Payment"] li > a[href="/commissions/home-payment"]')]
  check(sameMeetingCards.length === 2 && sameMeetingCards[1].textContent?.startsWith('Meeting with an unpaid invoiceFixture Resort') &&
    sameMeetingCards[1].lastElementChild?.lastElementChild?.textContent === 'Age0 days',
    'Home must show a separate Awaiting Payment card for a hotel invoiced today')
  const undatedLink = 'li > a[href="/commissions/home-missing-invoice-date"]'
  const undatedCards = [...document.querySelectorAll(`[aria-label="Needs Attention"] ${undatedLink}`)]
  check(undatedCards.length === 1 && undatedCards[0].textContent?.includes('Meeting with no invoice date') &&
    undatedCards[0].textContent?.includes('Verify the missing invoice or receipt date.') &&
    !document.querySelector(`[aria-label="Needs Invoice"] ${undatedLink}`) &&
    !document.querySelector(`[aria-label="Awaiting Payment"] ${undatedLink}`),
    'An invoice recorded as sent with a missing date belongs in Needs Attention on Home')
  check(document.querySelector('[aria-label="Pipeline bookings"] header a')?.textContent === 'See all Bookings' &&
    ['Needs Invoice', 'Awaiting Payment'].every(label =>
      document.querySelector(`[aria-label="${label}"] header a`)?.textContent === 'See all invoices'),
    'Home queue links should use the short Bookings and Invoices labels')
  for (const [card, days] of [[needsInvoiceCard, 8], [awaitingPaymentCard, 28]] as const) {
    const [meetingEndField, invoicedField, ageField] = [...card.lastElementChild!.children]
    check(ageField?.textContent === `Age${days} days` && getComputedStyle(ageField).textAlign === 'right' &&
      ageField.getBoundingClientRect().top === meetingEndField.getBoundingClientRect().top &&
      ageField.getBoundingClientRect().left > invoicedField.getBoundingClientRect().left,
      'Both invoice queues must show a right-aligned age field beside the dates')
  }
  check(!document.querySelector('[aria-label="Upcoming meetings"]'), 'Upcoming meetings should not show alongside invoice work')
  const newBookingLink = document.querySelector<HTMLAnchorElement>('header a[href="/bookings/new"]')
  const homePoints = document.querySelector('[aria-label="Invoice follow-ups"] [aria-label="Outstanding Points"]')
  const homeHotelPoints = homePoints?.querySelector('a[href="/commissions/home-payment"]')
  check(homePoints?.previousElementSibling?.getAttribute('aria-label') === 'Awaiting Payment' &&
    homeHotelPoints?.textContent?.includes('Fixture Resort · Hyatt') && homeHotelPoints.textContent.includes('12,000 points') &&
    homePoints.querySelector('header a')?.getAttribute('href') === '/points',
    'Home should show the matching hotel points and booking link directly below Awaiting Payment')
  check(newBookingLink?.innerText.trim() === 'Create New Booking' &&
    newBookingLink.nextElementSibling?.classList.contains('ta-theme-toggle') &&
    !document.querySelector('main a[href="/bookings/new"]'),
    'Home should have one Create New Booking action in the global header')
  const homeBookingSearch = document.querySelector<HTMLInputElement>('[aria-label="Invoice follow-ups"] input[role="combobox"]')
  check(homeBookingSearch && homeBookingSearch.closest('.ta-panel')?.previousElementSibling === null,
    'Booking search should be the first card in its Home column')
  const homeSearchLabel = homeBookingSearch.labels?.[0]
  check(homeSearchLabel && getComputedStyle(homeSearchLabel).backgroundColor === 'rgb(48, 46, 50)' &&
    getComputedStyle(homeSearchLabel).color === 'rgb(255, 255, 255)',
    'Home search should use the charcoal frame with a white label')
  const searchHome = (value: string) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    flushSync(() => {
      homeBookingSearch.focus()
      setValue.call(homeBookingSearch, value)
      homeBookingSearch.dispatchEvent(new Event('input', { bubbles: true }))
    })
    return [...document.querySelectorAll('[role="listbox"][aria-label="Matching bookings"] [role="option"]')]
  }
  for (const query of ['spring summit', 'northstar labs', 'commission line hotel', 'maya chen']) {
    check(searchHome(query).some(option => option.textContent?.includes('Spring summit')), `Booking search did not match ${query}`)
  }
  check(!searchHome('Candidate Lodge').length && !searchHome('Legacy Selected Grand').length,
    'Home search should ignore legacy hotel candidates and selections')
  check(searchHome('Fixture Resort').filter(option => option.textContent?.includes('Meeting with an unpaid invoice')).length === 1,
    'Home search must include invoice bookings and list each match once')
  check(searchHome('Maya Chen')[0]?.textContent?.trim().endsWith('Prospect') &&
    searchHome('Meeting with an unpaid invoice')[0]?.textContent?.trim().endsWith('Complete'),
    'Home booking results should display the meeting status independently of outstanding invoices')
  check(searchHome('no matching booking').length === 0 && document.querySelector('[role="status"]')?.textContent?.includes('No bookings found'),
    'Home booking search should show an empty state')
  searchHome('maya chen')
  await fit(320)
  const sendSearchKey = (key: string) => flushSync(() => homeBookingSearch.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })))
  sendSearchKey('Escape')
  check(homeBookingSearch.getAttribute('aria-expanded') === 'false', 'Escape should close the Home search dropdown')
  sendSearchKey('ArrowDown')
  check(Boolean(homeBookingSearch.getAttribute('aria-activedescendant')), 'Arrow keys should highlight a booking')
  sendSearchKey('Enter')
  await tick()
  check(document.querySelector('[aria-label="Booking summary"]') && document.querySelector('main h1')?.textContent === 'Spring summit',
    'Selecting a Home search result should open the booking')
  await fit(1440)
  await render('/invoices?lifecycle=awaiting_payment&test=missing-sent-date', 'Meeting with an unpaid invoice')
  check(!document.querySelector('tbody')?.textContent?.includes('AMSTAR'), 'Awaiting Payment must require a recorded sent date')
  await render('/invoices?lifecycle=needs_invoice&test=missing-sent-date', 'Meeting to invoice')
  check(document.querySelector('tbody')?.textContent?.includes('Coastal Meetings') &&
    !document.querySelector('tbody')?.textContent?.includes('AMSTAR'), 'Needs Invoice must show the actually unsent invoice')
  await render('/invoices?lifecycle=needs_review&test=missing-sent-date', 'Meeting with no invoice date')
  check(document.querySelector('tbody')?.textContent?.includes('AMSTAR') &&
    !document.querySelector('tbody')?.textContent?.includes('Already Paid Hotel'), 'Needs Attention must show the sent invoice with the missing date')
  commissionApi.listEvents = async () => [...homePipelineBookings, homeNeedsInvoice]
  await render('/dashboard?test=one-queue', 'Meeting to invoice')
  check(document.querySelector('[aria-label="Needs Invoice"]') && !document.querySelector('[aria-label="Awaiting Payment"]') &&
    !document.querySelector('[aria-label="Upcoming meetings"]'), 'Only nonempty invoice queues should show')
  commissionApi.listEvents = async () => [...homePipelineBookings, ...[6, 2, 4, 1, 5, 3].map(days => ({
    ...data[0], id: `upcoming-${days}`, meeting_name: `Booked meeting ${days}`,
    arrival_date: dateInDays(days), depart_date: dateInDays(days + 1), line_items: [],
  }))]
  await render('/dashboard?test=clear-queues', 'Booked meeting 5')
  const upcomingLinks = [...document.querySelectorAll('[aria-label="Upcoming meetings"] li > a')]
  check(upcomingLinks.map(link => link.getAttribute('href')).join(',') ===
    [1, 2, 3, 4, 5].map(day => `/commissions/upcoming-${day}`).join(',') &&
    !document.querySelector('[aria-label="Needs Invoice"]') && !document.querySelector('[aria-label="Awaiting Payment"]') &&
    document.querySelector('[aria-label="Upcoming meetings"] header a')?.textContent === 'See all Bookings',
    'With no invoice work, Home must show the next five booked meetings in order')

  await fit(1440)
  const desktopNav = document.querySelector('aside nav')!
  check(desktopNav.querySelector('[aria-label="CRM"]'), 'CRM must remain in desktop navigation')
  const experiments = findButton('Experimental', desktopNav)!
  if (experiments.getAttribute('aria-expanded') !== 'true') click('Experimental', desktopNav)
  const homeLabLink = desktopNav.querySelector<HTMLAnchorElement>('a[href="/experimental/home-designs"]')
  check(homeLabLink?.textContent === 'Home Design Lab', 'The Home lab must appear under Experimental')
  check(desktopNav.querySelector('a[href="/experimental/color-standards"]')?.textContent === 'Color Standards Lab',
    'The color standards review must appear under desktop Experimental')
  check(desktopNav.querySelector('a[href="/experimental/booking-designs"]')?.checkVisibility() &&
    desktopNav.querySelector('a[href="/experimental/pipeline-booking-designs"]')?.checkVisibility(),
    'Desktop Experimental must retain both Booking design labs')
  flushSync(() => homeLabLink!.click())
  await tick()
  const homeConcepts = document.querySelector('[aria-label="Home design concepts"]')!
  const homeDesigns = ['Board + Desk', 'Action List', 'Split Desk', 'Tabbed Queues', 'Work Board', 'Date Agenda', 'Inbox',
    'Guided Review', 'Priority Grid', 'Compact Register', 'Jump Pad']
  check(homeConcepts.querySelectorAll('button').length === homeDesigns.length, 'The Home lab must keep the original concepts and Board + Desk')
  async function chooseHomeDesign(design: string) {
    click(design, homeConcepts)
    await tick()
    check(document.querySelector('#home-concept-title')?.textContent === design && !document.querySelector('.recharts-wrapper'),
      `The ${design} concept did not load without a commission chart`)
  }
  for (const design of homeDesigns) {
    await chooseHomeDesign(design)
    await fit(320)
  }
  await fit(1440)
  await chooseHomeDesign('Board + Desk')
  const pipelinePanel = document.querySelector('[aria-label="Pipeline bookings"]')!
  const invoicePanel = document.querySelector('[aria-label="Invoice follow-ups"]')!
  const [needsInvoice, awaitingPayment] = [...invoicePanel.querySelectorAll('section')]
  check(pipelinePanel.getBoundingClientRect().right < invoicePanel.getBoundingClientRect().left &&
    needsInvoice.getBoundingClientRect().bottom < awaitingPayment.getBoundingClientRect().top,
    'Board + Desk must put pipeline on the left and stack the invoice queues on the right')
  check(new Set([pipelinePanel, needsInvoice, awaitingPayment].map(panel => getComputedStyle(panel).backgroundColor)).size === 1 &&
    new Set([pipelinePanel, needsInvoice, awaitingPayment].map(panel => getComputedStyle(panel.querySelector('header')!).backgroundColor)).size === 3,
    'Board + Desk should use neutral panels with colored queue headers')
  const pipelineCard = pipelinePanel.querySelector('li > button')!
  const [companyHeading, meetingHeading] = pipelineCard.firstElementChild!.firstElementChild!.children
  const startDate = pipelineCard.querySelector('time')!
  check(companyHeading.textContent === 'Northstar Labs' &&
    meetingHeading.textContent === 'Annual Board Meeting' &&
    companyHeading.getBoundingClientRect().bottom <= meetingHeading.getBoundingClientRect().top &&
    pipelineCard.textContent?.includes('Tentative') && pipelineCard.textContent?.includes('Miami, FL') &&
    getComputedStyle(startDate).textAlign === 'right' && startDate.dateTime === dateInDays(18),
    'Pipeline cards must show company, meeting, location, right-aligned start date, and actual status')
  await chooseHomeDesign('Action List')
  click('Sales Leadership Retreat')
  check(document.querySelector('dialog[open]')?.textContent?.includes('Copper House Resort'), 'Example items must open a preview')
  click('Close example')
  await tick()
  await chooseHomeDesign('Tabbed Queues')
  click('In Pipeline (4)')
  check(findButton('Annual Board Meeting') && !findButton('Sales Leadership Retreat'), 'Tabbed queues must switch the active work')
  await chooseHomeDesign('Inbox')
  const inboxBooking = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="Inbox items"] button')]
    .find(button => button.textContent?.startsWith('Annual Board Meeting'))
  check(inboxBooking, 'The inbox must include pipeline bookings')
  flushSync(() => inboxBooking.click())
  check(document.querySelector('[aria-label="Selected item preview"] h3')?.textContent === 'Annual Board Meeting',
    'Inbox selection must update the preview')
  await chooseHomeDesign('Guided Review')
  click('Next item')
  check(document.querySelector('main [role="status"]')?.textContent === 'Item 2 of 3', 'Guided review must advance one item')
  await chooseHomeDesign('Compact Register')
  check(document.querySelector('main table tbody')?.querySelectorAll('tr').length === 10, 'The compact register must contain every example item')

  commissionApi.listEvents = async () => [{
    ...data[0], id: 'live-pipeline', meeting_name: 'Live future opportunity', booking_status: 'prospect',
    arrival_date: dateInDays(20), depart_date: dateInDays(23),
    hotels_considered: [hotel('Legacy live hotel', 'winner')],
    line_items: [{ ...data[0].line_items[0], resort_hotel: 'Commission line live hotel' }],
  }, {
    ...data[1], id: 'live-unbilled', meeting_name: 'Live invoice to send', arrival_date: dateInDays(-8), depart_date: dateInDays(-4),
    line_items: [{ ...data[1].line_items[0], id: 'live-unbilled-line', payment_status: 'upcoming', invoice_sent_date: null }],
  }, {
    ...data[1], id: 'live-unpaid', meeting_name: 'Live delayed payment', arrival_date: dateInDays(-40), depart_date: dateInDays(-30),
    line_items: [{ ...data[1].line_items[0], id: 'live-unpaid-line', payment_status: 'invoiced', invoice_sent_date: dateInDays(-15) }],
  }]
  select('Preview data', 'live')
  await tick()
  check(['/commissions/live-pipeline', '/commissions/live-unbilled', '/commissions/live-unpaid'].every(path =>
    document.querySelector(`main table a[href="${path}"]`)), 'Live preview must link both queues and the pipeline to their actual bookings')
  await chooseHomeDesign('Board + Desk')
  const livePipeline = document.querySelector('[aria-label="Pipeline bookings"]')
  check(livePipeline?.textContent?.includes('Commission line live hotel') && livePipeline?.textContent?.includes('Prospect') &&
    livePipeline.querySelector('a[href="/commissions/live-pipeline"]'), 'The combined layout must show the hotel commission line and link the live booking')
  const pipelineShortcut = document.querySelector<HTMLAnchorElement>('main a[href="/commissions/list?lifecycle=in_pipeline"]')
  check(pipelineShortcut, 'Home lab needs a deep link to the pipeline filter')
  flushSync(() => pipelineShortcut.click())
  await tick()
  check(findButton('Live future opportunity') && !findButton('Live invoice to send') &&
    findButton('In Pipeline')?.getAttribute('aria-pressed') === 'true', 'Pipeline shortcut did not open the filtered Bookings view')
  await render('/invoices?lifecycle=needs_invoice', 'Live invoice to send')
  await tick()
  check(!document.querySelector('tbody')?.textContent?.includes('Live delayed payment') &&
    findButton('Needs Invoice')?.getAttribute('aria-pressed') === 'true', 'Invoice shortcut did not open only the Needs Invoice queue')
  document.getElementById('result')!.textContent = 'PASS: TailAdmin shell, filters, tables, CRM pagination, booking design labs'
}
void run().catch(error => { document.getElementById('result')!.textContent = `FAIL: ${error instanceof Error ? error.message : String(error)}` })
