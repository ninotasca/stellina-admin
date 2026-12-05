import { useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { INVOICE_ICON_PATH } from '../../platform/ui/icon-paths'
import { colorStandards, type ColorStandard } from './color-standard-options'
import './color-standards-lab.css'

const screens = ['Home', 'Search bookings', 'Booking detail', 'Commissions'] as const
type Screen = typeof screens[number]
type Stage = 'needs-invoice' | 'awaiting' | 'needs-attention' | 'overdue' | 'tentative' | 'definite' | 'completed' | 'not-invoiced'
type IconName = 'hotel' | 'dmc' | 'air' | 'finance' | 'invoice' | 'comment'

const icons: Record<IconName, string> = {
  hotel: 'M3 18V6m18 12v-6a2 2 0 0 0-2-2h-7v5M3 15h18M7 9h1m-2 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  dmc: 'M12 22s6-5.4 6-11a6 6 0 1 0-12 0c0 5.6 6 11 6 11z M14 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  air: 'M12 3v18m0-2-3 2m3-2 3 2M3 14l9-5 9 5m-18 0v-2m18 2v-2',
  finance: 'M12 2v20m5-15c0-4-10-4-10 0s10 3 10 7-10 4-10 0',
  invoice: INVOICE_ICON_PATH,
  comment: 'M20 11.5a8 8 0 0 1-8 8H4l1.6-4A8 8 0 1 1 20 11.5z M8.5 11.5h.01m3.5 0h.01m3.5 0h.01',
}

const samples = [
  { meeting: 'Harbor leadership retreat', company: 'Harbor Partners', date: 'Nov 18, 2026', location: 'Palm Springs, CA',
    status: 'definite', lifecycle: 'needs-invoice', amount: '$4,290', hasComments: true, lines: [['hotel', 'needs-invoice'], ['dmc', 'completed']] },
  { meeting: 'Juniper annual summit', company: 'Juniper Group', date: 'Oct 7, 2026', location: 'Scottsdale, AZ',
    status: 'definite', lifecycle: 'needs-attention', amount: '$8,640', hasComments: false, lines: [['hotel', 'overdue'], ['air', 'completed']] },
  { meeting: 'Cedar sales kickoff', company: 'Cedar Company', date: 'Feb 2, 2027', location: 'San Diego, CA',
    status: 'tentative', lifecycle: 'tentative', amount: '$6,200', hasComments: false, lines: [['hotel', 'not-invoiced'], ['dmc', 'not-invoiced']] },
  { meeting: 'Maple strategy offsite', company: 'Maple Associates', date: 'Nov 10, 2026', location: 'Denver, CO',
    status: 'definite', lifecycle: 'awaiting', amount: '$3,100', hasComments: false, lines: [['hotel', 'awaiting']] },
] as const
type Booking = typeof samples[number]

const statuses: Record<Stage, string> = {
  'needs-invoice': 'Needs Invoice', awaiting: 'Awaiting Payment', 'needs-attention': 'Needs Attention', overdue: 'Payment Overdue',
  tentative: 'Tentative', definite: 'Definite', completed: 'Paid', 'not-invoiced': 'Not yet invoiced',
}
const lineNames = { hotel: 'Hotel', dmc: 'DMC', air: 'Air' } as const
const chartStages = ['Paid', 'Invoiced', 'Booked', 'Tentative', 'Prospect'] as const
const chartPalettes = {
  existing: ['#15803D', '#3B82F6', '#16A34A', '#EAB308', '#9CA3AF'],
  ledger: ['#1D583F', '#4167A2', '#2A7680', '#97711F', '#6B7076'],
} as const
const chartYears = [
  { label: '2026', amounts: [30, 12, 8, 5, 3] },
  { label: '2027', amounts: [12, 6, 16, 8, 5] },
  { label: '2028', amounts: [6, 3, 10, 11, 8] },
]

function Symbol({ name }: { name: IconName }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>
}

function Status({ stage }: { stage: Stage }) {
  const attention = stage === 'needs-invoice' || stage === 'needs-attention' || stage === 'overdue'
  const softException = stage === 'needs-invoice' || stage === 'awaiting' || stage === 'needs-attention'
  return <span className="color-lab-status" data-stage={stage} data-attention={attention || undefined} data-soft-exception={softException || undefined}>
    <span aria-hidden="true" className="color-lab-dot" />{statuses[stage]}
  </span>
}

function LineLabel({ type, iconOnly }: { type: keyof typeof lineNames; iconOnly?: boolean }) {
  const label = lineNames[type]
  return <span className="color-lab-line-type" title={iconOnly ? label : undefined}>
    <Symbol name={type} />
    <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
  </span>
}

function Comments({ populated }: { populated: boolean }) {
  return <details className="color-lab-comments">
    <summary className="color-lab-context" data-populated={populated || undefined}
      aria-label={populated ? undefined : 'Comments, none yet'} title={populated ? undefined : 'Comments'}>
      <Symbol name="comment" />
      <span className="color-lab-comment-label">Comments</span>
      <span className="color-lab-count">{populated ? 2 : 0}</span>
    </summary>
    {populated ? <ul className="color-lab-comment-thread">
      <li>Hotel confirmed the final room count.</li>
      <li>Check the invoice contact before sending.</li>
    </ul> : <p className="color-lab-meta mt-2">No comments yet.</p>}
  </details>
}

function HomePreview({ openBooking }: { openBooking: (booking: Booking) => void }) {
  return <div className="color-lab-queue-grid">
    {samples.slice(0, 3).map((booking, index) => (
      <section className="color-lab-panel" data-next-queue={index === 0 || undefined} key={booking.meeting}>
        <h3>{['Needs Invoice', 'Payment follow-up', 'In Pipeline'][index]}</h3>
        <div className="color-lab-queue-record">
          <button className="color-lab-link" type="button" onClick={() => openBooking(booking)}>{booking.meeting}</button>
          <p className="color-lab-meta">{booking.company} · {booking.date}</p>
          <div className="color-lab-spread"><Status stage={booking.lifecycle} /><strong>{booking.amount}</strong></div>
        </div>
      </section>
    ))}
  </div>
}

function BookingsPreview({ openBooking, iconOnlyHotelAndAir }: { openBooking: (booking: Booking) => void; iconOnlyHotelAndAir?: boolean }) {
  const [query, setQuery] = useState('')
  const matches = samples.filter(booking => `${booking.meeting} ${booking.company} ${booking.location}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="color-lab-panel">
    <label className="color-lab-search">Search bookings
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Meeting, company or location" />
    </label>
    <table className="color-lab-table">
      <thead><tr><th scope="col">Meeting</th><th scope="col">Booking status</th><th scope="col">Lifecycle</th><th scope="col">Lines</th><th scope="col">Commission</th></tr></thead>
      <tbody>{matches.map(booking => <tr key={booking.meeting}>
        <th scope="row"><button className="color-lab-link" type="button" onClick={() => openBooking(booking)}>{booking.meeting}</button></th>
        <td data-label="Booking status"><Status stage={booking.status} /></td>
        <td data-label="Lifecycle"><Status stage={booking.lifecycle} /></td>
        <td data-label="Lines"><div className="color-lab-line-group">
          {booking.lines.map(([type]) => <LineLabel type={type} key={type} iconOnly={iconOnlyHotelAndAir && (type === 'hotel' || type === 'air')} />)}
        </div></td>
        <td data-label="Commission">{booking.amount}</td>
      </tr>)}</tbody>
    </table>
    {matches.length === 0 && <p role="status">No sample bookings match this search.</p>}
  </div>
}

function BookingPreview({ booking }: { booking: Booking }) {
  return <div className="color-lab-booking-grid">
    <section className="color-lab-panel">
      <h3>Booking details</h3>
      <dl className="color-lab-facts"><div><dt>Company</dt><dd>{booking.company}</dd></div>
        <div><dt>Start date</dt><dd>{booking.date}</dd></div><div><dt>Location</dt><dd>{booking.location}</dd></div>
        <div><dt>Booking status</dt><dd><Status stage={booking.status} /></dd></div></dl>
      <Comments populated={booking.hasComments} />
    </section>
    <div className="color-lab-flow">
      <section className="color-lab-panel color-lab-spread">
        <div><h3>Commission</h3><strong className="color-lab-total">{booking.amount}</strong></div>
        <Status stage={booking.lifecycle} />
      </section>
      {booking.lines.map(([type, invoiceStatus], index) => <section className="color-lab-panel" key={type}>
        <h3><LineLabel type={type} /> <span>{index === 0 ? 'Primary vendor' : 'Secondary vendor'}</span></h3>
        <dl className="color-lab-facts color-lab-finance">
          <div><dt><Symbol name="finance" />Commission rate</dt><dd>10%</dd></div>
          <div><dt><Symbol name="invoice" />Invoice status</dt><dd><Status stage={invoiceStatus} /></dd></div>
        </dl>
      </section>)}
    </div>
  </div>
}

function CommissionsPreview({ palette }: { palette: typeof chartPalettes[keyof typeof chartPalettes] }) {
  return <div className="color-lab-flow">
    <div className="color-lab-commission-summary">
      {[['Paid', '$48,000'], ['Invoiced', '$21,000'], ['Booked', '$34,000'], ['In Pipeline', '$40,000']].map(([label, value]) => (
        <div className="color-lab-panel" key={label}><p className="color-lab-meta">{label}</p><strong className="color-lab-total">{value}</strong></div>
      ))}
    </div>
    <figure className="color-lab-panel color-lab-chart">
      <figcaption>Commission by year</figcaption>
      <div className="color-lab-plot" aria-hidden="true">
        <div className="color-lab-axis"><span>$60k</span><span>$30k</span><span>$0</span></div>
        {chartYears.map(({ label, amounts }) => <div className="color-lab-bar" key={label}>
          <div>{amounts.map((amount, index) => <span key={chartStages[index]} style={{ height: `${amount / 60 * 100}%`, backgroundColor: palette[index] }} />)}</div>
          <span>{label}</span>
        </div>)}
      </div>
      <ul className="color-lab-legend" aria-label="Chart stages in bottom-to-top order">
        {chartStages.map((stage, index) => <li key={stage}><span style={{ backgroundColor: palette[index] }} aria-hidden="true" />{stage}</li>)}
      </ul>
      <details className="color-lab-chart-values"><summary>View chart values</summary>
        {chartYears.map(({ label, amounts }) => <p key={label}><strong>{label}</strong>{' · '}
          {amounts.map((amount, index) => `${chartStages[index]} $${amount}k`).join(' · ')}
        </p>)}
      </details>
    </figure>
  </div>
}

export default function ColorStandardsLab() {
  const [params, setParams] = useSearchParams()
  const option: ColorStandard = colorStandards.find(({ id }) => id === params.get('palette')) ?? colorStandards[0]
  const [screen, setScreen] = useState<Screen>('Home')
  const [dark, setDark] = useState(false)
  const [booking, setBooking] = useState<Booking>(samples[0])
  const [demoAction, setDemoAction] = useState(false)
  const appearance = {
    '--cl-primary': dark ? option.darkPrimary : option.primary,
    '--cl-context': dark ? option.darkContext : option.context,
  } as CSSProperties
  const openBooking = (selected: Booking) => { setBooking(selected); setScreen('Booking detail'); setDemoAction(false) }
  const changeScreen = (next: Screen) => { setScreen(next); setDemoAction(false) }

  return <div className="color-lab mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:px-6">
    <header>
      <h1 className="text-2xl font-bold text-gray-900">Color Standards Lab</h1>
      <p className="mt-1 text-sm text-gray-600">Compare colors and icons on the same four sample screens.</p>
    </header>
    <section className="ta-panel space-y-4" aria-label="Preview controls">
      <div className="color-lab-controls">
        <label className="ta-field"><span>Palette</span>
          <select className="ta-control" value={option.id} onChange={event => setParams({ palette: event.target.value }, { replace: true })}>
            {colorStandards.map(palette => <option key={palette.id} value={palette.id}>{palette.name}</option>)}
          </select>
        </label>
        <label className="ta-field"><span>Preview theme</span>
          <select className="ta-control" value={dark ? 'dark' : 'light'} onChange={event => setDark(event.target.value === 'dark')}>
            <option value="light">Light</option><option value="dark">Dark</option>
          </select>
        </label>
      </div>
      <div className="color-lab-screens" role="group" aria-label="Preview screen">
        {screens.map(page => <button className="ta-chip" type="button" key={page} aria-pressed={screen === page} onClick={() => changeScreen(page)}>{page}</button>)}
      </div>
    </section>

    <section className="color-lab-preview" aria-label={`${screen} preview`} style={appearance}
      data-theme={dark ? 'dark' : 'light'} data-surface={option.surface} data-status={option.status}
      data-note={option.note ?? 'outline'} data-frame={option.frame ?? 'plain'}>
      <div className="color-lab-preview-header color-lab-spread">
        <h2>{screen === 'Booking detail' ? booking.meeting : screen === 'Search bookings' ? 'Bookings' : screen}</h2>
        {screen !== 'Commissions' && <button className="color-lab-primary" type="button" onClick={() => setDemoAction(true)}>
          {screen === 'Booking detail' ? 'Save changes' : 'Create booking'}
        </button>}
      </div>
      <div className="color-lab-preview-body">
        {demoAction && <p className="color-lab-meta" role="status">Preview action. No records changed.</p>}
        {screen === 'Home' && <HomePreview openBooking={openBooking} />}
        {screen === 'Search bookings' && <BookingsPreview openBooking={openBooking} iconOnlyHotelAndAir={option.iconOnlyHotelAndAir} />}
        {screen === 'Booking detail' && <BookingPreview booking={booking} />}
        {screen === 'Commissions' && <CommissionsPreview palette={chartPalettes[option.chart ?? 'existing']} />}
      </div>
    </section>

    <section className="ta-panel space-y-3" aria-label="Palette trade-offs">
      <div><h2 className="text-lg font-semibold text-gray-900">{option.name}</h2>
        <p className="mt-1 text-sm text-gray-700">{option.rule}</p></div>
      <dl className="color-lab-tradeoffs text-sm">
        <div><dt>Primary action</dt><dd><span style={{ backgroundColor: dark ? option.darkPrimary : option.primary }} aria-hidden="true" />{dark ? option.darkPrimary : option.primary}</dd></div>
        <div><dt>Comments and context</dt><dd><span style={{ backgroundColor: dark ? option.darkContext : option.context }} aria-hidden="true" />{dark ? option.darkContext : option.context}</dd></div>
        <div><dt>Pros</dt><dd>{option.pro}</dd></div>
        <div><dt>Cons</dt><dd>{option.con}</dd></div>
      </dl>
    </section>
  </div>
}
