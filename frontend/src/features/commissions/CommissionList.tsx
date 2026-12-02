import { LineTypeBadge } from './LineTypeBadge';
import { getApiErrorMessage } from '../../platform/http/index';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { commissionApi } from './api';
import { BOOKING_LIFECYCLE_STAGES, bookingLifecycleStage, type BookingLifecycleStage } from './booking-lifecycle';
import { bookingDestination, bookingLocation } from './booking-location';
import { CollectionFilter, CollectionFilterBar, compareDates, RowDisclosureButton, SortHeader, TableFrame, ViewSelect } from '../../platform/ui/TailAdmin';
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

// ---------- Payment rollup for Events view ----------

interface PaymentRollup {
  primaryLabel: string;
  primaryClass: string;
  detail: { status: PaymentStatus; count: number }[];
  rank: number; // for sorting
}

function rollupPayment(ev: CommissionEventWithLineItems, lines: CommissionLineItem[]): PaymentRollup {
  // Pre-definite events don't have a payment lifecycle
  if (ev.booking_status !== 'definite') {
    return {
      primaryLabel: '—',
      primaryClass: 'bg-gray-50 text-gray-400',
      detail: [],
      rank: -1,
    };
  }
  if (lines.length === 0) {
    return { primaryLabel: '—', primaryClass: 'bg-gray-50 text-gray-400', detail: [], rank: -1 };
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
      rank: PAYMENT_RANK[only.status] || 0,
    };
  }
  // Mixed — rank by the dominant status
  return {
    primaryLabel: 'Mixed',
    primaryClass: 'bg-purple-100 text-purple-800',
    detail,
    rank: detail[0] ? (PAYMENT_RANK[detail[0].status] || 0) : 0,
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

type ViewMode = 'events' | 'lines' | 'expanded';
const lifecycleOptions = BOOKING_LIFECYCLE_STAGES.map(({ key, label }) => ({ value: key, label }));
const defaultLifecycleStages = lifecycleOptions.filter(({ value }) => value !== 'completed').map(({ value }) => value);
const quickLifecycleStages = BOOKING_LIFECYCLE_STAGES.filter(({ key }) =>
  key !== 'on_hold' && key !== 'lost' && key !== 'needs_review');


// Sort keys per view
type EventSortKey = 'meeting' | 'company' | 'status' | 'location' | 'start' | 'end' | 'lineCount' | 'payment' | 'total';
type LineSortKey = 'meeting' | 'type' | 'vendor' | 'arrival' | 'depart' | 'payment' | 'commission';
type ExpandedSortKey = 'meeting' | 'type' | 'vendor' | 'resort' | 'booking' | 'arrival' | 'depart' | 'revenue' | 'pct' | 'commission' | 'paymentStatus' | 'invoiceSent' | 'paidDate';

const CommissionList: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState<CommissionEventWithLineItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>('events');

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
  const [lifecycle, setLifecycle] = useState<Set<BookingLifecycleStage>>(() => new Set(defaultLifecycleStages));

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

  // Per-view sort state
  const [eventSort, setEventSort] = useState<{ key: EventSortKey; dir: SortDir }>({ key: 'start', dir: 'asc' });
  const [lineSort, setLineSort] = useState<{ key: LineSortKey; dir: SortDir }>({ key: 'arrival', dir: 'asc' });
  const [expandedSort, setExpandedSort] = useState<{ key: ExpandedSortKey; dir: SortDir }>({ key: 'arrival', dir: 'asc' });

  // Accordion expansion state for events view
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
        if (!lifecycle.has(stage) && !(stage === 'coming_soon' && lifecycle.has('booked'))) return [];
      }

      const location = bookingLocation(event);
      const destination = bookingDestination(event);
      const searchableLocation = location === destination ? location : `${location} ${destination}`;
      const lines = event.line_items.filter(line => {
        if (typeSel !== null && !typeSel.has(line.line_type)) return false;
        if (paymentSel !== null && !paymentSel.has(line.payment_status)) return false;
        if (yearSel !== null && (!line.arrival_date || !yearSel.has(String(new Date(line.arrival_date).getUTCFullYear())))) return false;
        return !query || [event.meeting_name, line.company_name, line.resort_hotel, searchableLocation, event.client_company_name]
          .join(' ').toLowerCase().includes(query);
      });
      const matchesBookingWithoutLines = !event.line_items.length && !hasLineFilters &&
        [event.meeting_name, searchableLocation, event.client_company_name].join(' ').toLowerCase().includes(query);
      return lines.length || matchesBookingWithoutLines ? [{ event, lines }] : [];
    });
  }, [events, statusSel, typeSel, paymentSel, yearSel, query, lifecycle, todayStart, hasLineFilters]);

  const visibleLines = useMemo(() => {
    const out: { event: CommissionEventWithLineItems; line: CommissionLineItem }[] = [];
    for (const { event: ev, lines } of visibleEvents) {
      for (const line of lines) out.push({ event: ev, line });
    }
    return out;
  }, [visibleEvents]);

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
        case 'end': return compareDates(ea.depart_date, eb.depart_date, dir);
        case 'lineCount': cmp = a.lines.length - b.lines.length; break;
        case 'payment': cmp = bookingTablePayment(ea, a.lines, todayStart).rank - bookingTablePayment(eb, b.lines, todayStart).rank; break;
        case 'total': cmp = totalA - totalB; break;
      }
      return dir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [visibleEvents, eventSort, todayStart]);

  const sortedLines = useMemo(() => {
    const arr = [...visibleLines];
    const { key, dir } = lineSort;
    arr.sort((a, b) => {
      let cmp = 0;
      switch (key) {
        case 'meeting': cmp = a.event.meeting_name.localeCompare(b.event.meeting_name); break;
        case 'type': cmp = a.line.line_type.localeCompare(b.line.line_type); break;
        case 'vendor': cmp = (a.line.company_name || '').localeCompare(b.line.company_name || ''); break;
        case 'arrival': return compareDates(a.line.arrival_date, b.line.arrival_date, dir);
        case 'depart': return compareDates(a.line.depart_date, b.line.depart_date, dir);
        case 'payment': cmp = (PAYMENT_RANK[a.line.payment_status] || 0) - (PAYMENT_RANK[b.line.payment_status] || 0); break;
        case 'commission': cmp = num(a.line.commission_amount) - num(b.line.commission_amount); break;
      }
      return dir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [visibleLines, lineSort]);

  const sortedExpanded = useMemo(() => {
    const arr = [...visibleLines];
    const { key, dir } = expandedSort;
    arr.sort((a, b) => {
      let cmp = 0;
      const al = a.line, bl = b.line;
      switch (key) {
        case 'meeting': cmp = a.event.meeting_name.localeCompare(b.event.meeting_name); break;
        case 'type': cmp = al.line_type.localeCompare(bl.line_type); break;
        case 'vendor': cmp = (al.company_name || '').localeCompare(bl.company_name || ''); break;
        case 'resort': cmp = (al.resort_hotel || '').localeCompare(bl.resort_hotel || ''); break;
        case 'booking': cmp = (BOOKING_STATUS_RANK[a.event.booking_status] || 0) - (BOOKING_STATUS_RANK[b.event.booking_status] || 0); break;
        case 'arrival': return compareDates(al.arrival_date, bl.arrival_date, dir);
        case 'depart': return compareDates(al.depart_date, bl.depart_date, dir);
        case 'revenue': cmp = num(al.revenue) - num(bl.revenue); break;
        case 'pct': cmp = num(al.commission_pct) - num(bl.commission_pct); break;
        case 'commission': cmp = num(al.commission_amount) - num(bl.commission_amount); break;
        case 'paymentStatus': cmp = (PAYMENT_RANK[al.payment_status] || 0) - (PAYMENT_RANK[bl.payment_status] || 0); break;
        case 'invoiceSent': return compareDates(al.invoice_sent_date, bl.invoice_sent_date, dir);
        case 'paidDate': return compareDates(al.paid_date, bl.paid_date, dir);
      }
      return dir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [visibleLines, expandedSort]);

  // ---------- CSV downloads ----------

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

  const downloadLinesCSV = () => {
    const rows = sortedLines.map(({ event: ev, line: l }) => [
      ev.meeting_name, l.line_type, l.company_name || '',
      l.arrival_date || '', l.depart_date || '',
      l.payment_status, num(l.commission_amount),
    ]);
    downloadCSV(timestampedFilename('commission-lines'),
      ['Meeting', 'Type', 'Vendor', 'Arrival', 'Depart', 'Payment', 'Commission'],
      rows);
  };

  const downloadExpandedCSV = () => {
    const rows = sortedExpanded.map(({ event: ev, line: l }) => [
      ev.meeting_name, l.line_type, l.company_name || '', l.resort_hotel || '',
      ev.booking_status, l.arrival_date || '', l.depart_date || '',
      num(l.revenue), l.commission_pct ?? '', num(l.commission_amount),
      l.payment_status, l.invoice_sent_date || '', l.paid_date || '',
    ]);
    downloadCSV(timestampedFilename('commission-detail'),
      ['Meeting', 'Type', 'Vendor', 'Resort/Hotel', 'Booking', 'Arrival', 'Depart',
       'Revenue', 'Comm %', 'Commission',
       'Payment', 'Invoice Sent', 'Paid Date'],
      rows);
  };

  // ---------- Other handlers ----------

  const toggleEvent = (id: string) => {
    setOpenEvents((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const onEventSort = (key: EventSortKey) => setEventSort((prev) => flipDir(key, prev.key, prev.dir, { total: 'desc', start: 'asc', end: 'asc', lineCount: 'desc' }));
  const onLineSort = (key: LineSortKey) => setLineSort((prev) => flipDir(key, prev.key, prev.dir, { commission: 'desc', arrival: 'asc', depart: 'asc' }));
  const onExpandedSort = (key: ExpandedSortKey) => setExpandedSort((prev) => flipDir(key, prev.key, prev.dir, { commission: 'desc', revenue: 'desc', arrival: 'asc', depart: 'asc' }));

  return (
    <div>
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Bookings</h1>
        <button
          onClick={() => navigate('/commissions/new')}
          className="ta-primary"
        >
          + New Booking
        </button>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <section className="ta-panel space-y-3" aria-label="Booking filters and view">
          <div className="grid items-end gap-3 sm:grid-cols-2">
            <label className="ta-field"><span>Search bookings</span><input type="search" className="ta-control"
              value={search} onChange={event => setSearch(event.target.value)} placeholder="Meeting, company, or hotel" /></label>
            <ViewSelect<ViewMode> label="View" value={view} onChange={setView} options={[
              { value: 'events', label: 'Bookings' }, { value: 'lines', label: 'Lines' }, { value: 'expanded', label: 'Expanded' },
            ]} />
          </div>
          <CollectionFilterBar wrap filters={quickLifecycleStages.map(({ key, label, color, rule }) => ({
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
        ) : view === 'events' ? (
          <EventsView
            sortedEvents={sortedEvents}
            sort={eventSort}
            onSort={onEventSort}
            openEvents={openEvents}
            onToggleEvent={toggleEvent}
            onNavigateEvent={(id) => navigate(`/commissions/${id}`)}
            totalsAreFiltered={hasLineScopedFilters}
            todayStart={todayStart}
          />
        ) : view === 'lines' ? (
          <LinesView
            sortedLines={sortedLines}
            sort={lineSort}
            onSort={onLineSort}
            onNavigateEvent={(id) => navigate(`/commissions/${id}`)}
          />
        ) : (
          <ExpandedView
            sortedLines={sortedExpanded}
            sort={expandedSort}
            onSort={onExpandedSort}
            onNavigateEvent={(id) => navigate(`/commissions/${id}`)}
          />
        )}

        {!loading && (
          <div className="flex justify-end">
            <DownloadButton onClick={view === 'events' ? downloadEventsCSV : view === 'lines' ? downloadLinesCSV : downloadExpandedCSV} />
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
    title="Download current view as CSV (opens in Excel)"
  >
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
    </svg>
    Download CSV
  </button>
);

// ---------- Events view (rolled up + accordion) ----------

const EventsView: React.FC<{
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
  return (
    <TableFrame label="Booking results">
        <table className="ta-table ta-expandable-table ta-bookings-table" role="table">
          <colgroup>
            <col span={2} />
            <col span={3} className="ta-bookings-fixed-column" />
            <col span={5} />
          </colgroup>
          <thead role="rowgroup" className="bg-gray-50">
            <tr role="row">
              <SortHeader active={sort.key === 'company'} dir={sort.dir} onClick={() => onSort('company')}>Company Name</SortHeader>
              <SortHeader active={sort.key === 'meeting'} dir={sort.dir} onClick={() => onSort('meeting')}>Meeting Name</SortHeader>
              <SortHeader active={sort.key === 'status'} dir={sort.dir} onClick={() => onSort('status')}>Status</SortHeader>
              <SortHeader active={sort.key === 'start'} dir={sort.dir} onClick={() => onSort('start')}>Start</SortHeader>
              <SortHeader active={sort.key === 'end'} dir={sort.dir} onClick={() => onSort('end')}>End</SortHeader>
              <SortHeader active={sort.key === 'location'} dir={sort.dir} onClick={() => onSort('location')}>Location</SortHeader>
              <SortHeader active={sort.key === 'lineCount'} dir={sort.dir} onClick={() => onSort('lineCount')}>Lines</SortHeader>
              <SortHeader active={sort.key === 'payment'} dir={sort.dir} onClick={() => onSort('payment')}>Payment</SortHeader>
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
              const r = bookingTablePayment(ev, lines, todayStart);
              return (
                <React.Fragment key={ev.id}>
                  <tr role="row" className={canExpand ? 'ta-expandable-row' : undefined}
                    data-expanded={open ? 'true' : undefined} onClick={canExpand ? toggle : undefined}>
                    <td role="cell" data-label="Company Name" className="px-3 py-2 text-gray-700">{ev.client_company_name || '—'}</td>
                    <th scope="row" role="rowheader" data-label="Meeting Name">
                      <button type="button" onClick={event => { event.stopPropagation(); onNavigateEvent(ev.id); }}
                        className="text-left font-semibold text-brand-700 hover:underline">
                        {ev.meeting_name}
                      </button>
                    </th>
                    <td role="cell" data-label="Status" className="px-3 py-2">
                      <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium ${BOOKING_STATUS_BADGE[ev.booking_status]}`}>
                        {ev.booking_status.replace('_', ' ')}
                      </span>
                    </td>
                    <td role="cell" data-label="Start" className="px-3 py-2 text-gray-700">
                      <span className="whitespace-nowrap">{fmtDate(ev.arrival_date) || '—'}</span>
                    </td>
                    <td role="cell" data-label="End" className="px-3 py-2 text-gray-700">
                      <span className="whitespace-nowrap">{fmtDate(ev.depart_date) || '—'}</span>
                    </td>
                    <td role="cell" data-label="Location" className="px-3 py-2 text-gray-700">{bookingLocation(ev) || '—'}</td>
                    <td role="cell" data-label="Lines" className="px-3 py-2">
                      <div className="flex flex-col items-start gap-1">
                        {types.map((t) => (
                          <LineTypeBadge key={t} type={t} compact />
                        ))}
                      </div>
                    </td>
                    <td role="cell" data-label="Payment" className="px-3 py-2">
                      <PaymentRollupCell rollup={r} />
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
                      <td role="cell" colSpan={10}>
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
              <td role="cell" colSpan={8} className="px-3 py-2 text-right text-xs uppercase tracking-wider font-semibold text-gray-700">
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

// ---------- Lines view ----------

const LinesView: React.FC<{
  sortedLines: { event: CommissionEventWithLineItems; line: CommissionLineItem }[];
  sort: { key: LineSortKey; dir: SortDir };
  onSort: (k: LineSortKey) => void;
  onNavigateEvent: (id: string) => void;
}> = ({ sortedLines, sort, onSort, onNavigateEvent }) => {
  if (sortedLines.length === 0) {
    return <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">No line items match these filters.</div>;
  }
  return (
    <TableFrame label="Booking results" wide>
        <table className="ta-table" role="table">
          <thead role="rowgroup" className="bg-gray-50">
            <tr role="row">
              <SortHeader active={sort.key === 'meeting'} dir={sort.dir} onClick={() => onSort('meeting')}>Meeting</SortHeader>
              <SortHeader active={sort.key === 'type'} dir={sort.dir} onClick={() => onSort('type')}>Type</SortHeader>
              <SortHeader active={sort.key === 'vendor'} dir={sort.dir} onClick={() => onSort('vendor')}>Vendor</SortHeader>
              <SortHeader active={sort.key === 'arrival'} dir={sort.dir} onClick={() => onSort('arrival')}>Arrival</SortHeader>
              <SortHeader active={sort.key === 'depart'} dir={sort.dir} onClick={() => onSort('depart')}>Depart</SortHeader>
              <SortHeader active={sort.key === 'payment'} dir={sort.dir} onClick={() => onSort('payment')}>Payment</SortHeader>
              <SortHeader right active={sort.key === 'commission'} dir={sort.dir} onClick={() => onSort('commission')}>Commission</SortHeader>
            </tr>
          </thead>
          <tbody role="rowgroup" className="divide-y divide-gray-200">
            {sortedLines.map(({ event: ev, line: l }) => (
              <tr role="row" key={l.id} className="hover:bg-gray-50">
                <td role="cell" data-label="Meeting" className="px-3 py-2">
                  <button onClick={() => onNavigateEvent(ev.id)} className="text-blue-700 hover:underline font-medium text-left">
                    {ev.meeting_name}
                  </button>
                </td>
                <td role="cell" data-label="Type" className="px-3 py-2">
                  <LineTypeBadge type={l.line_type} />
                </td>
                <td role="cell" data-label="Vendor" className="px-3 py-2 text-gray-700">{l.company_name || <em className="text-gray-400">—</em>}</td>
                <td role="cell" data-label="Arrival" className="px-3 py-2 text-gray-700 whitespace-nowrap">{fmtDate(l.arrival_date) || '—'}</td>
                <td role="cell" data-label="Depart" className="px-3 py-2 text-gray-700 whitespace-nowrap">{fmtDate(l.depart_date) || '—'}</td>
                <td role="cell" data-label="Payment" className="px-3 py-2">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${PAYMENT_STATUS_BADGE[l.payment_status]}`}>
                    {PAYMENT_STATUS_LABEL[l.payment_status]}
                  </span>
                </td>
                <td role="cell" data-label="Commission" className="px-3 py-2 text-right font-medium tabular-nums">{fmtMoney(l.commission_amount) || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
    </TableFrame>
  );
};

// ---------- Expanded view ----------

const ExpandedView: React.FC<{
  sortedLines: { event: CommissionEventWithLineItems; line: CommissionLineItem }[];
  sort: { key: ExpandedSortKey; dir: SortDir };
  onSort: (k: ExpandedSortKey) => void;
  onNavigateEvent: (id: string) => void;
}> = ({ sortedLines, sort, onSort, onNavigateEvent }) => {
  if (sortedLines.length === 0) {
    return <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">No line items match these filters.</div>;
  }
  return (
    <TableFrame label="Booking results" wide>
        <table className="ta-table" role="table">
          <thead role="rowgroup" className="bg-gray-50">
            <tr role="row">
              <SortHeader active={sort.key === 'meeting'} dir={sort.dir} onClick={() => onSort('meeting')}>Meeting</SortHeader>
              <SortHeader active={sort.key === 'type'} dir={sort.dir} onClick={() => onSort('type')}>Type</SortHeader>
              <SortHeader active={sort.key === 'vendor'} dir={sort.dir} onClick={() => onSort('vendor')}>Vendor</SortHeader>
              <SortHeader active={sort.key === 'resort'} dir={sort.dir} onClick={() => onSort('resort')}>Resort/Hotel</SortHeader>
              <SortHeader active={sort.key === 'booking'} dir={sort.dir} onClick={() => onSort('booking')}>Booking</SortHeader>
              <SortHeader active={sort.key === 'arrival'} dir={sort.dir} onClick={() => onSort('arrival')}>Arrival</SortHeader>
              <SortHeader active={sort.key === 'depart'} dir={sort.dir} onClick={() => onSort('depart')}>Depart</SortHeader>
              <SortHeader right active={sort.key === 'revenue'} dir={sort.dir} onClick={() => onSort('revenue')}>Revenue</SortHeader>
              <SortHeader right active={sort.key === 'pct'} dir={sort.dir} onClick={() => onSort('pct')}>Comm %</SortHeader>
              <SortHeader right active={sort.key === 'commission'} dir={sort.dir} onClick={() => onSort('commission')}>Commission</SortHeader>
              <SortHeader active={sort.key === 'paymentStatus'} dir={sort.dir} onClick={() => onSort('paymentStatus')}>Payment</SortHeader>
              <SortHeader active={sort.key === 'invoiceSent'} dir={sort.dir} onClick={() => onSort('invoiceSent')}>Invoice Sent</SortHeader>
              <SortHeader active={sort.key === 'paidDate'} dir={sort.dir} onClick={() => onSort('paidDate')}>Paid Date</SortHeader>
            </tr>
          </thead>
          <tbody role="rowgroup" className="divide-y divide-gray-200">
            {sortedLines.map(({ event: ev, line: l }) => (
              <tr role="row" key={l.id} className="hover:bg-gray-50">
                <td role="cell" data-label="Meeting" className="px-2 py-1.5 whitespace-nowrap">
                  <button onClick={() => onNavigateEvent(ev.id)} className="text-blue-700 hover:underline font-medium text-left">
                    {ev.meeting_name}
                  </button>
                </td>
                <td role="cell" data-label="Type" className="px-2 py-1.5">
                  <LineTypeBadge type={l.line_type} />
                </td>
                <td role="cell" data-label="Vendor" className="px-2 py-1.5 text-gray-700">{l.company_name || '—'}</td>
                <td role="cell" data-label="Resort / Hotel" className="px-2 py-1.5 text-gray-700">{l.resort_hotel || '—'}</td>
                <td role="cell" data-label="Booking" className="px-2 py-1.5">
                  <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium ${BOOKING_STATUS_BADGE[ev.booking_status]}`}>
                    {ev.booking_status.replace('_', ' ')}
                  </span>
                </td>
                <td role="cell" data-label="Arrival" className="px-2 py-1.5 whitespace-nowrap">{fmtDate(l.arrival_date) || '—'}</td>
                <td role="cell" data-label="Depart" className="px-2 py-1.5 whitespace-nowrap">{fmtDate(l.depart_date) || '—'}</td>
                <td role="cell" data-label="Revenue" className="px-2 py-1.5 text-right tabular-nums">{fmtMoney(l.revenue) || '—'}</td>
                <td role="cell" data-label="Commission rate" className="px-2 py-1.5 text-right tabular-nums">{fmtPercent(l.commission_pct) || '—'}</td>
                <td role="cell" data-label="Commission" className="px-2 py-1.5 text-right tabular-nums font-medium">{fmtMoney(l.commission_amount) || '—'}</td>
                <td role="cell" data-label="Payment" className="px-2 py-1.5">
                  <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium ${PAYMENT_STATUS_BADGE[l.payment_status]}`}>
                    {PAYMENT_STATUS_LABEL[l.payment_status]}
                  </span>
                </td>
                <td role="cell" data-label="Invoice Sent" className="px-2 py-1.5 whitespace-nowrap">{fmtDate(l.invoice_sent_date) || '—'}</td>
                <td role="cell" data-label="Paid Date" className="px-2 py-1.5 whitespace-nowrap">{fmtDate(l.paid_date) || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
    </TableFrame>
  );
};

export default CommissionList;
