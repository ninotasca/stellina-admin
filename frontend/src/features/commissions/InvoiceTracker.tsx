import { useBookingBusinessDay } from './useBookingBusinessDay';
import { BookingLifecycleLabel } from './BookingLifecycleLabel';
import { NotesButton, NotesDialog } from './TrackerNotes';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { commissionApi } from './api';
import { invoiceParty } from './invoice-party';
import { getApiErrorMessage } from '../../platform/http/index';
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionNote } from './types';
import { formatWholeDollars } from '../../platform/ui/currency';
import { CollectionFilter, compareDates, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin';
import { QueueSearchFilterBar } from '../../platform/ui/QueueSearchFilterBar';
import { bookingSearchText, matchesBookingLineSearch } from './booking-search';
import { parseLocalDate } from '../../platform/ui/date';
import { BOOKING_LIFECYCLE_STAGES, calendarDaysSince } from './booking-lifecycle';
import { assessBooking, INVOICE_STATUS, isUpcomingInvoice, type InvoiceStatus } from './booking-workflow';

const invoiceColumns = [
  ['party', 'Who owes you'], ['meeting', 'Meeting'], ['status', 'Invoice Status'], ['end', 'Meeting end date'],
  ['sent', 'Date invoiced'], ['age', 'Age'], ['amount', 'Amount'],
] as const;
type InvoiceSort = typeof invoiceColumns[number][0];
type InvoiceView = InvoiceStatus | 'upcoming';
const lifecycleOptions = Object.entries(INVOICE_STATUS).map(([value, label]) => ({ value: value as InvoiceStatus, label }));
const invoiceViews = [...lifecycleOptions, { value: 'upcoming', label: 'Upcoming Invoices' }] satisfies { value: InvoiceView; label: string }[];
const allInvoiceViews = invoiceViews.map(({ value }) => value);
const defaultLifecycleStages = ['needs_invoice', 'awaiting_payment'] as const;
const shortcutLifecycleOptions = [
  ...([...defaultLifecycleStages, 'completed'] as const).map(value => {
    const { label, color } = BOOKING_LIFECYCLE_STAGES.find(stage => stage.key === value)!;
    return { value, label: value === 'completed' ? 'Paid Invoices' : label, color };
  }),
  { value: 'upcoming', label: 'Upcoming Invoices' },
] as const;

interface InvoiceRow {
  event: CommissionEventWithLineItems;
  line: CommissionLineItem;
  age: number | null;
  stage: InvoiceStatus;
  upcoming: boolean;
}

const fmtDate = (value: string | null, fallback = 'Not recorded'): string => {
  if (!value) return fallback;
  return parseLocalDate(value).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
};

const InvoiceTracker: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState<CommissionEventWithLineItems[]>([]);
  const [notesByParent, setNotesByParent] = useState<Record<string, CommissionNote[]>>({});
  const noteRequests = useRef(new Map<string, Promise<CommissionNote[]>>());
  const [noteError, setNoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: InvoiceSort; dir: SortDirection }>({ key: 'sent', dir: 'asc' });
  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  const [lifecycle, setLifecycle] = useState(() => (() => {
    const previous = searchParams.get('lifecycle');
    const status = previous === 'lost' ? 'cancelled' : previous === 'booked' || previous === 'coming_soon' || previous === 'in_pipeline' || previous === 'operating' ? 'not_due' : previous;
    const view = invoiceViews.find(option => option.value === status)?.value;
    return new Set<InvoiceView>(view ? [view] : defaultLifecycleStages);
  })());
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await commissionApi.listEvents();
        if (!cancelled) setEvents(data);
      } catch (err: unknown) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Failed to load invoice line items'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const todayStart = useBookingBusinessDay();
  const allRows = useMemo<InvoiceRow[]>(() => events.flatMap(event => {
    const today = new Date(todayStart);
    const workflow = assessBooking(event, today);
    return event.line_items.map(line => {
      const stage = workflow.invoices.get(line.id)!.status;
      return { event, line, stage, upcoming: isUpcomingInvoice(event, line, workflow),
        age: stage === 'awaiting_payment' ? calendarDaysSince(line.invoice_sent_date, today) : null };
    });
  }), [events, todayStart]);
  const query = search.trim().toLowerCase();
  const candidates = useMemo(() => query ? allRows.filter(({ event, line }) =>
    matchesBookingLineSearch(query, bookingSearchText(event), line) ||
    (line.resort_hotel ?? '').toLowerCase().includes(query)) : allRows, [allRows, query]);
  const availableStages = useMemo(() => {
    const available = new Set<InvoiceView>(candidates.map(({ stage }) => stage));
    if (candidates.some(({ upcoming }) => upcoming)) available.add('upcoming');
    return available;
  }, [candidates]);
  const visibleRows = useMemo(() => candidates.filter(({ stage, upcoming }) =>
    lifecycle.has(stage) || (upcoming && lifecycle.has('upcoming'))), [candidates, lifecycle]);

  useEffect(() => {
    let cancelled = false;
    const requests = noteRequests.current;
    const loadNotes = (key: string, load: () => Promise<CommissionNote[]>) => {
      const request = requests.get(key) ?? load().catch((err: unknown) => {
        requests.delete(key);
        throw err;
      });
      requests.set(key, request);
      return request.then(notes => [key, notes] as const);
    };
    const eventIds = new Set(visibleRows.map(({ event }) => event.id));
    const pending = [
      ...visibleRows.map(({ line }) => loadNotes(line.id, () => commissionApi.listLineItemNotes(line.id))),
      ...[...eventIds].map(id => loadNotes(`event:${id}`, () => commissionApi.listEventNotes(id))),
    ];
    void Promise.allSettled(pending).then(results => {
      if (cancelled) return;
      const notes = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      setNotesByParent(previous => ({ ...previous, ...Object.fromEntries(notes) }));
      const failure = results.find(result => result.status === 'rejected');
      setNoteError(failure ? getApiErrorMessage(failure.reason, 'Some invoice notes could not be loaded') : null);
    });
    return () => { cancelled = true; };
  }, [visibleRows]);

  const rows = useMemo(() => {
    return [...visibleRows]
      .sort((a, b) => {
        const direction = sort.dir === 'asc' ? 1 : -1;
        switch (sort.key) {
          case 'sent': return compareDates(a.line.invoice_sent_date, b.line.invoice_sent_date, sort.dir);
          case 'end': return compareDates(a.line.depart_date || a.event.depart_date, b.line.depart_date || b.event.depart_date, sort.dir);
          case 'age': {
            if (a.age === null) return b.age === null ? 0 : 1;
            if (b.age === null) return -1;
            return (a.age - b.age) * direction;
          }
          case 'amount': return (Number(a.line.commission_amount || 0) - Number(b.line.commission_amount || 0)) * direction;
          case 'meeting': return a.event.meeting_name.localeCompare(b.event.meeting_name) * direction;
          case 'party': return invoiceParty(a.line).name.localeCompare(invoiceParty(b.line).name) * direction;
          case 'status': return (lifecycleOptions.findIndex(option => option.value === a.stage) -
            lifecycleOptions.findIndex(option => option.value === b.stage)) * direction;
        }
      });
  }, [visibleRows, sort]);

  const meetingNotes = (event: CommissionEventWithLineItems) => notesByParent[`event:${event.id}`] ?? event.event_notes;
  const outstanding = allRows.filter(({ stage }) => stage === 'awaiting_payment');
  const totalOutstanding = outstanding.reduce((sum, { line }) => sum + Number(line.commission_amount || 0), 0);
  const overdueCount = outstanding.filter(({ age }) => age !== null && age >= 30).length;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Outstanding invoice totals across all bookings">
        <SummaryCard label="Outstanding invoices" value={String(outstanding.length)} />
        <SummaryCard label="Verified outstanding amount" value={formatWholeDollars(totalOutstanding)} />
        <SummaryCard label="30+ days outstanding" value={String(overdueCount)} />
      </section>

      <section className="ta-panel ta-flush-table !p-0" aria-labelledby="invoice-tracker-title">
        <header className="ta-card-header px-4 py-3 sm:px-5">
          <h1 id="invoice-tracker-title" className="text-2xl font-bold">Invoice Tracker</h1>
        </header>
        <QueueSearchFilterBar filterLabel="Invoice filters" searchLabel="Search invoices" search={search} onSearchChange={setSearch}
          label="Priority Invoices" defaults={defaultLifecycleStages} shortcuts={shortcutLifecycleOptions}
          selected={lifecycle} onChange={setLifecycle} available={availableStages} allValues={allInvoiceViews}
          advanced={<CollectionFilter label="Invoice Status" options={invoiceViews} selected={lifecycle}
            onChange={selection => setLifecycle(selection ?? new Set(allInvoiceViews))} />} />

        {error && <div className="border-y border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {noteError && <div className="border-y border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{noteError}</div>}
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">Loading invoice line items…</p>
        ) : rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-medium text-gray-900">No line items match these filters</p>
          </div>
        ) : (
          <TableFrame label="Invoice line items">
            <table className="ta-table ta-invoices-table" role="table">
              <thead role="rowgroup" className="bg-gray-50">
                <tr role="row">
                  {invoiceColumns.map(([key, label]) => <SortHeader key={key} columnLabel={label} right={key === 'amount'} active={sort.key === key} dir={sort.dir}
                    onClick={() => setSort(previous => ({ key, dir: previous.key === key && previous.dir === 'asc' ? 'desc' : 'asc' }))}>{label}</SortHeader>)}
                  <th scope="col" role="columnheader" data-label="Notes">Notes</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y divide-gray-100">
                {rows.map((row) => {
                  const party = invoiceParty(row.line);
                  const bookingPath = `/commissions/${row.event.id}`;
                  const { age } = row;
                  const noteCount = (notesByParent[row.line.id]?.length ?? 0) + meetingNotes(row.event).length +
                    (row.event.notes?.trim() ? 1 : 0);
                  return (
                    <tr role="row" key={row.line.id} className="hover:bg-gray-50/80">
                      <th scope="row" role="rowheader" data-label="Who owes you">
                        <Link to={bookingPath} target="_blank" rel="noopener"
                          aria-label={`${party.name}: open ${row.event.meeting_name} booking in a new tab`}
                          className="block text-[15px] font-semibold text-brand-700 hover:underline">{party.name}</Link>
                        {party.context && <span className="block text-[13px] font-medium text-gray-500">{party.context}</span>}
                      </th>
                      <td role="cell" data-label="Meeting" className="px-4 py-3">
                        <Link to={bookingPath} target="_blank" rel="noopener"
                          aria-label={`${row.event.meeting_name} (opens in a new tab)`} className="font-medium text-brand-700 hover:underline">
                          {row.event.meeting_name}
                        </Link>
                      </td>
                      <td role="cell" data-label="Invoice Status" className="ta-prominent-actions">
                        {row.stage === 'not_due' || row.stage === 'no_commission' || row.stage === 'cancelled'
                          ? <span className="text-sm text-gray-600 dark:text-gray-300">{INVOICE_STATUS[row.stage]}</span>
                          : <BookingLifecycleLabel stage={row.stage} label={INVOICE_STATUS[row.stage]} pill />}
                      </td>
                      <td role="cell" data-label="Meeting end date" className="px-4 py-3 whitespace-nowrap text-gray-700">{fmtDate(row.line.depart_date || row.event.depart_date)}</td>
                      <td role="cell" data-label="Date invoiced" className="px-4 py-3 whitespace-nowrap text-gray-700">{fmtDate(row.line.invoice_sent_date, '—')}</td>
                      <td role="cell" data-label="Age" className="px-4 py-3 whitespace-nowrap">
                        {age == null ? (
                          <span className="text-gray-400">—</span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 text-xs font-semibold text-gray-700">
                            {age} {age === 1 ? 'day' : 'days'}
                          </span>
                        )}
                      </td>
                      <td role="cell" data-label="Amount" className="px-4 py-3 text-right font-semibold tabular-nums text-gray-900">{row.line.commission_amount == null ? 'Amount unknown' : formatWholeDollars(Number(row.line.commission_amount))}</td>
                      <td role="cell" data-label="Notes" className="px-4 py-3">
                        <NotesButton count={noteCount} onOpen={() => setSelected(row)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableFrame>
        )}
      </section>

      {selected && <NotesOverlay row={selected} lineNotes={notesByParent[selected.line.id] ?? []}
        meetingNotes={meetingNotes(selected.event)} onClose={() => setSelected(null)} />}
    </div>
  );
};

const SummaryCard: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div data-work-action="awaiting_payment" className="ta-card-accent rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900">{value}</p>
  </div>
);


const NotesOverlay: React.FC<{ row: InvoiceRow; lineNotes: CommissionNote[]; meetingNotes: CommissionNote[]; onClose: () => void }> =
({ row, lineNotes, meetingNotes, onClose }) => {
  const party = invoiceParty(row.line);
  const notes = [
    ...lineNotes.map((note) => ({ ...note, source: 'Line item' })),
    ...meetingNotes.map((note) => ({ ...note, source: 'Meeting' })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <NotesDialog label="Line-item and booking notes" title={party.name} onClose={onClose}
      details={`${row.event.meeting_name} · ${row.line.commission_amount == null ? 'Amount unknown' : formatWholeDollars(Number(row.line.commission_amount))}`}>
      <div className="space-y-3">
        {row.event.notes?.trim() && <article className="rounded-lg border border-gray-200 bg-gray-50/60 p-4">
          <p className="text-xs font-semibold text-gray-700">Saved booking note</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">{row.event.notes}</p>
        </article>}
        {notes.map((note) => (
          <article key={`${note.source}-${note.id}`} className="rounded-lg border border-gray-200 bg-gray-50/60 p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-1.5 py-0.5 font-semibold text-gray-700">{note.source}</span>
              <span className="font-medium text-gray-700">{note.author_name || 'Stellina team'}</span>
              <span className="text-gray-400">{new Date(note.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">{note.body}</p>
          </article>
        ))}
      </div>
    </NotesDialog>
  );
};

export default InvoiceTracker;
