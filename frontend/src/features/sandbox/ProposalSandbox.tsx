import { useMemo, useState } from 'react'

type Group = 'recommended' | 'alternates' | 'turn-downs'
type Venue = {
  id: string; name: string; brand: string; location: string; airport: string; group: Group
  perPerson: number; total: number; meetingSpace: number | null; roomNights: number
  breakfast: string; dinner: string; note: string; accent: string
}

const venues: Venue[] = [
  { id: 'iberostar-selection', name: 'Iberostar Selection Rose Hall Suites', brand: 'Iberostar Hotels', location: 'Montego Bay, Jamaica', airport: '20 min', group: 'recommended', perPerson: 251, total: 303208, meetingSpace: 4214, roomNights: 604, breakfast: '$32 per person, inclusive', dinner: 'Buffet from $44 or plated from $53. Complimentary three-hour group dinner above $50K room revenue.', note: 'Strong all-inclusive value and the clearest private-event offer in the first group.', accent: 'from-amber-100 via-orange-50 to-white' },
  { id: 'iberostar-waves', name: 'Iberostar Waves Rose Hall Beach', brand: 'Iberostar Hotels', location: 'Montego Bay, Jamaica', airport: '20 min', group: 'recommended', perPerson: 183, total: 221064, meetingSpace: 2028, roomNights: 604, breakfast: '$32 per person, or use included hotel outlets', dinner: 'Buffet from $44 or plated from $53. A complimentary dinner may apply above $50K.', note: 'Lowest cost in the recommended group; meeting space is the main tradeoff.', accent: 'from-sky-100 via-cyan-50 to-white' },
  { id: 'dreams-rose-hall', name: 'Dreams Rose Hall', brand: 'Hyatt Hotels', location: 'Montego Bay, Jamaica', airport: '15 min', group: 'recommended', perPerson: 265, total: 320120, meetingSpace: 20000, roomNights: 604, breakfast: 'See banquet menu', dinner: 'Comp concessions can be applied; other selections follow the banquet menu.', note: 'Best meeting-space capacity among the preferred options.', accent: 'from-emerald-100 via-teal-50 to-white' },
  { id: 'hyatt-ziva', name: 'Hyatt Zilara & Ziva Rose Hall', brand: 'Hyatt Hotels', location: 'Montego Bay, Jamaica', airport: '15 min', group: 'recommended', perPerson: 299, total: 361192, meetingSpace: 18000, roomNights: 604, breakfast: 'Private breakfast available with menu surcharge', dinner: 'Private dinner available with menu surcharge', note: 'Premium option with strong meeting space and a recognizable brand.', accent: 'from-violet-100 via-fuchsia-50 to-white' },
  { id: 'ocean-coral', name: 'Ocean Coral Spring', brand: 'H10 Hotels', location: 'Montego Bay, Jamaica', airport: '40 min', group: 'recommended', perPerson: 230, total: 277840, meetingSpace: 9041, roomNights: 604, breakfast: '$35 per person plus 15% tax', dinner: 'Buffet from $70 per person plus 15% tax', note: 'Competitive room pricing; private-event surcharges need to be modeled separately.', accent: 'from-blue-100 via-indigo-50 to-white' },
  { id: 'royalton-negril', name: 'Royalton Negril', brand: 'Autograph Collection', location: 'Negril, Jamaica', airport: '1 hr 15 min', group: 'recommended', perPerson: 241, total: 319120, meetingSpace: 9981, roomNights: 604, breakfast: 'Available at additional cost from the banquet kit', dinner: 'Menu includes venue, setup, service, and standard open bar; enhancements are quoted separately.', note: 'Excellent beach setting; reopening timing and airport transfer are the key risks.', accent: 'from-rose-100 via-pink-50 to-white' },
  { id: 'club-med', name: 'Club Med Turkoise', brand: 'Club Med', location: 'Providenciales, Turks & Caicos', airport: '20 min', group: 'alternates', perPerson: 235, total: 283880, meetingSpace: null, roomNights: 604, breakfast: 'Included in the resort restaurant; no private breakfast venue', dinner: 'Semi-private restaurant space is included. A nearby private venue is approximately $200 per person.', note: 'Intimate resort feel, but the private-event plan needs a different format.', accent: 'from-cyan-100 via-sky-50 to-white' },
  { id: 'kunuku', name: 'Kunuku Resort All Inclusive Curaçao', brand: 'Wyndham', location: 'Willemstad, Curaçao', airport: '15 min', group: 'turn-downs', perPerson: 130, total: 157440, meetingSpace: null, roomNights: 604, breakfast: 'Private breakfast is not available', dinner: 'Dinner would be the regular restaurant buffet', note: 'Lowest price, but it does not support the private-event experience requested.', accent: 'from-gray-200 via-gray-100 to-white' },
]

const labels: Record<Group, string> = { recommended: 'Recommended', alternates: 'Alternates', 'turn-downs': 'Turn downs' }
const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)

function Metric({ label, value, large = false }: { label: string; value: string; large?: boolean }) {
  return <div><dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500">{label}</dt><dd className={`mt-1 font-semibold text-gray-900 ${large ? 'text-xl' : 'text-sm'}`}>{value}</dd></div>
}

function VenueCard({ venue, chosen, clientMode, onChoose, onOpen }: { venue: Venue; chosen: boolean; clientMode: boolean; onChoose: () => void; onOpen: () => void }) {
  return <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
    <div className={`bg-gradient-to-br ${venue.accent} p-5`}>
      <div className="flex items-start justify-between gap-3"><span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-gray-700 ring-1 ring-black/5">{labels[venue.group]}</span><label className="flex cursor-pointer items-center gap-2 rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-gray-700 ring-1 ring-black/5"><input type="checkbox" checked={chosen} onChange={onChoose} className="h-4 w-4 rounded" /> Compare</label></div>
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.12em] text-gray-600">{venue.location}</p><h2 className="mt-1 text-xl font-semibold leading-tight text-gray-950">{venue.name}</h2><p className="mt-1 text-sm text-gray-600">{venue.brand}</p>
    </div>
    <div className="space-y-4 p-5">
      <dl className="grid grid-cols-2 gap-4"><Metric label="Per person" value={`${money(venue.perPerson)} / night`} large /><Metric label="Program rooms" value={money(venue.total)} large /><Metric label="Airport" value={venue.airport} /><Metric label="Meeting space" value={venue.meetingSpace ? `${venue.meetingSpace.toLocaleString()} sq ft` : 'Not provided'} /></dl>
      {!clientMode && <div className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950"><strong className="block text-xs uppercase tracking-wide text-amber-800">Advisor note</strong>{venue.note}</div>}
      <button type="button" onClick={onOpen} className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50">View proposal details</button>
    </div>
  </article>
}

function DetailPanel({ venue, clientMode, close }: { venue: Venue; clientMode: boolean; close: () => void }) {
  const [draft, setDraft] = useState('')
  const [feedback, setFeedback] = useState('')
  return <div className="fixed inset-0 z-50 flex justify-end bg-gray-950/35" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
    <section role="dialog" aria-modal="true" aria-label={`${venue.name} details`} className="h-full w-full max-w-2xl overflow-y-auto bg-white shadow-2xl">
      <div className={`bg-gradient-to-br ${venue.accent} p-6 sm:p-8`}><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-600">{venue.location}</p><h2 className="mt-2 text-2xl font-semibold text-gray-950">{venue.name}</h2></div><button type="button" onClick={close} className="rounded-full bg-white/80 px-3 py-1.5 text-sm font-semibold ring-1 ring-black/10">Close</button></div></div>
      <div className="space-y-6 p-6 sm:p-8">
        <dl className="grid gap-5 rounded-2xl border border-gray-200 p-5 sm:grid-cols-3"><Metric label="Room rate" value={`${money(venue.perPerson)} pp/night`} large /><Metric label="Total rooms" value={money(venue.total)} large /><Metric label="Room nights" value={venue.roomNights.toLocaleString()} large /><Metric label="Airport" value={venue.airport} /><Metric label="Taxes" value="Included" /><Metric label="Meeting space" value={venue.meetingSpace ? `${venue.meetingSpace.toLocaleString()} sq ft` : 'Not provided'} /></dl>
        <section className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-gray-200 p-5"><h3 className="font-semibold">Private breakfast</h3><p className="mt-2 text-sm leading-6 text-gray-600">{venue.breakfast}</p></div><div className="rounded-2xl border border-gray-200 p-5"><h3 className="font-semibold">Final dinner</h3><p className="mt-2 text-sm leading-6 text-gray-600">{venue.dinner}</p></div></section>
        {!clientMode && <section className="rounded-2xl bg-amber-50 p-5"><h3 className="text-xs font-semibold uppercase tracking-wide text-amber-900">Internal advisor perspective</h3><p className="mt-2 text-sm leading-6 text-amber-950">{venue.note}</p></section>}
        <section className="rounded-2xl border border-brand-200 bg-brand-50/50 p-5"><div className="flex justify-between gap-3"><h3 className="font-semibold">Client feedback</h3><span className="text-xs text-gray-500">Session-only prototype</span></div>{feedback && <p className="mt-3 rounded-xl bg-white p-3 text-sm ring-1 ring-brand-100">{feedback}</p>}<textarea rows={3} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Add a question, reaction, or next step…" className="ta-control mt-3 w-full" /><div className="mt-3 flex gap-2"><button type="button" className="ta-primary" onClick={() => { if (draft.trim()) { setFeedback(draft.trim()); setDraft('') } }}>Add feedback</button><button type="button" className="ta-control" onClick={() => setFeedback('★ Added to client favorites')}>★ Favorite</button></div></section>
      </div>
    </section>
  </div>
}

function Comparison({ rows, open }: { rows: Venue[]; open: (venue: Venue) => void }) {
  if (!rows.length) return <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center"><h2 className="text-lg font-semibold">Choose venues to compare</h2><p className="mt-2 text-sm text-gray-600">Return to Explore and select up to four options.</p></div>
  const fields: [string, (venue: Venue) => string][] = [['Per person / night', v => money(v.perPerson)], ['Total room cost', v => money(v.total)], ['Airport transfer', v => v.airport], ['Meeting space', v => v.meetingSpace ? `${v.meetingSpace.toLocaleString()} sq ft` : 'Not provided'], ['Private breakfast', v => v.breakfast], ['Final dinner', v => v.dinner]]
  return <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm"><table className="min-w-[800px] w-full text-left text-sm"><thead><tr className="border-b bg-gray-50"><th className="sticky left-0 z-10 bg-gray-50 p-4 text-xs uppercase tracking-wide text-gray-500">Comparison</th>{rows.map(venue => <th key={venue.id} className="min-w-52 p-4"><button type="button" onClick={() => open(venue)} className="text-left font-semibold text-brand-700 hover:underline">{venue.name}</button><span className="mt-1 block text-xs font-normal text-gray-500">{venue.location}</span></th>)}</tr></thead><tbody>{fields.map(([label, value]) => <tr key={label} className="border-b align-top last:border-0"><th className="sticky left-0 bg-white p-4 font-semibold text-gray-700">{label}</th>{rows.map(venue => <td key={venue.id} className="p-4 leading-6 text-gray-600">{value(venue)}</td>)}</tr>)}</tbody></table></div>
}

export default function ProposalSandbox() {
  const [group, setGroup] = useState<'all' | Group>('recommended')
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'cards' | 'compare'>('cards')
  const [clientMode, setClientMode] = useState(false)
  const [chosen, setChosen] = useState(['iberostar-selection', 'iberostar-waves', 'dreams-rose-hall'])
  const [detail, setDetail] = useState<Venue | null>(null)
  const rows = useMemo(() => venues.filter(venue => (group === 'all' || venue.group === group) && `${venue.name} ${venue.brand} ${venue.location}`.toLowerCase().includes(query.trim().toLowerCase())), [group, query])
  const chosenRows = chosen.map(id => venues.find(venue => venue.id === id)).filter((venue): venue is Venue => Boolean(venue))
  const toggle = (id: string) => setChosen(current => current.includes(id) ? current.filter(value => value !== id) : current.length < 4 ? [...current, id] : current)

  return <div className="min-h-screen bg-[#f6f7f9]">
    <header className="border-b border-gray-200 bg-white"><div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><div className="flex items-center gap-2"><span className="rounded-full bg-fuchsia-100 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-800">Sandbox</span><span className="text-sm text-gray-500">Interactive proposal prototype</span></div><h1 className="mt-3 text-3xl font-semibold tracking-tight">Red Aspen 2028 venue proposal</h1><p className="mt-2 text-sm leading-6 text-gray-600">June 3–8, 2028 · 604 guest room nights · A client-friendly alternative to the Cvent comparison grid.</p></div><div className="flex flex-wrap gap-2"><label className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm font-semibold"><input type="checkbox" checked={clientMode} onChange={event => setClientMode(event.target.checked)} className="h-4 w-4 rounded" /> Client review mode</label><button type="button" className="ta-primary" onClick={() => setView('compare')}>Compare shortlist ({chosen.length})</button></div></div></div></header>
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-2xl border bg-white p-4"><Metric label="Recommended" value="6 venues" large /></div><div className="rounded-2xl border bg-white p-4"><Metric label="Best room value" value="$183 pp/night" large /></div><div className="rounded-2xl border bg-white p-4"><Metric label="Largest meeting space" value="20,000 sq ft" large /></div><div className="rounded-2xl border bg-white p-4"><Metric label="Shortlist" value={`${chosen.length} selected`} large /></div></section>
      <section className="rounded-2xl border bg-white p-4 shadow-sm"><div className="flex flex-wrap items-end justify-between gap-4"><div className="flex flex-wrap gap-2">{([['recommended', 'Recommended'], ['alternates', 'Alternates'], ['turn-downs', 'Turn downs'], ['all', 'All venues']] as const).map(([value, label]) => <button type="button" key={value} onClick={() => setGroup(value)} aria-pressed={group === value} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${group === value ? 'bg-gray-950 text-white' : 'bg-gray-100 text-gray-700'}`}>{label}</button>)}</div><div className="flex flex-1 flex-wrap justify-end gap-2"><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search venue or destination…" className="ta-control min-w-[220px] flex-1 sm:max-w-sm" /><div className="inline-flex rounded-xl border p-1"><button type="button" onClick={() => setView('cards')} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${view === 'cards' ? 'bg-gray-100' : 'text-gray-600'}`}>Explore</button><button type="button" onClick={() => setView('compare')} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${view === 'compare' ? 'bg-gray-100' : 'text-gray-600'}`}>Compare</button></div></div></div>{!clientMode && <p className="mt-3 text-xs text-gray-500">Internal advisor notes are visible. Turn on client review mode to hide them.</p>}</section>
      {view === 'compare' ? <Comparison rows={chosenRows} open={setDetail} /> : rows.length ? <section className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{rows.map(venue => <VenueCard key={venue.id} venue={venue} chosen={chosen.includes(venue.id)} clientMode={clientMode} onChoose={() => toggle(venue.id)} onOpen={() => setDetail(venue)} />)}</section> : <div className="rounded-2xl border border-dashed bg-white p-10 text-center text-gray-600">No venues match this view.</div>}
      <footer className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50 p-4 text-sm leading-6 text-fuchsia-950"><strong>Sandbox prototype:</strong> selections and feedback are stored only in this browser session. A production version could persist comments, track client favorites, publish share links, and import each new Cvent workbook into this presentation.</footer>
    </div>
    {detail && <DetailPanel venue={detail} clientMode={clientMode} close={() => setDetail(null)} />}
  </div>
}
