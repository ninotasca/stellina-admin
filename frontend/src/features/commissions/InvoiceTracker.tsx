import { STAGE_COLOR } from './status-colors';
import { BookingLifecycleDot } from './BookingLifecycleDot';
import { LineTypeBadge } from './LineTypeBadge';
import { NotesButton, NotesDialog } from './TrackerNotes';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { commissionApi } from './api';
import { invoiceParty } from './invoice-party';
import { getApiErrorMessage } from '../../platform/http/index';
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionNote } from './types';
import { formatWholeDollars } from '../../platform/ui/currency';
import { CollectionFilter, CollectionFilterBar, compareDates, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin';
import { parseLocalDate } from '../../platform/ui/date';
import {
  BOOKING_LIFECYCLE_STAGES, QUICK_BOOKING_LIFECYCLE_STAGES, initialLifecycleSelection, invoiceLifecycleStage, isAwaitingInvoicePayment, matchesInvoiceLifecycle,
  type BookingLifecycleStage,
} from './booking-lifecycle';

const invoiceColumns = [
  ['party', 'Who owes you'], ['type', 'Invoice type'], ['meeting', 'Meeting'], ['end', 'Meeting end date'],
  ['sent', 'Date invoiced'], ['age', 'Age'], ['amount', 'Amount'],
] as const;
type InvoiceSort = typeof invoiceColumns[number][0];
const lifecycleOptions = BOOKING_LIFECYCLE_STAGES.map(({ key, label, color }) => ({ value: key, label, color }));
const defaultLifecycleStages = ['awaiting_payment', 'needs_invoice'] as const;
const invoiceFilterDescriptions: Partial<Record<BookingLifecycleStage, string>> = {
  completed: 'Commission lines marked Paid.',
  awaiting_payment: 'Unpaid invoices with a recorded sent date, including those sent before the meeting ends.',
  needs_invoice: 'Unpaid commission lines with no recorded invoice sent date after a Definite meeting ends.',
};

interface InvoiceRow {
  event: CommissionEventWithLineItems;
  line: CommissionLineItem;
  age: number | null;
}

const fmtDate = (value: string | null, fallback = 'Not recorded'): string => {
  if (!value) return fallback;
  return parseLocalDate(value).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
};

const daysSince = (value: string | null, todayStart: number): number | null => {
  if (!value) return null;
  return Math.max(0, Math.round((todayStart - parseLocalDate(value).getTime()) / 86400000));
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
  const [lifecycle, setLifecycle] = useState(() => initialLifecycleSelection(searchParams.get('lifecycle'), defaultLifecycleStages));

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

  const todayStart = new Date().setHours(0, 0, 0, 0);
  const allRows = useMemo<InvoiceRow[]>(() => events.flatMap(event => event.line_items.map(line => ({
    event, line, age: isAwaitingInvoicePayment(line) ? daysSince(line.invoice_sent_date, todayStart) : null,
  }))), [events, todayStart]);
  const visibleRows = useMemo(() => {
    const today = new Date(todayStart);
    return allRows.filter(({ event, line }) => matchesInvoiceLifecycle(event, line, today, lifecycle));
  }, [allRows, lifecycle, todayStart]);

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
          case 'type': return a.line.line_type.localeCompare(b.line.line_type) * direction;
        }
      });
  }, [visibleRows, sort]);

  const today = new Date(todayStart);
  const meetingNotes = (event: CommissionEventWithLineItems) => notesByParent[`event:${event.id}`] ?? event.event_notes;
  const outstanding = allRows.filter(({ line }) => isAwaitingInvoicePayment(line));
  const totalOutstanding = outstanding.reduce((sum, { line }) => sum + Number(line.commission_amount || 0), 0);
  const overdueCount = outstanding.filter(({ age }) => age !== null && age >= 30).length;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Invoice Tracker</h1>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Outstanding invoice totals across all bookings">
        <SummaryCard label="Outstanding invoices" value={String(outstanding.length)} />
        <SummaryCard label="Outstanding amount" value={formatWholeDollars(totalOutstanding)} tone="blue" />
        <SummaryCard label="30+ days outstanding" value={String(overdueCount)} tone={overdueCount ? 'amber' : undefined} />
      </section>

      <section className="ta-panel" aria-label="Invoice filters">
        <CollectionFilterBar wrap filters={QUICK_BOOKING_LIFECYCLE_STAGES.map(({ key, label, color, rule }) => ({
          label,
          description: invoiceFilterDescriptions[key] ?? rule,
          colors: [color],
          active: lifecycle.has(key),
          onClick: () => setLifecycle(previous => {
            const next = new Set(previous);
            if (next.has(key)) next.delete(key); else next.add(key);
            return next;
          }),
        }))} advancedActive={lifecycle.size !== defaultLifecycleStages.length || defaultLifecycleStages.some(stage => !lifecycle.has(stage))}
          advanced={<CollectionFilter label="Booking Lifecycle" options={lifecycleOptions} selected={lifecycle}
            onChange={selection => setLifecycle(selection ?? new Set(lifecycleOptions.map(({ value }) => value)))} />}
          onClear={() => setLifecycle(new Set(defaultLifecycleStages))} />
      </section>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {noteError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{noteError}</div>}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">Loading invoice line items…</p>
        ) : rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-medium text-gray-900">No line items match these filters</p>
          </div>
        ) : (
          <TableFrame label="Invoice line items">
            <table className="ta-table" role="table">
              <thead role="rowgroup" className="bg-gray-50">
                <tr role="row">
                  {invoiceColumns.map(([key, label]) => <SortHeader key={key} right={key === 'amount'} active={sort.key === key} dir={sort.dir}
                    onClick={() => setSort(previous => ({ key, dir: previous.key === key && previous.dir === 'asc' ? 'desc' : 'asc' }))}>{label}</SortHeader>)}
                  <th scope="col" role="columnheader">Notes</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y divide-gray-100">
                {rows.map((row) => {
                  const party = invoiceParty(row.line);
                  const { age } = row;
                  const noteCount = (notesByParent[row.line.id]?.length ?? 0) + meetingNotes(row.event).length +
                    (row.event.notes?.trim() ? 1 : 0);
                  return (
                    <tr role="row" key={row.line.id} className="hover:bg-gray-50/80">
                      <td role="cell" data-label="Who owes you" className="px-4 py-3">
                        <span className="flex items-start gap-2">
                          <BookingLifecycleDot stage={invoiceLifecycleStage(row.event, row.line, today)} />
                          <span>
                            <span className="font-semibold text-gray-900">{party.name}</span>
                            {party.context && (
                              <> <span className="text-xs text-gray-600">({party.context})</span></>
                            )}
                          </span>
                        </span>
                      </td>
                      <td role="cell" data-label="Invoice type" className="px-4 py-3">
                        <LineTypeBadge type={row.line.line_type} />
                      </td>
                      <td role="cell" data-label="Meeting" className="px-4 py-3">
                        <Link to={`/commissions/${row.event.id}`} target="_blank" rel="noopener"
                          aria-label={`${row.event.meeting_name} (opens in a new tab)`} className="font-medium text-blue-700 hover:underline">
                          {row.event.meeting_name}
                        </Link>
                      </td>
                      <td role="cell" data-label="Meeting end date" className="px-4 py-3 whitespace-nowrap text-gray-700">{fmtDate(row.line.depart_date || row.event.depart_date)}</td>
                      <td role="cell" data-label="Date invoiced" className="px-4 py-3 whitespace-nowrap text-gray-700">{fmtDate(row.line.invoice_sent_date, '—')}</td>
                      <td role="cell" data-label="Age" className="px-4 py-3 whitespace-nowrap">
                        {row.line.payment_status === 'paid' ? (
                          <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: STAGE_COLOR.paid }}>Paid</span>
                        ) : age == null ? (
                          <span className="text-gray-400">—</span>
                        ) : (
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${age >= 30 ? 'bg-amber-100 text-amber-800' : 'bg-blue-50 text-blue-700'}`}>
                            {age} {age === 1 ? 'day' : 'days'}
                          </span>
                        )}
                      </td>
                      <td role="cell" data-label="Amount" className="px-4 py-3 text-right font-semibold tabular-nums text-gray-900">{formatWholeDollars(Number(row.line.commission_amount || 0))}</td>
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

const SummaryCard: React.FC<{ label: string; value: string; tone?: 'blue' | 'amber' }> = ({ label, value, tone }) => (
  <div className="rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</p>
    <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === 'blue' ? 'text-blue-700' : tone === 'amber' ? 'text-amber-700' : 'text-gray-900'}`}>{value}</p>
  </div>
);


const NotesOverlay: React.FC<{ row: InvoiceRow; lineNotes: CommissionNote[]; meetingNotes: CommissionNote[]; onClose: () => void }> =
({ row, lineNotes, meetingNotes, onClose }) => {
  const party = invoiceParty(row.line);
  const notes = [
    ...lineNotes.map((note) => ({ ...note, source: 'Invoice' })),
    ...meetingNotes.map((note) => ({ ...note, source: 'Meeting' })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <NotesDialog label="Invoice notes" title={party.name} onClose={onClose}
      details={`${row.event.meeting_name} · ${formatWholeDollars(Number(row.line.commission_amount || 0))}`}>
      <div className="space-y-3">
        {row.event.notes?.trim() && <article className="rounded-lg border border-gray-200 bg-gray-50/60 p-4">
          <p className="text-xs font-semibold text-gray-700">Saved booking note</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">{row.event.notes}</p>
        </article>}
        {notes.map((note) => (
          <article key={`${note.source}-${note.id}`} className="rounded-lg border border-gray-200 bg-gray-50/60 p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`rounded px-1.5 py-0.5 font-semibold ${note.source === 'Invoice' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>{note.source}</span>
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
