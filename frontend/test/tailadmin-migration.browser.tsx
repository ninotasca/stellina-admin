import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { MemoryRouter } from 'react-router-dom'
import { ApplicationRoutes } from '../src/app/routes'
import { AuthContext, type AuthContextValue } from '../src/platform/auth/auth-context'
import { commissionApi } from '../src/features/commissions/api'
import type { CommissionEventWithLineItems, CommissionPointsRow, HotelConsidered } from '../src/features/commissions/types'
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
  id: 'spring-points', event_id: 'spring', point_type: 'Marriot Bonvoy', notes: 'Double rewards offered', points: 900,
  received: false, created_at: '', updated_at: '',
}]
let lastPointPatch: Parameters<typeof commissionApi.updatePoint>[1] | undefined
commissionApi.updatePoint = async (_id, patch) => {
  lastPointPatch = patch
  return { ...data[0].points[0], ...patch }
}
commissionApi.listEvents = async () => data
commissionApi.getEvent = async id => data.find(event => event.id === id) ?? data[0]
commissionApi.listLineItemNotes = async () => []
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
  event_arrival_date: row.arrival_date, event_depart_date: '2000-01-01', point_type: index === 0 ? 'Marriot Bonvoy' : 'Hotel loyalty',
  notes: index === 0 ? 'Double rewards offered' : '', points: 900,
})) as CommissionPointsRow[]
commissionApi.listAllPoints = async () => [...trackedPoints, {
  ...trackedPoints[0], id: 'same-day-points', event_meeting_name: 'Meeting ends today',
  event_depart_date: todayDate, point_type: 'Hilton', notes: '',
}, {
  ...trackedPoints[0], id: 'undated-points', event_meeting_name: 'Undated meeting',
  event_depart_date: null, point_type: 'Hilton', notes: '',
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
  const page = document.documentElement
  if (page.scrollWidth > page.clientWidth + 1) {
    const offenders = [...document.querySelectorAll('main *')].filter(node => {
      const parent = node.closest('.ta-ruler')
      return !parent && node.getBoundingClientRect().right > page.clientWidth + 1
    }).slice(0, 6).map(node => node.tagName + '.' + node.getAttribute('class'))
    throw new Error(`Horizontal page overflow at ${width}px (${page.scrollWidth}px) on ${document.querySelector('h1')?.textContent}: ${offenders.join(', ')}`)
  }
}

async function run() {
  await render('/login', 'Sign in with Google', 'anonymous')
  await fit(320)
  check(getComputedStyle(document.querySelector('aside')!).display === 'none', 'Mobile sign-in should show the form first')
  await fit(1440)
  check(getComputedStyle(document.querySelector('aside')!).display !== 'none', 'Desktop sign-in should show the photograph beside the form')
  await render('/commissions/list', 'Checking your access', 'loading')
  check(!document.querySelector('.ta-shell'), 'Protected shell must not mount while checking access')
  await render('/commissions/list', 'Access denied', 'authenticated', false)
  await render('/commissions/list', 'Sign in with Google', 'anonymous')
  const dateInDays = (days: number) => new Date(Date.UTC(year, today.getMonth(), today.getDate() + days)).toISOString().slice(0, 10)
  commissionApi.listEvents = async () => [{
    ...data[0], client_company_name: 'Zenith Group', hotels_considered: [
      hotel('Candidate Grand', 'considered'), hotel('Selected Grand', 'winner'),
    ], line_items: [
      ...data[0].line_items, {
        ...data[0].line_items[0], id: 'spring-dmc', line_type: 'dmc', payment_status: 'paid', commission_amount: '9876543',
      },
    ],
  }, { ...data[1], depart_date: null, hotels_considered: [hotel('Candidate Lodge', 'considered')] }, {
    ...data[1], id: 'soon', meeting_name: 'Upcoming retreat', arrival_date: dateInDays(14), depart_date: dateInDays(15),
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming' }],
  }, {
    ...data[1], id: 'operating', meeting_name: 'Ends today', arrival_date: dateInDays(-2), depart_date: todayDate,
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming' }, { ...data[0].line_items[0], payment_status: 'invoiced' }],
  }, {
    ...data[1], id: 'ended', meeting_name: 'Recently ended', arrival_date: dateInDays(-3), depart_date: dateInDays(-1),
    line_items: [{ ...data[1].line_items[0], payment_status: 'upcoming', invoice_sent_date: null }],
  }, {
    ...data[0], id: 'awaiting', meeting_name: 'Awaiting invoice payment', arrival_date: dateInDays(-4), depart_date: dateInDays(-2),
    line_items: [{ ...data[0].line_items[0], invoice_sent_date: dateInDays(-1) }],
  }, {
    ...data[1], id: 'later', meeting_name: 'Later retreat', arrival_date: dateInDays(45), depart_date: dateInDays(46),
  }, {
    ...data[1], id: 'review', meeting_name: 'Undated booking', arrival_date: null, depart_date: null, line_items: [],
  }, {
    ...data[1], id: 'completed', meeting_name: 'Completed booking', arrival_date: dateInDays(-12), depart_date: dateInDays(-10),
  }]
  await render('/commissions/list', 'Spring summit')
  commissionApi.listEvents = async () => data
  check([...document.querySelectorAll('thead th button')].map(cell => cell.textContent).join(',') ===
    'Company Name,Meeting Name,Status,Start,Location,Lines,Total', 'Bookings columns are out of order')
  check(document.querySelector('thead th[aria-sort="ascending"]')?.textContent === 'Start', 'Bookings must sort by Start ascending by default')
  const springRow = findButton('Spring summit')!.closest('tr')!
  const bookingCompanyLink = springRow.querySelector<HTMLAnchorElement>('[data-label="Company Name"] a')
  const bookingMeetingButton = findButton('Spring summit', springRow)!
  check(bookingCompanyLink?.getAttribute('href') === '/commissions/spring' &&
    (['fontFamily', 'fontSize', 'fontWeight'] as const).every(property =>
      getComputedStyle(bookingCompanyLink)[property] === getComputedStyle(bookingMeetingButton)[property]),
    'Company name must link to the same booking and match the meeting name typography')
  check(springRow.querySelector('[data-label="Location"]')?.textContent === 'Selected Grand' &&
    findButton('Fall summit')?.closest('tr')?.querySelector('[data-label="Location"]')?.textContent === 'Austin, TX',
    'Bookings must show the selected hotel and fall back to the destination for unselected hotels')
  const bookingTotal = springRow.querySelector('[data-label="Total"] span')
  const grandTotal = document.querySelector('tfoot [data-label="Total"] span')
  function checkBookingTotals() {
    check(bookingTotal?.textContent === '$9,877,793' && grandTotal &&
      [bookingTotal, grandTotal].every(amount => getComputedStyle(amount).whiteSpace === 'nowrap'),
      'Large booking totals and the grand total must stay on one line')
  }
  checkBookingTotals()
  const linesCell = springRow.querySelector('[data-label="Lines"]')
  const dateLifecycleDot = findButton('Upcoming retreat')?.closest('tr')?.querySelector<HTMLElement>('[data-label="Company Name"] [role="img"]')
  const lifecycleQuickFilter = findButton('Coming Soon', document.querySelector('[aria-label="Filters in bar"]')!)
    ?.querySelector<HTMLElement>('.ta-chip-swatches span')
  check(!springRow.querySelector('[data-label="Payment"]') && dateLifecycleDot?.getAttribute('aria-label') === 'Coming Soon' &&
    dateLifecycleDot.textContent === '' && lifecycleQuickFilter && dateLifecycleDot.style.backgroundColor === lifecycleQuickFilter.style.backgroundColor &&
    dateLifecycleDot.getBoundingClientRect().right < dateLifecycleDot.nextElementSibling!.getBoundingClientRect().left,
    'The Booking row should show only a lifecycle-colored dot before the company and omit Payment')
  const attentionFixtures = [['Recently ended', '#dc2626'], ['Awaiting invoice payment', '#3b82f6'], ['Undated booking', '#7f1538']] as const
  const attentionRows = attentionFixtures.map(([name, color]) => {
    const row = findButton(name)?.closest('tr')
    check(row?.style.getPropertyValue('--ta-booking-attention-color') === color, `Missing lifecycle tint for ${name}`)
    return row!
  })
  const attentionBackgrounds = attentionRows.map(row => getComputedStyle(row).backgroundColor)
  check(new Set(attentionBackgrounds).size === attentionRows.length && !findButton('Upcoming retreat')?.closest('[data-attention]'),
    'Only bookings that need attention should get distinct row backgrounds')
  const hotelBadge = linesCell?.querySelector('[data-line-type="hotel"]')
  const dmcBadge = linesCell?.querySelector('[data-line-type="dmc"]')
  check(hotelBadge && dmcBadge && linesCell?.textContent?.trim() === 'hoteldmc' &&
    dmcBadge.getBoundingClientRect().top >= hotelBadge.getBoundingClientRect().bottom,
    'Lines should stack the hotel and DMC badges with no count')
  function checkCompactBadges() {
    check([hotelBadge!, dmcBadge!].every(badge => {
      const style = getComputedStyle(badge)
      return style.whiteSpace === 'nowrap' && Number.parseFloat(style.fontSize) <= 10
    }), 'Booking line badges must use compact text on a single line')
  }
  checkCompactBadges()
  const singleLineCells = ['Status', 'Start'].map(label => springRow.querySelector(`[data-label="${label}"]`)!)
  check(singleLineCells.every(cell => cell.getBoundingClientRect().width === 112 &&
    getComputedStyle(cell.firstElementChild!).whiteSpace === 'nowrap'), 'Booking status and date columns must have fixed widths and stay on one line')
  const startDates = springRow.querySelectorAll<HTMLTimeElement>('[data-label="Start"] time')
  check(startDates.length === 1 && startDates[0].dateTime === `${year}-03-08`, 'The Start column must show only the start date')
  click('Start')
  const sortedStartDates = [...document.querySelectorAll<HTMLTimeElement>('tbody [data-label="Start"] time')]
    .map(date => date.dateTime)
  check(document.querySelector('thead th[aria-sort="descending"]')?.textContent === 'Start' &&
    sortedStartDates.length > 1 && sortedStartDates.every((date, index) => index === 0 || sortedStartDates[index - 1] >= date),
    'Start should sort chronologically')
  click('Company Name')
  check(document.querySelector('tbody tr [data-label="Company Name"]')?.textContent === 'Northstar Labs', 'Company Name did not sort')
  const bookingDisclosure = findButton('Expand lines for Spring summit', springRow)
  check(bookingDisclosure && bookingDisclosure.closest('td') === springRow.lastElementChild, 'The disclosure must be after Total')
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
  check(lightDetailHeader === 'rgb(219, 234, 254)' && lightDetailHeader !== getComputedStyle(firstDetail).backgroundColor,
    'The detail header must have a distinct tint')
  click('Use dark theme')
  check(attentionRows.every((row, index) => getComputedStyle(row).backgroundColor !== attentionBackgrounds[index]),
    'Booking attention colors must adapt to dark mode')
  check(getComputedStyle(details.tHead).backgroundColor !== lightDetailHeader &&
    getComputedStyle(details.tHead).backgroundColor !== getComputedStyle(firstDetail).backgroundColor,
    'The detail header tint must stand out in dark mode')
  click('Use light theme')
  const detailOffsets = (row: HTMLTableRowElement) => [...row.cells].map(cell => cell.getBoundingClientRect().left).join(',')
  check(detailOffsets(details.tHead.rows[0]) === detailOffsets(firstDetail) &&
    detailOffsets(firstDetail) === detailOffsets(secondDetail), 'Expanded booking detail columns must align')
  check(getComputedStyle(firstDetail!.querySelector('[data-line-type="hotel"]')!).fontSize === getComputedStyle(hotelBadge!).fontSize &&
    firstDetail!.querySelector('td:last-child span.bg-blue-100')?.textContent === 'Invoiced',
    'Expanded booking lines must reuse the compact type and payment badges')
  const runningRow = findButton('Ends today')!.closest('tr')!
  click('Expand lines for Ends today', runningRow)
  check(runningRow.nextElementSibling?.querySelector('table')?.tBodies[0]?.rows[0]?.cells[5]?.textContent === '—',
    'Expanded rows must hide Upcoming payments through the meeting end date')
  click('Collapse lines for Ends today', runningRow)
  click('Collapse lines for Spring summit', springRow)
  check(bookingColumns() === closedColumns, 'Closing booking lines shifted the parent columns')
  click('Expand lines for Spring summit', springRow)
  const reopenedDetails = springRow.nextElementSibling!.querySelector('table')!
  await fit(320)
  const detailsScroll = reopenedDetails.parentElement!
  check(detailsScroll.scrollWidth > detailsScroll.clientWidth && getComputedStyle(detailsScroll).overflowX === 'auto' &&
    getComputedStyle(reopenedDetails.tHead!).display === 'table-header-group',
    'The narrow booking detail table must scroll within the row and keep its header')
  checkCompactBadges()
  checkBookingTotals()
  check(singleLineCells.every(cell => getComputedStyle(cell.firstElementChild!).whiteSpace === 'nowrap'),
    'Booking status and dates should stay on one line in the mobile layout')
  click('Collapse lines for Spring summit', springRow)
  check(!springRow.nextElementSibling?.matches('.ta-booking-detail'), 'The trailing booking chevron did not collapse the row')
  const lifecycleFilters = document.querySelector('[aria-label="Filters in bar"]')!
  check(lifecycleFilters.querySelectorAll('button[data-chart-color]').length === 7 &&
    findButton('Operating', lifecycleFilters) && !findButton('Running', lifecycleFilters) &&
    ['On Hold', 'Lost', 'Needs Review'].every(label => !findButton(label, lifecycleFilters)) &&
    [...lifecycleFilters.querySelectorAll('button')].every(button => button.checkVisibility()),
    'The seven quick lifecycle filters must be visible on mobile')
  const hasBooking = (name: string) => Boolean(findButton(name, document.querySelector('tbody') ?? document))
  check(!hasBooking('Completed booking') && hasBooking('Ends today') && hasBooking('Undated booking'),
    'Only Completed should be excluded by default')
  click('Completed', lifecycleFilters)
  check(hasBooking('Completed booking'), 'The Completed quick filter must allow completed bookings')
  click('Completed', lifecycleFilters)
  check(!document.querySelector('dialog[open]'), 'Closed mobile navigation entered the tab order')
  click('Open navigation')
  check(document.querySelector('dialog[open]'), 'Drawer did not open')
  click('Experimental', document.querySelector('dialog[open]')!)
  check(document.querySelector('dialog[open] a[href="/experimental/booking-designs"]'), 'Booking lab is absent from Experimental')
  check(document.querySelector('dialog[open] a[href="/experimental/pipeline-booking-designs"]')?.textContent === 'Pipeline Booking Design Lab',
    'Pipeline booking designs are absent from Experimental')
  click('Close navigation', document.querySelector('dialog[open]')!)
  await tick()
  check(document.activeElement?.getAttribute('aria-label') === 'Open navigation', 'Drawer did not restore focus')
  click('Advanced filters')
  const bookingAdvanced = document.querySelector('[aria-label="Advanced filter options"]')
  check(bookingAdvanced, 'Advanced filters did not open')
  const lifecycleDropdown = [...bookingAdvanced.querySelectorAll('details')].find(control =>
    control.querySelector('summary span')?.textContent === 'Booking Lifecycle')
  check(lifecycleDropdown && lifecycleDropdown.querySelectorAll('input[type="checkbox"]').length === 10 &&
    checkedOptions(lifecycleDropdown) === 'Awaiting Payment,Needs Invoice,Operating,Coming Soon,Booked,In Pipeline,On Hold,Lost,Needs Review',
    'Advanced must show all lifecycle stages with only Completed deselected by default')
  flushSync(() => lifecycleDropdown.querySelector('summary')!.click())
  click('Select no Booking Lifecycle', lifecycleDropdown)
  click('Coming Soon', lifecycleFilters)
  check(hasBooking('Upcoming retreat') && !hasBooking('Later retreat'), 'Coming Soon should include only the next 30 days')
  click('Coming Soon', lifecycleFilters)
  click('Booked', lifecycleFilters)
  check(checkedOptions(lifecycleDropdown) === 'Booked' &&
    hasBooking('Upcoming retreat') && hasBooking('Later retreat'), 'Booked should include Coming Soon and sync with Advanced')
  const needsReviewOption = [...lifecycleDropdown.querySelectorAll('label')].find(label => label.textContent === 'Needs Review')
  flushSync(() => needsReviewOption?.querySelector('input')?.click())
  check(hasBooking('Upcoming retreat') && hasBooking('Undated booking'), 'Advanced lifecycle options must combine with the quick selections')
  check(findButton('Clear filters'), 'Reset is missing from Advanced')
  click('Clear filters')
  check(!hasBooking('Completed booking') && hasBooking('Ends today'), 'Clear filters should restore the default lifecycle selection')
  check(!document.querySelector('main select'), 'Bookings should have a single view without a view picker')
  await fit(320)
  await fit(1440)
  const bookingsCreateLink = document.querySelector('main a[href="/bookings/new"]')
  check(bookingsCreateLink?.textContent?.trim() === 'Create New Booking' &&
    bookingsCreateLink.querySelector('span[aria-hidden="true"] svg')?.checkVisibility(),
    'The Bookings header must link to the new form with a briefcase icon')
  const bookingsCreateColor = getComputedStyle(bookingsCreateLink).backgroundColor
  const bookingsCreateIcon = bookingsCreateLink.querySelector('svg')?.outerHTML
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
    ...future, id: 'distant-future', line_items: [{ ...future.line_items[0], id: 'distant-line', arrival_date: `${year + 4}-02-08` }],
  }, {
    ...future, id: 'cancelled-future', booking_status: 'cancelled', line_items: [
      { ...future.line_items[0], id: 'cancelled-line', arrival_date: `${year + 5}-02-08` },
    ],
  }, {
    ...future, id: 'past', line_items: [{ ...future.line_items[0], id: 'past-line', arrival_date: `${year - 1}-02-08` }],
  }]
  await render('/commissions', 'Period breakdown')
  commissionApi.listEvents = async () => data
  await fit(1440)
  const filterArea = document.querySelector('[aria-label="Commission filters"]')!
  const icon = filterArea.querySelector('[data-quick-filter-icon]')
  check(icon?.getAttribute('aria-hidden') === 'true' && !icon.hasAttribute('tabindex'), 'FUX-FLT-003: the leading funnel must be decorative')
  check(!filterArea.querySelector('details'), 'Year must be tucked under Advanced Filters on desktop')
  click('Advanced filters', filterArea)
  const advanced = filterArea.querySelector('[aria-label="Advanced filter options"]')!
  const yearControl = advanced.querySelector('details')!
  check(checkedOptions(yearControl) === expectedYears &&
    yearControl.querySelector('summary strong')?.textContent === `${year}, ${year + 2}, ${year + 4}`,
    'The year dropdown must check and display the exact default years')
  check([...yearControl.querySelectorAll('label')].map(node => node.textContent?.trim()).join(',') ===
    `${year - 1},${year},${year + 2},${year + 4},${year + 5}`,
    'Year should offer only individual years in chronological order')
  const periodLabels = () => [...document.querySelectorAll('tbody > tr > [data-label="Period"]')]
    .map(cell => cell.firstChild?.textContent).join(',')
  check(document.querySelector<HTMLSelectElement>('[aria-label="Chart grouping controls"] label:last-child select')?.value === 'year' &&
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
  check(periodLabels() === String(year), 'Deselecting both future years should leave the current year')
  toggleYear(String(year + 2))
  const pipelineRow = [...document.querySelectorAll('tbody > tr')].find(row => row.querySelector('[data-label="Period"]')?.firstChild?.textContent === String(year + 2))
  check(pipelineRow?.querySelector('[data-label="In Pipeline"]')?.textContent === '$1,250' &&
    pipelineRow.querySelector('[data-label="Other"]')?.textContent === '—', 'Pipeline and Other double-counted a tentative commission')
  check([...advanced.querySelectorAll('summary > span')].map(node => node.textContent).join(',') === 'Year,Deal Stage,Line Type',
    'The year, stage, and line type filters must all be in Advanced')
  check(advanced.textContent?.includes('On Hold'), 'Deal Stage omitted individual statuses')
  click('Clear filters', advanced)
  check(checkedOptions(yearControl) === expectedYears, 'Clear did not restore the exact default years')
  click('Advanced filters', filterArea)
  const legend = () => [...document.querySelectorAll<HTMLElement>('.recharts-legend-item-text')]
  for (let i = 0; i < 20 && legend().length === 0; i++) await tick()
  check(legend().map(node => node.textContent).sort().join(',') === 'Invoiced,Paid,Tentative',
    'Chart legend includes a stage with no plotted data')
  const paidColor = findButton('Paid', filterArea)?.style.getPropertyValue('--ta-chip-color')
  for (const item of legend()) {
    const chip = findButton(item.textContent === 'Tentative' ? 'Other' : item.textContent || '', filterArea)
    check([...chip?.querySelectorAll<HTMLElement>('.ta-chip-swatches > span') ?? []]
      .some(swatch => swatch.style.backgroundColor === item.style.color), 'Quick-filter and chart colors do not match')
  }
  click('Paid', filterArea)
  await tick()
  check(legend().map(node => node.textContent).sort().join(',') === 'Invoiced,Tentative', 'Chart legend did not update with the selected stages')
  click('Paid', filterArea)
  await fit(320)
  const periodRow = document.querySelector<HTMLTableRowElement>('.ta-expandable-row')!
  const expander = periodRow.querySelector<HTMLButtonElement>('.ta-row-toggle')!
  const collapsedColor = getComputedStyle(periodRow).backgroundColor
  flushSync(() => periodRow.querySelector<HTMLElement>('[data-label="Total"]')!.click())
  check(expander.getAttribute('aria-expanded') === 'true' && periodRow.nextElementSibling?.querySelector('[data-line-type="hotel"]') &&
    getComputedStyle(periodRow).backgroundColor !== collapsedColor, 'Clicking a period amount did not open and highlight the whole row')
  const firstExpandedBooking = () => periodRow.nextElementSibling?.querySelector('[data-label="Booking"] button')?.textContent
  check(firstExpandedBooking() === 'Spring summit', 'Expanded bookings must sort by Start Date by default')
  select('Group Bookings By', 'end_date')
  check(firstExpandedBooking() === 'Fall summit', 'Expanded bookings must re-sort by End Date')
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
  click('Period', document.querySelector('table')!)
  check(document.querySelector('th[aria-sort=descending]')?.textContent?.trim() === 'Period', 'Commission period did not sort via its header')
  check(periodLabels() === `${year + 4},${year + 2},${year}`, 'Commission years did not sort chronologically')
  select('Period', 'quarter')
  const firstPeriod = document.querySelector('tbody th')?.textContent
  check(firstPeriod?.includes(`${year + 4}-Q4`), 'Manual quarter view did not preserve chronological sorting')
  await fit(1440)
  commissionApi.listEvents = async () => [{
    ...data[0], arrival_date: dateInDays(-40), depart_date: dateInDays(-35), line_items: [{
      ...data[0].line_items[0], resort_hotel: 'Fixture hotel', company_name: 'Fixture hotel vendor',
      payment_status: 'upcoming', invoice_sent_date: null,
    }, {
      ...data[0].line_items[0], id: 'paid-invoice', resort_hotel: 'Paid fixture hotel',
      payment_status: 'paid', invoice_sent_date: dateInDays(-38),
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
  check(!document.querySelector('main input[type="search"]'), 'Invoice Tracker still has a search field')
  const invoiceFilters = document.querySelector('[aria-label="Invoice filters"]')!
  const invoiceRows = () => [...document.querySelectorAll('tbody > tr')]
  check([...invoiceFilters.querySelectorAll('.ta-chip[aria-pressed="true"]')].map(chip => chip.textContent).join(',') === 'Awaiting Payment,Needs Invoice' &&
    invoiceRows().length === 3 && invoiceRows().some(row => row.querySelector('[data-label="Age"]')?.textContent?.trim() === '5 days'),
    'Invoice Tracker must default to Awaiting Payment and Needs Invoice')
  const invoiceDot = (name: string) => invoiceRows().find(row => row.textContent?.includes(name))
    ?.querySelector<HTMLElement>('[data-label="Who owes you"] [role="img"]')
  const awaitingDot = invoiceDot('Future meeting with invoice')
  const awaitingSwatch = findButton('Awaiting Payment', invoiceFilters)?.querySelector<HTMLElement>('.ta-chip-swatches span')
  check(awaitingDot?.getAttribute('aria-label') === 'Awaiting Payment' && awaitingSwatch &&
    awaitingDot.style.backgroundColor === awaitingSwatch.style.backgroundColor &&
    invoiceDot('Spring summit')?.getAttribute('aria-label') === 'Needs Invoice',
    'Invoices must show the matching lifecycle colors and distinguish each invoice line')
  check(!findButton('Awaiting Invoice', invoiceFilters), 'Invoice Tracker must use the established lifecycle names')
  click('Completed', invoiceFilters)
  check(invoiceRows().some(row => row.textContent?.includes('Paid fixture hotel') &&
    row.querySelector('[data-label="Age"]')?.textContent === 'Paid') &&
    invoiceDot('Paid fixture hotel')?.getAttribute('aria-label') === 'Completed',
    'Paid invoice lines must show a Paid badge instead of an age and use the Completed dot')
  click('Completed', invoiceFilters)
  click('Awaiting Payment', invoiceFilters)
  check(invoiceRows().length === 2 && invoiceRows().every(row => row.querySelector('[data-label="Age"]')?.textContent === '—'),
    'Needs Invoice must show only unbilled lines')
  check(invoiceRows().every(row => row.querySelector('[data-label="Date invoiced"]')?.textContent === '—'),
    'Missing invoice dates must show a dash')
  await tick()
  commissionApi.listEvents = async () => data
  commissionApi.listLineItemNotes = async () => []
  check([...document.querySelectorAll('thead th')].map(cell => cell.textContent?.trim()).join(',') ===
    'Who owes you,Invoice type,Meeting,Meeting end date,Date invoiced,Age,Amount,Notes', 'Invoice columns are out of order')
  check(document.querySelector('tbody [data-label="Who owes you"]')?.textContent?.trim() === 'Fixture hotel' &&
    document.querySelector('tbody [data-label="Meeting"]')?.textContent?.trim() === 'Spring summit',
    'The hotel payer and meeting cells must contain only the primary names')
  const meetingLink = document.querySelector('tbody [data-label="Meeting"] a[href="/commissions/spring"]')
  check(meetingLink?.getAttribute('target') === '_blank', 'Invoice meeting links must open in a new tab')
  click('Invoice type')
  check(document.querySelector('tbody [data-label="Invoice type"] [data-line-type="dmc"]')?.closest('tr') ===
    document.querySelector('tbody tr'), 'Invoice type must sort the rows by the type shown')
  const [payerName, payerProperty] = document.querySelector('tbody [data-label="Who owes you"]')!.firstElementChild!.lastElementChild!.children
  check(payerName?.textContent === 'Fixture DMC' && payerProperty?.textContent === '(Fixture property)' &&
    Number.parseFloat(getComputedStyle(payerProperty).fontSize) < Number.parseFloat(getComputedStyle(payerName).fontSize),
    'A distinct property must appear next to its payer in smaller type')
  await fit(320)
  click('Amount')
  check(document.querySelector('th[aria-sort=ascending]')?.textContent?.trim() === 'Amount', 'Invoice sorting is missing')
  const noteCells = () => [...document.querySelectorAll('tbody [data-label="Notes"]')]
  check(noteCells().some(cell => cell.textContent === '—' && !cell.querySelector('button')),
    'Invoices without notes must show a dash')
  async function checkNotesDialog(text: string) {
    check(!document.querySelector('tbody')?.textContent?.includes(text), 'The full note must stay out of the table')
    click('View 1 note')
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')
    check(dialog?.textContent?.includes(text), 'The notes dialog did not show the full note')
    click('Close notes', dialog!)
    await tick()
    check(!document.querySelector('dialog[open]'), 'The notes dialog did not close')
  }
  await checkNotesDialog('Invoice follow-up')

  const setText = (field: HTMLInputElement | HTMLTextAreaElement, text: string) => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!
    field.focus()
    flushSync(() => { setter.call(field, text); field.dispatchEvent(new Event('input', { bubbles: true })) })
    flushSync(() => field.blur())
  }
  await render('/points', 'Spring summit')
  check(!document.querySelector('[aria-label="Points filters"] input[type="search"]'), 'Points still has a search field')
  check(document.querySelector('thead')?.textContent?.includes('Meeting End') &&
    !document.querySelector('thead')?.textContent?.includes('Start Date'), 'Points must show only Meeting End')
  await checkNotesDialog('Double rewards offered')
  click('View 1 note')
  await tick()
  const viewPointNote = document.querySelector('dialog[open]')
  check(viewPointNote, 'The Points Tracker note dialog did not reopen')
  click('Edit note', viewPointNote)
  const trackedNoteInput = viewPointNote.querySelector('textarea')
  check(trackedNoteInput?.value === 'Double rewards offered', 'The tracker should prefill the saved points note')
  setText(trackedNoteInput, 'Updated from Points Tracker')
  click('Save note', viewPointNote)
  await tick()
  check(lastPointPatch?.notes === 'Updated from Points Tracker', 'The tracker should persist edited points notes')
  await checkNotesDialog('Updated from Points Tracker')
  check(document.querySelector('[data-label="Point Type"]')?.textContent === 'Marriott', 'The tracker did not normalize Marriot Bonvoy')
  check(!document.querySelector('tbody')?.textContent?.includes('Fall summit'), 'Points showed received rows by default')
  const statusFor = (booking: string) => [...document.querySelectorAll('tbody tr')]
    .find(row => findButton(booking, row))?.querySelector('[data-label="Status"]')?.textContent
  check(statusFor('Spring summit') === 'Outstanding' && statusFor('Meeting ends today') === 'Pending' &&
    statusFor('Undated meeting') === 'Pending', 'Unreceived points were not classified by their meeting end date')
  const pointsFilters = document.querySelector('[aria-label="Quick filters"]')!
  if (!findButton('Outstanding', pointsFilters)) click('Advanced filters', pointsFilters)
  click('Outstanding', pointsFilters)
  check(!statusFor('Spring summit') && statusFor('Meeting ends today') === 'Pending', 'Outstanding did not filter independently from Pending')
  click('Outstanding', pointsFilters)
  check(paidColor && findButton('Received', pointsFilters)?.style.getPropertyValue('--ta-chip-color') === paidColor,
    'The Received chip must match the Commission Tracker Paid color')
  click('Received', pointsFilters)
  check(statusFor('Fall summit') === 'Received', 'Received should take precedence over the end date')
  const emptyPointNotes = findButton('Add points note for Undated meeting')
  check(emptyPointNotes?.textContent === '—', 'Points entries without notes should still show a dash')
  click('Add points note for Undated meeting')
  await tick()
  const addPointNote = document.querySelector('dialog[open]')
  check(addPointNote, 'The blank Points Tracker note dialog did not open')
  const blankNoteInput = addPointNote.querySelector('textarea')
  check(blankNoteInput?.value === '', 'An empty note should open a blank editor')
  setText(blankNoteInput, 'New points follow-up')
  click('Save note', addPointNote)
  await tick()
  const newlyNotedRow = findButton('Undated meeting')?.closest('tr')
  check(lastPointPatch?.notes === 'New points follow-up' && newlyNotedRow && findButton('View 1 note', newlyNotedRow),
    'Saving the first note should replace the dash with the view action')
  if (!pointsFilters.querySelector('[aria-label="Advanced filter options"]')) click('Advanced filters', pointsFilters)
  const typeFilter = pointsFilters.querySelector('[aria-label="Advanced filter options"] .ta-multi')
  check(typeFilter, 'The Points Tracker advanced filters did not open')
  typeFilter.querySelector('summary')?.click()
  click('Select no Point Type', typeFilter)
  const setTypeFilter = (name: string) => flushSync(() =>
    [...typeFilter.querySelectorAll('label')].find(label => label.textContent === name)?.querySelector('input')?.click())
  setTypeFilter('Other')
  check(document.querySelector('tbody')?.textContent?.includes('Fall summit') &&
    !document.querySelector('tbody')?.textContent?.includes('Spring summit'), 'Other did not isolate custom point types')
  setTypeFilter('Marriott')
  check(document.querySelector('tbody')?.textContent?.includes('Spring summit'), 'Point type multi-select did not add Marriott')
  await fit(320)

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

  await render('/commissions/spring', 'Spring summit')
  check(document.querySelectorAll('main').length === 1, 'The booking detail has competing main landmarks')
  await fit(320)
  check([...document.querySelectorAll('label')].find(label => label.querySelector('span')?.textContent === 'Point Type')
    ?.querySelector('select')?.value === 'Marriott', 'The editor did not select the standardized Marriott option')
  select('Point Type', 'Other')
  const customType = [...document.querySelectorAll('label')].find(label => label.textContent === 'Other point type name')?.querySelector('input')
  check(customType, 'Other did not display a field for a custom name')
  setText(customType, 'Custom loyalty club')
  await tick()
  check(lastPointPatch?.point_type === 'Custom loyalty club', 'Inline edit did not save the custom point type')
  const pointsNotes = [...document.querySelectorAll('label')].find(label => label.querySelector('span')?.textContent === 'Point note')?.querySelector('textarea')
  check(pointsNotes?.value === 'Double rewards offered', 'Existing points notes did not populate the editor')
  setText(pointsNotes, 'Confirmed the offer')
  click('Save point note')
  await tick()
  check(lastPointPatch?.notes === 'Confirmed the offer', 'Inline edit did not save points notes')
  click('Use dark theme')
  await fit(320)
  click('Use light theme')
  await render('/commissions/spring/edit', 'Double rewards offered')
  await fit(320)
  check(document.querySelectorAll('main').length === 1 && findButton('Save Changes'), 'Booking edit lost its landmark or save action')
  const listCompanies = nimbleApi.listAllCompanies
  const lookupCompanyContacts = nimbleApi.listContactsByCompany
  const createEvent = commissionApi.createEvent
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
    return data[0]
  }
  await render('/commissions/new', 'New Booking')
  check(document.querySelector('nav a[aria-label="Bookings"][data-current="true"]'), 'The old creation path must redirect to the new Bookings URL')
  await render('/bookings/new', 'New Booking')
  await fit(320)
  const newBookingForm = document.querySelector('main form')
  check(newBookingForm && !newBookingForm.textContent?.includes('Booking Status'), 'The create form should assume Prospect')
  check(findButton('Create Booking', newBookingForm)?.disabled, 'Creating a booking must require a company and name')
  const hotelChoice = findButton('Hotel', newBookingForm)
  const airChoice = findButton('Air', newBookingForm)
  check(hotelChoice?.getAttribute('aria-pressed') === 'true' && hotelChoice.style.backgroundColor &&
    airChoice?.getAttribute('aria-pressed') === 'false' && !airChoice.style.backgroundColor, 'Only Hotel should start selected and colored')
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
  check(airChoice.getAttribute('aria-pressed') === 'true' && airChoice.style.backgroundColor, 'Selecting Air should color it')
  const newBookingStartDate = formInput('input[aria-label="Meeting start date"]')
  const endDate = formInput('input[aria-label="Meeting end date"]')
  const meetingName = formInput('#booking-meeting-name')
  setText(newBookingStartDate, '2027-09-04')
  check(meetingName.value === 'Fixture Company 2027', 'The default name must be company plus start year')
  setText(endDate, '2027-09-01')
  check(findButton('Create Booking', newBookingForm)?.disabled, 'A reversed date range should block creation')
  setText(endDate, '2027-09-06')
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
  check(meetingName.value === 'Fixture Company Sales Meeting', 'Changing dates should preserve a custom name')
  click('Create Booking', newBookingForm)
  await tick()
  const savedBooking = submittedBookings[1]
  check(savedBooking?.booking_status === 'prospect' && savedBooking.meeting_name === 'Fixture Company Sales Meeting' &&
    savedBooking.client_company_id === 'nimble-company' && savedBooking.primary_contact_id === 'nimble-person' &&
    savedBooking.destinations?.join('|') === 'Cancún, Mexico|Playa del Carmen, Mexico' && savedBooking.destination === 'Cancún, Mexico' &&
    savedBooking.peak_rooms === 75 && savedBooking.total_room_nights === 220 &&
    savedBooking.dates_flexible === false && savedBooking.arrival_date === '2027-09-03' &&
    savedBooking.line_items?.map(line => line.line_type).join(',') === 'hotel,air',
    'The creation request lost one or more booking details')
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

    click('Booking Status: Prospect')
    const tentative = [...document.querySelectorAll('button')].find(button => button.textContent?.includes('Likely but not contracted'))
    check(tentative?.querySelector('span[style]'), `${layout} is missing the original colored dropdown options`)
    flushSync(() => tentative.click())
    check(findButton('Booking Status: Tentative'), `${layout} did not change the booking status`)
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
  check(findButton('Booking Status: Prospect'), 'Reset did not restore Prospect')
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
  click('Booking Status: Tentative', pipelinePreview)
  const definiteOption = [...pipelinePreview.querySelectorAll('header ul button')].find(option => option.textContent?.includes('Contracted / booked'))
  check(definiteOption, 'The status badge did not open the shared status dropdown')
  flushSync(() => (definiteOption as HTMLButtonElement).click())
  const celebration = document.querySelector('[role="dialog"][aria-label="Definite!"]')
  check(celebration?.textContent?.includes('confetti-rise'), 'Changing to Definite should play the existing celebration')
  click('Continue →', celebration)
  check(findButton('Booking Status: Definite', pipelinePreview), 'Changing status should update the badge')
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

  click('Open navigation')
  const lifecycleLink = document.querySelector<HTMLAnchorElement>('dialog[open] a[href="/commissions/lifecycle"]')
  check(lifecycleLink?.getAttribute('aria-label') === 'Booking Lifecycle', 'Booking Lifecycle is missing from primary navigation')
  check(lifecycleLink.closest('li')?.nextElementSibling?.querySelector('button[aria-label="Experimental"]'),
    'Booking Lifecycle must sit directly above Experimental')
  flushSync(() => lifecycleLink!.click())
  await tick()
  check(document.querySelector('main h1')?.textContent === 'Booking Lifecycle' &&
    !document.querySelector('dialog[open]'), 'The Booking Lifecycle link did not navigate and close the drawer')
  const cards = [...document.querySelectorAll('[aria-label="Booking lifecycle stages"] article')]
  check(cards.map(card => card.querySelector('h2')?.textContent).join(',') ===
    'Completed,Awaiting Payment,Needs Invoice,Operating,Coming Soon,Booked,In Pipeline,On Hold,Lost,Needs Review',
    'The reference page is missing lifecycle stages')
  const accents = () => cards.map(card => getComputedStyle(card).borderInlineStartColor)
  check(cards.every(card => getComputedStyle(card).borderInlineStartWidth === '4px' && card.querySelector('p')?.textContent?.trim()) &&
    new Set(accents()).size === cards.length, 'Every stage must have a rule and a distinct color')
  const lightAccents = accents().join(',')
  check(cards.map(card => getComputedStyle(card).getPropertyValue('--ta-lifecycle-accent').trim()).join(',') ===
    '#052b1a,#3b82f6,#dc2626,#7c3aed,#0d9488,#16a34a,#eab308,#f97316,#080808,#7f1538',
    'The lifecycle reference should use the shared booking palettes')
  const backgrounds = () => cards.map(card => getComputedStyle(card).backgroundColor)
  const lightBackgrounds = backgrounds()
  check(new Set(lightBackgrounds).size === cards.length, 'Each lifecycle card must have its own background tint')
  click('Use dark theme')
  check(accents().join(',') === lightAccents, 'Lifecycle stage colors must stay consistent in dark mode')
  check(new Set(backgrounds()).size === cards.length && backgrounds().every((color, index) => color !== lightBackgrounds[index]),
    'Lifecycle card tints must adapt to dark mode')
  await fit(320)
  click('Use light theme')
  await fit(1440)
  check(document.querySelector('aside a[aria-label="Booking Lifecycle"]')?.getAttribute('aria-current') === 'page',
    'The lifecycle route must be marked active in desktop navigation')

  const homePipelineBookings = [{
    ...data[0], booking_status: 'prospect' as const, arrival_date: dateInDays(16), depart_date: dateInDays(18),
    primary_contact_name: 'Maya Chen', hotels_considered: [hotel('Legacy Selected Grand', 'considered', true)],
  }, {
    ...data[1], booking_status: 'tentative' as const, arrival_date: dateInDays(24), depart_date: dateInDays(25),
    destinations: [], hotels_considered: [hotel('Candidate Lodge', 'considered')],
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
    { ...data[1].line_items[0], id: 'unpaid-hotel', resort_hotel: 'Fixture Resort',
      payment_status: 'invoiced' as const, invoice_sent_date: todayDate }],
  }
  const homeUndatedInvoice = {
    ...homeAwaitingPayment, id: 'home-missing-invoice-date', meeting_name: 'Meeting with no invoice date',
    line_items: [
      { ...homeAwaitingPayment.line_items[0], id: 'undated-dmc', company_name: 'AMSTAR', invoice_sent_date: null },
      { ...homeAwaitingPayment.line_items[1], id: 'paid-hotel', resort_hotel: 'Already Paid Hotel', payment_status: 'paid' as const },
    ],
  }
  commissionApi.listEvents = async () => [...homePipelineBookings, homeNeedsInvoice, homeAwaitingPayment, homeUndatedInvoice]
  await render('/dashboard', 'Meeting with an unpaid invoice')
  check([['Pipeline bookings', '#eab308'], ['Needs Invoice', '#dc2626'], ['Awaiting Payment', '#3b82f6']].every(([label, color]) => {
    const queue = document.querySelector(`section[aria-label="${label}"]`)
    return queue && getComputedStyle(queue).getPropertyValue('--ta-lifecycle-accent').trim() === color
  }), 'Home queue backgrounds should use the shared lifecycle colors')
  const homeSpring = document.querySelector('main a[href="/commissions/spring"]')
  const homeFall = document.querySelector('main a[href="/commissions/fall"]')
  check(homeSpring?.textContent?.includes('Legacy Selected Grand') && homeFall?.textContent?.includes('Austin, TX') &&
    homeSpring.querySelector('time'), 'The entire pipeline card must link the booking and show its hotel or destination')
  check(!document.querySelector('main .recharts-wrapper') && !document.querySelector('main')?.textContent?.includes('Welcome'),
    'Home must go directly to the operational board')
  const needsInvoiceCard = document.querySelector('[aria-label="Needs Invoice"] li > a[href="/commissions/home-needs-invoice"]')
  const awaitingPaymentCard = document.querySelector('[aria-label="Awaiting Payment"] li > a[href="/commissions/home-payment"]')
  check(needsInvoiceCard?.textContent?.startsWith('Coastal Meetings') &&
    awaitingPaymentCard?.textContent?.startsWith('CONNECT') &&
    awaitingPaymentCard.textContent.includes('Northstar Labs') &&
    [...awaitingPaymentCard.querySelectorAll('time')].map(time => time.dateTime).join(',') === `${dateInDays(-58)},${dateInDays(-28)}`,
    'Clickable invoice cards must lead with the payer and show the client, meeting end, and invoiced date')
  const sameMeetingCards = [...document.querySelectorAll('[aria-label="Awaiting Payment"] li > a[href="/commissions/home-payment"]')]
  check(sameMeetingCards.length === 2 && sameMeetingCards[1].textContent?.startsWith('Fixture Resort') &&
    sameMeetingCards[1].lastElementChild?.lastElementChild?.textContent === 'Age0 days',
    'Home must show a separate Awaiting Payment card for a hotel invoiced today')
  const undatedLink = 'li > a[href="/commissions/home-missing-invoice-date"]'
  const undatedCards = [...document.querySelectorAll(`[aria-label="Needs Invoice"] ${undatedLink}`)]
  check(undatedCards.length === 1 && undatedCards[0].textContent?.startsWith('AMSTAR') &&
    undatedCards[0].querySelectorAll('time')[1]?.textContent === '—' &&
    !document.querySelector(`[aria-label="Awaiting Payment"] ${undatedLink}`),
    'An ended booking line with no invoice sent date belongs in Needs Invoice on Home')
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
  const newBookingLink = document.querySelector('[aria-label="Invoice follow-ups"] > a[href="/bookings/new"]')
  check(newBookingLink?.textContent?.trim() === 'Create New Booking' &&
    newBookingLink.querySelector('span[aria-hidden="true"] svg')?.checkVisibility() &&
    newBookingLink.previousElementSibling?.getAttribute('aria-label') === 'Awaiting Payment' &&
    newBookingLink.getBoundingClientRect().width === newBookingLink.previousElementSibling.getBoundingClientRect().width,
    'The Create New Booking link must span the right column below Awaiting Payment')
  check(getComputedStyle(newBookingLink).backgroundColor === bookingsCreateColor &&
    newBookingLink.querySelector('svg')?.outerHTML === bookingsCreateIcon,
    'Home and Bookings must use the same Create New Booking color and icon')
  const homeBookingSearch = document.querySelector<HTMLInputElement>('[aria-label="Invoice follow-ups"] input[role="combobox"]')
  check(homeBookingSearch && homeBookingSearch.closest('.ta-panel') === homeBookingSearch.closest('[role="group"]')?.firstElementChild,
    'Booking search should be at the top of the Home right column')
  const searchHome = (value: string) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    flushSync(() => {
      homeBookingSearch.focus()
      setValue.call(homeBookingSearch, value)
      homeBookingSearch.dispatchEvent(new Event('input', { bubbles: true }))
    })
    return [...document.querySelectorAll('[role="listbox"][aria-label="Matching bookings"] [role="option"]')]
  }
  for (const query of ['spring summit', 'northstar labs', 'legacy selected grand', 'maya chen']) {
    check(searchHome(query).some(option => option.textContent?.includes('Spring summit')), `Booking search did not match ${query}`)
  }
  check(searchHome('Candidate Lodge').some(option => option.textContent?.includes('Fall summit')), 'Home search did not match a hotel under consideration')
  check(searchHome('Fixture Resort').filter(option => option.textContent?.includes('Meeting with an unpaid invoice')).length === 1,
    'Home search must include invoice bookings and list each match once')
  check(searchHome('Maya Chen')[0]?.textContent?.trim().endsWith('In Pipeline') &&
    searchHome('Meeting with an unpaid invoice')[0]?.textContent?.trim().endsWith('Awaiting Payment'),
    'Home booking results should display the current lifecycle stage')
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
  check(!document.querySelector('[aria-label="Invoice follow-ups"]') && document.querySelector('main')?.textContent?.includes('Spring summit'),
    'Selecting a Home search result should open the booking')
  await fit(1440)
  await render('/invoices?lifecycle=awaiting_payment&test=missing-sent-date', 'Meeting with an unpaid invoice')
  check(!document.querySelector('tbody')?.textContent?.includes('AMSTAR'), 'Awaiting Payment must require a recorded sent date')
  await render('/invoices?lifecycle=needs_invoice&test=missing-sent-date', 'Meeting with no invoice date')
  check(document.querySelector('tbody')?.textContent?.includes('AMSTAR') &&
    !document.querySelector('tbody')?.textContent?.includes('Already Paid Hotel'), 'Needs Invoice must show the undated unpaid line only')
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

  await fit(320)
  click('Open navigation')
  click('Experimental', document.querySelector('dialog[open]')!)
  const homeLabLink = document.querySelector<HTMLAnchorElement>('dialog[open] a[href="/experimental/home-designs"]')
  check(homeLabLink?.textContent === 'Home Design Lab', 'The Home lab must appear under Experimental')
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
  check(new Set([pipelinePanel, needsInvoice, awaitingPayment].map(panel => getComputedStyle(panel).backgroundColor)).size === 3,
    'Board + Desk must use the three Work Board tints')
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
    hotels_considered: [hotel('Selected live hotel', 'winner')],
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
  check(livePipeline?.textContent?.includes('Selected live hotel') && livePipeline?.textContent?.includes('Prospect') &&
    livePipeline.querySelector('a[href="/commissions/live-pipeline"]'), 'The combined layout must show the selected hotel and link the live booking')
  const pipelineShortcut = document.querySelector<HTMLAnchorElement>('main a[href="/commissions/list?lifecycle=in_pipeline"]')
  check(pipelineShortcut, 'Home lab needs a deep link to the pipeline filter')
  flushSync(() => pipelineShortcut.click())
  await tick()
  check(findButton('Live future opportunity') && !findButton('Live invoice to send') &&
    findButton('In Pipeline')?.getAttribute('aria-pressed') === 'true', 'Pipeline shortcut did not open the filtered Bookings view')
  await render('/invoices?lifecycle=needs_invoice', 'Live invoice to send')
  check(!document.querySelector('tbody')?.textContent?.includes('Live delayed payment') &&
    findButton('Needs Invoice')?.getAttribute('aria-pressed') === 'true', 'Invoice shortcut did not open only the Needs Invoice queue')
  document.getElementById('result')!.textContent = 'PASS: TailAdmin shell, filters, tables, CRM pagination, booking design labs'
}
void run().catch(error => { document.getElementById('result')!.textContent = `FAIL: ${error instanceof Error ? error.message : String(error)}` })
