import { LineTypeBadge } from './LineTypeBadge';
import { NotesButton, NotesDialog } from './TrackerNotes';
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { commissionApi } from './api';
import { getApiErrorMessage } from '../../platform/http/index';
import type { CommissionEventWithLineItems, CommissionLineItem, CommissionNote } from './types';
import { formatWholeDollars } from '../../platform/ui/currency';
import { compareDates, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin';
import { parseLocalDate } from '../../platform/ui/date';

const invoiceColumns = [
  ['party', 'Who owes you'], ['type', 'Invoice type'], ['meeting', 'Meeting'], ['end', 'Meeting end date'],
  ['sent', 'Date invoiced'], ['age', 'Age'], ['amount', 'Amount'],
] as const;
type InvoiceSort = typeof invoiceColumns[number][0];

interface InvoiceRow {
  event: CommissionEventWithLineItems;
  line: CommissionLineItem;
  lineNotes: CommissionNote[];
}

const fmtDate = (value: string | null): string => {
  if (!value) return 'Not recorded';
  return parseLocalDate(value).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
};

const daysSince = (value: string | null): number | null => {
  if (!value) return null;
  const start = parseLocalDate(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today.getTime() - start.getTime()) / 86400000));
};

const responsibleParty = (line: CommissionLineItem): { name: string; context: string | null } => {
  if (line.line_type === 'hotel') {
    const name = line.resort_hotel || line.company_name || 'Unnamed hotel';
    const context = line.company_name && line.company_name !== name ? line.company_name : null;
    return { name, context };
  }
  const name = line.company_name || line.resort_hotel || `Unnamed ${line.line_type.toUpperCase()}`;
  const property = line.resort_hotel?.trim();
  const context = property && property.toLowerCase() !== name.trim().toLowerCase() ? property : null;
  return { name, context };
};

const InvoiceTracker: React.FC = () => {
  const [events, setEvents] = useState<CommissionEventWithLineItems[]>([]);
  const [notesByLine, setNotesByLine] = useState<Record<string, CommissionNote[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: InvoiceSort; dir: SortDirection }>({ key: 'sent', dir: 'asc' });
  const [selected, setSelected] = useState<InvoiceRow | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await commissionApi.listEvents();
        const outstanding = data.flatMap((event) =>
          event.line_items.filter((line) => line.payment_status === 'invoiced'),
        );
        const noteEntries = await Promise.all(
          outstanding.map(async (line) => [line.id, await commissionApi.listLineItemNotes(line.id)] as const),
        );
        if (!cancelled) {
          setEvents(data);
          setNotesByLine(Object.fromEntries(noteEntries));
        }
      } catch (err: unknown) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Failed to load outstanding invoices'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const rows = useMemo<InvoiceRow[]>(() => {
    const query = search.trim().toLowerCase();
    return events
      .flatMap((event) => event.line_items
        .filter((line) => line.payment_status === 'invoiced')
        .map((line) => ({ event, line, lineNotes: notesByLine[line.id] || [] })))
      .filter(({ event, line }) => {
        if (!query) return true;
        const party = responsibleParty(line);
        return [party.name, party.context, event.meeting_name, event.client_company_name, line.line_type]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));
      })
      .sort((a, b) => {
        const direction = sort.dir === 'asc' ? 1 : -1;
        switch (sort.key) {
          case 'sent': return compareDates(a.line.invoice_sent_date, b.line.invoice_sent_date, sort.dir);
          case 'end': return compareDates(a.line.depart_date || a.event.depart_date, b.line.depart_date || b.event.depart_date, sort.dir);
          case 'age': return compareDates(a.line.invoice_sent_date, b.line.invoice_sent_date, sort.dir === 'asc' ? 'desc' : 'asc');
          case 'amount': return (Number(a.line.commission_amount || 0) - Number(b.line.commission_amount || 0)) * direction;
          case 'meeting': return a.event.meeting_name.localeCompare(b.event.meeting_name) * direction;
          case 'party': return responsibleParty(a.line).name.localeCompare(responsibleParty(b.line).name) * direction;
          case 'type': return a.line.line_type.localeCompare(b.line.line_type) * direction;
        }
      });
  }, [events, notesByLine, search, sort]);

  const totalOutstanding = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.line.commission_amount || 0), 0),
    [rows],
  );
  const overdueCount = useMemo(
    () => rows.filter((row) => (daysSince(row.line.invoice_sent_date) || 0) >= 30).length,
    [rows],
  );

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Invoice Tracker</h1>
          <p className="mt-1 text-sm text-gray-600">Outstanding commissions that have been invoiced and are awaiting payment.</p>
        </div>
        <label className="block w-full sm:w-80">
          <span className="sr-only">Search invoices</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search hotel, DMC, or meeting…"
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard label="Outstanding invoices" value={String(rows.length)} />
        <SummaryCard label="Outstanding amount" value={formatWholeDollars(totalOutstanding)} tone="blue" />
        <SummaryCard label="30+ days outstanding" value={String(overdueCount)} tone={overdueCount ? 'amber' : undefined} />
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">Loading outstanding invoices…</p>
        ) : rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-medium text-gray-900">No outstanding invoices</p>
            <p className="mt-1 text-sm text-gray-500">{search ? 'No invoices match this search.' : 'Everything invoiced has been paid.'}</p>
          </div>
        ) : (
          <TableFrame label="Outstanding invoices">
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
                  const party = responsibleParty(row.line);
                  const age = daysSince(row.line.invoice_sent_date);
                  const noteCount = row.lineNotes.length + row.event.event_notes.length;
                  return (
                    <tr role="row" key={row.line.id} className="hover:bg-gray-50/80">
                      <td role="cell" data-label="Who owes you" className="px-4 py-3">
                        <span className="font-semibold text-gray-900">{party.name}</span>
                        {row.line.line_type !== 'hotel' && party.context && (
                          <> <span className="text-xs text-gray-600">({party.context})</span></>
                        )}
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
                      <td role="cell" data-label="Date invoiced" className="px-4 py-3 whitespace-nowrap text-gray-700">{fmtDate(row.line.invoice_sent_date)}</td>
                      <td role="cell" data-label="Age" className="px-4 py-3 whitespace-nowrap">
                        {age == null ? (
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

      {selected && <NotesOverlay row={selected} onClose={() => setSelected(null)} />}
    </div>
  );
};

const SummaryCard: React.FC<{ label: string; value: string; tone?: 'blue' | 'amber' }> = ({ label, value, tone }) => (
  <div className="rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</p>
    <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === 'blue' ? 'text-blue-700' : tone === 'amber' ? 'text-amber-700' : 'text-gray-900'}`}>{value}</p>
  </div>
);


const NotesOverlay: React.FC<{ row: InvoiceRow; onClose: () => void }> = ({ row, onClose }) => {
  const party = responsibleParty(row.line);
  const notes = [
    ...row.lineNotes.map((note) => ({ ...note, source: 'Invoice' })),
    ...row.event.event_notes.map((note) => ({ ...note, source: 'Meeting' })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <NotesDialog label="Invoice notes" title={party.name} onClose={onClose}
      details={`${row.event.meeting_name} · ${formatWholeDollars(Number(row.line.commission_amount || 0))}`}>
      <div className="space-y-3">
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
