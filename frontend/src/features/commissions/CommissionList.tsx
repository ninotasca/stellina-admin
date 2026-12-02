import { BookingLifecycleDot } from './BookingLifecycleDot';
import { LineTypeBadge } from './LineTypeBadge';
import { getApiErrorMessage } from '../../platform/http/index';
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { commissionApi } from './api';
import { CreateBookingAction } from './CreateBookingAction';
import {
  BOOKING_LIFECYCLE_STAGES, QUICK_BOOKING_LIFECYCLE_STAGES, bookingLifecycleStage, initialLifecycleSelection,
  matchesBookingLifecycle,
} from './booking-lifecycle';
import { bookingLocation } from './booking-location';
import { bookingSearchText, matchesBookingLineSearch } from './booking-search';
import { CollectionFilter, CollectionFilterBar, compareDates, RowDisclosureButton, SortHeader, TableFrame } from '../../platform/ui/TailAdmin';
import { downloadCSV, timestampedFilename } from './csv';
import { formatWholeDollars } from '../../platform/ui/currency';
import { parseLocalDate } from '../../platform/ui/date';
import type {
  CommissionEventWithLineItems,
  CommissionLineItem,
  BookingStatus,
  PaymentStatus,
  LineType,
} from './types';

// ---------- Visual tokens ----------

const BOOKING_STATUS_BADGE: Record<BookingStatus, string> = {
  prospect: 'bg-gray-100 text-gray-700',
  tentative: 'bg-yellow-100 text-yellow-800',
  definite: 'bg-green-100 text-green-800',
  on_hold: 'bg-orange-100 text-orange-800',
  cancelled: 'bg-red-100 text-red-700',
  lost: 'bg-gray-200 text-gray-800',
};

const PAYMENT_STATUS_BADGE: Record<PaymentStatus, string> = {
  pending_booking: 'bg-gray-100 text-gray-600',
  upcoming: 'bg-gray-100 text-gray-700',
  invoiced: 'bg-blue-100 text-blue-800',
  paid: 'bg-emerald-100 text-emerald-800',
  on_hold: 'bg-orange-100 text-orange-800',
  cancelled: 'bg-red-100 text-red-700',
};

const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending_booking: 'Pending Booking',
  upcoming: 'Upcoming',
  invoiced: 'Invoiced',
  paid: 'Paid',
  on_hold: 'On Hold',
  cancelled: 'Cancelled',
};

const BOOKING_STATUS_OPTIONS: { value: BookingStatus; label: string }[] = [
  { value: 'definite', label: 'Definite' },
  { value: 'tentative', label: 'Tentative' },
  { value: 'prospect', label: 'Prospect' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'lost', label: 'Lost' },
];

const LINE_TYPE_OPTIONS: { value: LineType; label: string }[] = [
  { value: 'hotel', label: 'Hotel' },
  { value: 'dmc', label: 'DMC' },
  { value: 'air', label: 'Air' },
  { value: 'other', label: 'Other' },
];

const PAYMENT_STATUS_OPTIONS: { value: PaymentStatus; label: string }[] = [
  { value: 'pending_booking', label: 'Pending Booking' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'invoiced', label: 'Invoiced' },
  { value: 'paid', label: 'Paid' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'cancelled', label: 'Cancelled' },
];

const fmtMoney = (v: string | number | null | undefined): string => {
  if (v === null || v === undefined || v === '') return '';
  const n = num(v);
  if (Number.isNaN(n) || n === 0) return '';
  return formatWholeDollars(n);
};

const num = (v: string | number | null | undefined): number => {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(v.replace(/[$,]/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};

const fmtPercent = (v: string | number | null | undefined): string => {
  if (v === null || v === undefined || v === '') return '';
  const n = num(v);
  return n ? `${n}%` : '';
};

const sumCommission = (lines: CommissionLineItem[]): number =>
  lines.reduce((sum, line) => sum + num(line.commission_amount), 0);

const fmtDate = (v: string | null | undefined) => {
  if (!v) return '';
  return parseLocalDate(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
};

// Sort priority for booking status (higher = "more active")
const BOOKING_STATUS_RANK: Record<BookingStatus, number> = {
  definite: 6, tentative: 5, prospect: 4, on_hold: 3, cancelled: 2, lost: 1,
};

// Sort priority for payment status (higher = "more progressed")
const PAYMENT_RANK: Record<PaymentStatus, number> = {
  paid: 6, invoiced: 5, upcoming: 4, pending_booking: 3, on_hold: 2, cancelled: 1,
};

// ---------- Booking payment rollup ----------

interface PaymentRollup {
  primaryLabel: string;
  primaryClass: string;
  detail: { status: PaymentStatus; count: number }[];
}

function rollupPayment(ev: CommissionEventWithLineItems, lines: CommissionLineItem[]): PaymentRollup {
  // Pre-definite events don't have a payment lifecycle
  if (ev.booking_status !== 'definite') {
    return {
      primaryLabel: '—',
      primaryClass: 'bg-gray-50 text-gray-400',
      detail: [],
    };
  }
  if (lines.length === 0) {
    return { primaryLabel: '—', primaryClass: 'bg-gray-50 text-gray-400', detail: [] };
  }
  const counts = new Map<PaymentStatus, number>();
  for (const l of lines) counts.set(l.payment_status, (counts.get(l.payment_status) || 0) + 1);
  const detail = Array.from(counts.entries())
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => (PAYMENT_RANK[b.status] || 0) - (PAYMENT_RANK[a.status] || 0));

  if (detail.length === 1) {
    const only = detail[0];
    return {
      primaryLabel: PAYMENT_STATUS_LABEL[only.status],
      primaryClass: PAYMENT_STATUS_BADGE[only.status],
      detail,
    };
  }
  return {
    primaryLabel: 'Mixed',
    primaryClass: 'bg-purple-100 text-purple-800',
    detail,
  };
}

function bookingTablePayment(event: CommissionEventWithLineItems, lines: CommissionLineItem[], todayStart: number): PaymentRollup {
  const hasEnded = event.depart_date && parseLocalDate(event.depart_date).getTime() < todayStart;
  return rollupPayment(event, hasEnded ? lines : lines.filter(line => line.payment_status !== 'upcoming'));
}

// ---------- Sort helpers ----------

type SortDir = 'asc' | 'desc';

function flipDir<T extends string>(key: T, prevKey: T, prevDir: SortDir, defaultDirByKey: Partial<Record<T, SortDir>> = {}): { key: T; dir: SortDir } {
  if (key === prevKey) return { key, dir: prevDir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: defaultDirByKey[key] || 'asc' };
}


// ---------- Component ----------

const lifecycleOptions = BOOKING_LIFECYCLE_STAGES.map(({ key, label, color }) => ({ value: key, label, color }));
const defaultLifecycleStages = lifecycleOptions.filter(({ value }) => value !== 'completed').map(({ value }) => value);


type EventSortKey = 'meeting' | 'company' | 'status' | 'location' | 'start' | 'lineCount' | 'total';

const CommissionList: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState<CommissionEventWithLineItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters (multi-select). Year is seeded from ?year=YYYY so links from
  // breadcrumbs / dashboards can deep-link into a year-filtered list.
  const [search, setSearch] = useState('');
  const [statusSel, setStatusSel] = useState<Set<BookingStatus> | null>(null);
  const [typeSel, setTypeSel] = useState<Set<LineType> | null>(null);
  const [paymentSel, setPaymentSel] = useState<Set<PaymentStatus> | null>(null);
  const [yearSel, setYearSel] = useState<Set<string> | null>(() => {
    const y = searchParams.get('year');
    return y ? new Set([y]) : null;
  });
  const [lifecycle, setLifecycle] = useState(() => initialLifecycleSelection(searchParams.get('lifecycle'), defaultLifecycleStages));

  // Years available across the loaded data (line item arrival dates)
  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    for (const ev of events) {
      for (const li of ev.line_items) {
        if (li.arrival_date) years.add(new Date(li.arrival_date).getUTCFullYear());
      }
    }
    return Array.from(years).sort((a, b) => a - b).map((y) => ({ value: String(y), label: String(y) }));
  }, [events]);

  const [eventSort, setEventSort] = useState<{ key: EventSortKey; dir: SortDir }>({ key: 'start', dir: 'asc' });

  const [openEvents, setOpenEvents] = useState<Set<string>>(new Set());

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      setLoading(true); setError(null);
      const data = await commissionApi.listEvents();
      setEvents(data);
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Failed to load'));
    } finally {
      setLoading(false);
    }
  };

  // ---------- Filtering ----------

  type EventVisible = { event: CommissionEventWithLineItems; lines: CommissionLineItem[] };
  const todayStart = new Date().setHours(0, 0, 0, 0);
  const query = search.trim().toLowerCase();
  const hasLineFilters = typeSel !== null || paymentSel !== null || yearSel !== null;

  const visibleEvents: EventVisible[] = useMemo(() => {
    const today = new Date(todayStart);
    return events.flatMap(event => {
      if (statusSel !== null && !statusSel.has(event.booking_status)) return [];
      if (lifecycle.size !== lifecycleOptions.length) {
        const stage = bookingLifecycleStage(event, today);
        if (!matchesBookingLifecycle(stage, lifecycle)) return [];
      }

      const bookingText = query ? bookingSearchText(event) : '';
      const lines = event.line_items.filter(line => {
        if (typeSel !== null && !typeSel.has(line.line_type)) return false;
        if (paymentSel !== null && !paymentSel.has(line.payment_status)) return false;
        if (yearSel !== null && (!line.arrival_date || !yearSel.has(String(new Date(line.arrival_date).getUTCFullYear())))) return false;
        return !query || matchesBookingLineSearch(query, bookingText, line);
      });
      const matchesBookingWithoutLines = !event.line_items.length && !hasLineFilters &&
        bookingText.includes(query);
      return lines.length || matchesBookingWithoutLines ? [{ event, lines }] : [];
    });
  }, [events, statusSel, typeSel, paymentSel, yearSel, query, lifecycle, todayStart, hasLineFilters]);

  const hasLineScopedFilters = hasLineFilters || Boolean(query);

  // ---------- Sort wrappers ----------

  const sortedEvents = useMemo(() => {
    const arr = [...visibleEvents];
    const { key, dir } = eventSort;
    arr.sort((a, b) => {
      const ea = a.event, eb = b.event;
      let cmp = 0;
      const totalA = sumCommission(a.lines);
      const totalB = sumCommission(b.lines);
      switch (key) {
        case 'meeting': cmp = ea.meeting_name.localeCompare(eb.meeting_name); break;
        case 'company': cmp = (ea.client_company_name || '').localeCompare(eb.client_company_name || ''); break;
        case 'status': cmp = (BOOKING_STATUS_RANK[ea.booking_status] || 0) - (BOOKING_STATUS_RANK[eb.booking_status] || 0); break;
        case 'location': cmp = bookingLocation(ea).localeCompare(bookingLocation(eb)); break;
        case 'start': return compareDates(ea.arrival_date, eb.arrival_date, dir);
        case 'lineCount': cmp = a.lines.length - b.lines.length; break;
        case 'total': cmp = totalA - totalB; break;
      }
      return dir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [visibleEvents, eventSort]);

  const downloadEventsCSV = () => {
    const rows = sortedEvents.map(({ event: ev, lines }) => {
      const total = sumCommission(lines);
      const types = Array.from(new Set(lines.map((l) => l.line_type))).join(', ');
      const r = rollupPayment(ev, lines);
      const paymentText = r.detail.length === 0 ? '' : r.detail.length === 1
        ? PAYMENT_STATUS_LABEL[r.detail[0].status]
        : r.detail.map((d) => `${d.count} ${PAYMENT_STATUS_LABEL[d.status]}`).join(' · ');
      return [
        ev.meeting_name,
        ev.client_company_name || '',
        ev.booking_status,
        ev.booked_at || '',
        bookingLocation(ev),
        ev.arrival_date || '',
        ev.depart_date || '',
        types,
        lines.length,
        paymentText,
        total,
      ];
    });
    downloadCSV(timestampedFilename('bookings'),
      ['Meeting', 'Company', 'Status', 'Booked At', 'Location', 'Start', 'End', 'Line Types', 'Line Count', 'Payment', 'Total Commission'],
      rows);
  };

  const toggleEvent = (id: string) => {
    setOpenEvents((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const onEventSort = (key: EventSortKey) => setEventSort((prev) => flipDir(key, prev.key, prev.dir, { total: 'desc', start: 'asc', lineCount: 'desc' }));

  return (
    <div>
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Bookings</h1>
        <CreateBookingAction />
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <section className="ta-panel space-y-3" aria-label="Booking filters">
          <label className="ta-field max-w-lg"><span>Search bookings</span><input type="search" className="ta-control"
            value={search} onChange={event => setSearch(event.target.value)} placeholder="Meeting, company, hotel or person" /></label>
          <CollectionFilterBar wrap filters={QUICK_BOOKING_LIFECYCLE_STAGES.map(({ key, label, color, rule }) => ({
            label, colors: [color], description: rule, active: lifecycle.has(key),
            onClick: () => setLifecycle(previous => {
              const next = new Set(previous);
              if (next.has(key)) next.delete(key); else next.add(key);
              return next;
            }),
          }))} advancedActive={lifecycle.size !== defaultLifecycleStages.length || lifecycle.has('completed') ||
            yearSel !== null || statusSel !== null || typeSel !== null || paymentSel !== null}
            advanced={<>
              <CollectionFilter label="Booking Lifecycle" options={lifecycleOptions} selected={lifecycle}
                onChange={selection => setLifecycle(selection ?? new Set(lifecycleOptions.map(({ value }) => value)))} />
              <CollectionFilter label="Arrival Year" options={yearOptions} selected={yearSel} onChange={setYearSel} />
              <CollectionFilter label="Booking Status" options={BOOKING_STATUS_OPTIONS} selected={statusSel} onChange={setStatusSel} />
              <CollectionFilter label="Line Type" options={LINE_TYPE_OPTIONS} selected={typeSel} onChange={setTypeSel} />
              <CollectionFilter label="Payment Status" options={PAYMENT_STATUS_OPTIONS} selected={paymentSel} onChange={setPaymentSel} />
            </>} onClear={() => {
              setSearch(''); setLifecycle(new Set(defaultLifecycleStages)); setStatusSel(null); setTypeSel(null); setPaymentSel(null); setYearSel(null);
            }} />
        </section>

        {error && <div className="p-4 bg-red-100 text-red-700 rounded-md">{error}</div>}

        {loading ? (
          <div className="text-center py-12 text-gray-500">Loading…</div>
        ) : (
          <BookingsTable
            sortedEvents={sortedEvents}
            sort={eventSort}
            onSort={onEventSort}
            openEvents={openEvents}
            onToggleEvent={toggleEvent}
            onNavigateEvent={(id) => navigate(`/commissions/${id}`)}
            totalsAreFiltered={hasLineScopedFilters}
            todayStart={todayStart}
          />
        )}

        {!loading && (
          <div className="flex justify-end">
            <DownloadButton onClick={downloadEventsCSV} />
          </div>
        )}
      </div>
    </div>
  );
};

const DownloadButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    onClick={onClick}
    className="px-3 py-1.5 text-sm border border-gray-300 bg-white rounded-md hover:bg-gray-50 inline-flex items-center gap-1.5"
    title="Download bookings as CSV (opens in Excel)"
  >
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
    </svg>
    Download CSV
  </button>
);

// ---------- Bookings table ----------

const bookingNameClass = 'text-left font-semibold text-brand-700 hover:underline';

const BookingsTable: React.FC<{
  sortedEvents: { event: CommissionEventWithLineItems; lines: CommissionLineItem[] }[];
  sort: { key: EventSortKey; dir: SortDir };
  onSort: (k: EventSortKey) => void;
  openEvents: Set<string>;
  onToggleEvent: (id: string) => void;
  onNavigateEvent: (id: string) => void;
  totalsAreFiltered: boolean;
  todayStart: number;
}> = ({ sortedEvents, sort, onSort, openEvents, onToggleEvent, onNavigateEvent, totalsAreFiltered, todayStart }) => {
  if (sortedEvents.length === 0) {
    return <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">No bookings match these filters.</div>;
  }
  const grandTotal = sortedEvents.reduce((sum, { lines }) => sum + sumCommission(lines), 0);
  const totalLabel = totalsAreFiltered ? 'Filtered Total' : 'Total';
  const today = new Date(todayStart);
  return (
    <TableFrame label="Booking results">
        <table className="ta-table ta-expandable-table ta-bookings-table" role="table">
          <colgroup>
            <col span={2} />
            <col span={2} className="ta-bookings-fixed-column" />
            <col span={4} />
          </colgroup>
          <thead role="rowgroup" className="bg-gray-50">
            <tr role="row">
              <SortHeader active={sort.key === 'company'} dir={sort.dir} onClick={() => onSort('company')}>Company Name</SortHeader>
              <SortHeader active={sort.key === 'meeting'} dir={sort.dir} onClick={() => onSort('meeting')}>Meeting Name</SortHeader>
              <SortHeader active={sort.key === 'status'} dir={sort.dir} onClick={() => onSort('status')}>Status</SortHeader>
              <SortHeader active={sort.key === 'start'} dir={sort.dir} onClick={() => onSort('start')}>Start</SortHeader>
              <SortHeader active={sort.key === 'location'} dir={sort.dir} onClick={() => onSort('location')}>Location</SortHeader>
              <SortHeader active={sort.key === 'lineCount'} dir={sort.dir} onClick={() => onSort('lineCount')}>Lines</SortHeader>
              <SortHeader right active={sort.key === 'total'} dir={sort.dir} onClick={() => onSort('total')}>
                <span className="whitespace-nowrap">{totalLabel}</span>
              </SortHeader>
              <th scope="col" role="columnheader" className="ta-row-toggle-cell"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {sortedEvents.map(({ event: ev, lines }) => {
              const canExpand = lines.length > 1;
              const open = canExpand && openEvents.has(ev.id);
              const toggle = () => onToggleEvent(ev.id);
              const types = Array.from(new Set(lines.map((l) => l.line_type)));
              const total = sumCommission(lines);
              const stage = bookingLifecycleStage(ev, today);
              const needsAttention = stage === 'needs_invoice' || stage === 'awaiting_payment' || stage === 'needs_review';
              const attentionColor = needsAttention ? BOOKING_LIFECYCLE_STAGES.find(item => item.key === stage)?.color : undefined;
              return (
                <React.Fragment key={ev.id}>
                  <tr role="row" className={canExpand ? 'ta-expandable-row' : undefined}
                    data-expanded={open ? 'true' : undefined} data-attention={needsAttention ? stage : undefined}
                    style={attentionColor ? { '--ta-booking-attention-color': attentionColor } as React.CSSProperties : undefined}
                    onClick={canExpand ? toggle : undefined}>
                    <td role="cell" data-label="Company Name" className="px-3 py-2 text-gray-700">
                      <span className="flex items-start gap-2">
                        <BookingLifecycleDot stage={stage} />
                        {ev.client_company_name ? (
                          <Link to={`/commissions/${ev.id}`} className={bookingNameClass} onClick={event => event.stopPropagation()}>
                            {ev.client_company_name}
                          </Link>
                        ) : <span>—</span>}
                      </span>
                    </td>
                    <th scope="row" role="rowheader" data-label="Meeting Name">
                      <button type="button" onClick={event => { event.stopPropagation(); onNavigateEvent(ev.id); }}
                        className={bookingNameClass}>
                        {ev.meeting_name}
                      </button>
                    </th>
                    <td role="cell" data-label="Status" className="px-3 py-2">
                      <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium ${BOOKING_STATUS_BADGE[ev.booking_status]}`}>
                        {ev.booking_status.replace('_', ' ')}
                      </span>
                    </td>
                    <td role="cell" data-label="Start" className="px-3 py-2 text-gray-700">
                      <span className="whitespace-nowrap">
                        {ev.arrival_date ? <time dateTime={ev.arrival_date}>{fmtDate(ev.arrival_date)}</time> : '—'}
                      </span>
                    </td>
                    <td role="cell" data-label="Location" className="px-3 py-2 text-gray-700">{bookingLocation(ev) || '—'}</td>
                    <td role="cell" data-label="Lines" className="px-3 py-2">
                      <div className="flex flex-col items-start gap-1">
                        {types.map((t) => (
                          <LineTypeBadge key={t} type={t} compact />
                        ))}
                      </div>
                    </td>
                    <td role="cell" data-label="Total" className="px-3 py-2 text-right font-medium tabular-nums">
                      <span className="whitespace-nowrap">{fmtMoney(total) || '—'}</span>
                    </td>
                    <td role="cell" className="ta-row-toggle-cell">
                      {canExpand && <RowDisclosureButton label={`lines for ${ev.meeting_name}`} expanded={open} onToggle={toggle} />}
                    </td>
                  </tr>
                  {open && (
                    <tr role="row" className="ta-booking-detail">
                      <td role="cell" colSpan={8}>
                        <div className="overflow-x-auto ps-5 [contain:inline-size] sm:ps-8" role="region"
                          aria-label={`Commission lines for ${ev.meeting_name}`} tabIndex={0}>
                          <table className="ta-expandable-table w-full min-w-[40rem] table-fixed text-left text-xs">
                            <thead className="text-gray-900">
                              <tr>
                                <th scope="col" className="w-1/4 px-2 py-2">Vendor</th>
                                <th scope="col" className="px-2 py-2">Line Type</th>
                                <th scope="col" className="px-2 py-2 text-right">Revenue</th>
                                <th scope="col" className="px-2 py-2 text-right">Commission Rate</th>
                                <th scope="col" className="px-2 py-2 text-right">Commission</th>
                                <th scope="col" className="w-32 px-2 py-2">Payment</th>
                              </tr>
                            </thead>
                            <tbody>
                              {lines.map((line, index) => (
                                <tr key={line.id} className="ta-expanded-detail" data-stripe={index % 2 === 0 ? 'a' : 'b'}>
                                  <th scope="row" className="break-words px-2 py-2 font-medium">
                                    {(line.line_type === 'hotel' ? line.resort_hotel || line.company_name : line.company_name) || 'Unnamed vendor'}
                                  </th>
                                  <td className="px-2 py-2"><LineTypeBadge type={line.line_type} compact /></td>
                                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{fmtMoney(line.revenue) || '—'}</td>
                                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{fmtPercent(line.commission_pct) || '—'}</td>
                                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{fmtMoney(line.commission_amount) || '—'}</td>
                                  <td className="px-2 py-2"><PaymentRollupCell rollup={bookingTablePayment(ev, [line], todayStart)} /></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
          <tfoot role="rowgroup" className="bg-gray-50 border-t-2 border-gray-300">
            <tr role="row">
              <td role="cell" colSpan={6} className="px-3 py-2 text-right text-xs uppercase tracking-wider font-semibold text-gray-700">
                {totalLabel} ({sortedEvents.length} {sortedEvents.length === 1 ? 'booking' : 'bookings'})
              </td>
              <td role="cell" data-label="Total" className="px-3 py-2 text-right font-bold tabular-nums text-gray-900">
                <span className="whitespace-nowrap">{fmtMoney(grandTotal) || '—'}</span>
              </td>
              <td role="cell" className="ta-row-toggle-cell" />
            </tr>
          </tfoot>
        </table>
    </TableFrame>
  );
};

const PaymentRollupCell: React.FC<{ rollup: PaymentRollup }> = ({ rollup }) => {
  if (rollup.detail.length === 0) {
    return <span className="text-gray-300 text-xs">—</span>;
  }
  if (rollup.detail.length === 1) {
    return (
      <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium ${rollup.primaryClass}`}>
        {rollup.primaryLabel}
      </span>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      {rollup.detail.map((d) => (
        <span key={d.status} className={`inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-medium ${PAYMENT_STATUS_BADGE[d.status]}`}>
          <span className="font-semibold">{d.count}</span>
          <span>{PAYMENT_STATUS_LABEL[d.status]}</span>
        </span>
      ))}
    </div>
  );
};

export default CommissionList;
