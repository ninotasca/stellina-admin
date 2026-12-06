import { getApiErrorMessage } from '../../platform/http/index';
import React, { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { commissionApi } from './api';
import { CollectionFilter, compareDates, SortHeader, TableFrame } from '../../platform/ui/TailAdmin';
import { QueueSearchFilterBar } from '../../platform/ui/QueueSearchFilterBar';
import { parseLocalDate } from '../../platform/ui/date';
import { POINT_TYPE_OPTIONS, pointTypeDraft, pointTypeValue, type PointTypeOption } from './point-types';
import { HOTEL_POINTS_STATUS_LABEL, pointsReceiptStatus } from './hotel-points';
import { LineNotes, useLineNotes } from './LineNotes';
import { NotesButton, NotesDialog } from './TrackerNotes';
import type { CommissionPointsRow } from './types';

type SortKey = 'meeting' | 'end' | 'type' | 'points' | 'status';
type SortDir = 'asc' | 'desc';
const statuses = {
  received: { label: 'Received', priority: 0, color: '#417455' },
  pending: { label: 'Pending', priority: 1, color: '#94712d' },
  outstanding: { label: 'Outstanding', priority: 2, color: '#a45950' },
} as const;
type PointsStatus = keyof typeof statuses;
const statusOrder: PointsStatus[] = ['received', 'pending', 'outstanding'];
const defaultStatuses: PointsStatus[] = ['outstanding', 'pending'];
const statusOptions = statusOrder.map(value => ({ value, ...statuses[value] }));
const statusShortcuts = ([...defaultStatuses, 'received'] as const).map(value => ({
  value, color: statuses[value].color, label: value === 'received' ? 'Completed' : statuses[value].label,
}));
const hotelFlagOptions = POINT_TYPE_OPTIONS.map(value => ({ value, label: value }));

const fmtDate = (v: string | null | undefined): string => {
  if (!v) return '—';
  return parseLocalDate(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
};

function pointsAmountLabel(row: CommissionPointsRow) {
  return row.points?.toLocaleString('en-US') ?? HOTEL_POINTS_STATUS_LABEL[row.hotel_points_status ?? 'undetermined'];
}

const PointsTracker: React.FC = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState<CommissionPointsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CommissionPointsRow | null>(null);

  const [typeFilter, setTypeFilter] = useState<Set<PointTypeOption> | null>(null);
  const [statusFilter, setStatusFilter] = useState(() => new Set(defaultStatuses));
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('end');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await commissionApi.listAllPoints();
        if (!cancelled) setRows(data.filter(row => row.hotel_points_status !== 'unavailable').map(row => ({
          ...row,
          hotel_flag: pointTypeValue(pointTypeDraft(row.hotel_flag || row.point_type)),
        })));
      } catch (err: any) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Failed to load points'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const todayStart = new Date().setHours(0, 0, 0, 0);
  const query = search.trim().toLowerCase();
  const candidates = useMemo(() => {
    const today = new Date(todayStart);
    return rows.map(row => ({ ...row, status: pointsReceiptStatus(row.received, row.event_depart_date, today) })).filter((r) => {
      const { selection } = pointTypeDraft(r.hotel_flag ?? '');
      return (typeFilter === null || (selection !== '' && typeFilter.has(selection))) &&
        (!query || [r.event_meeting_name, r.hotel_property, r.hotel_flag, r.point_type].filter(Boolean).join(' ').toLowerCase().includes(query));
    });
  }, [rows, typeFilter, query, todayStart]);
  const availableStatuses = useMemo(() => new Set(candidates.map(row => row.status)), [candidates]);

  const sorted = useMemo(() => {
    const out = candidates.filter(row => statusFilter.has(row.status));
    const dir = sortDir === 'asc' ? 1 : -1;
    out.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'meeting': cmp = a.event_meeting_name.localeCompare(b.event_meeting_name); break;
        case 'end':     return compareDates(a.event_depart_date, b.event_depart_date, sortDir);
        case 'type':    cmp = (a.hotel_flag || '').localeCompare(b.hotel_flag || ''); break;
        case 'points':  cmp = a.points == null && b.points == null
          ? pointsAmountLabel(a).localeCompare(pointsAmountLabel(b))
          : (a.points ?? -1) - (b.points ?? -1);
          break;
        case 'status':  cmp = statuses[a.status].priority - statuses[b.status].priority; break;
      }
      return cmp * dir;
    });
    return out;
  }, [candidates, statusFilter, sortKey, sortDir]);

  const onSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'points' || key === 'status' ? 'desc' : 'asc');
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <section className="ta-panel ta-flush-table !p-0" aria-labelledby="points-tracker-title">
        <header className="ta-card-header px-4 py-3 sm:px-5">
          <h1 id="points-tracker-title" className="text-2xl font-bold">Points Tracker</h1>
        </header>
        <QueueSearchFilterBar filterLabel="Points filters" searchLabel="Search points" search={search} onSearchChange={setSearch}
          label="Open Points" defaults={defaultStatuses} shortcuts={statusShortcuts}
          selected={statusFilter} onChange={setStatusFilter} available={availableStatuses} allValues={statusOrder}
          advancedActive={typeFilter !== null} resetAdditionalFilters={() => setTypeFilter(null)}
          advanced={<>
            <CollectionFilter label="Points Status" options={statusOptions} selected={statusFilter}
              onChange={selection => setStatusFilter(selection ?? new Set(statusOrder))} />
            <CollectionFilter label="Hotel Flag" options={hotelFlagOptions} selected={typeFilter} onChange={setTypeFilter} />
          </>} />

        {error && <div className="p-4 bg-red-100 text-red-700 rounded-md">{error}</div>}

        {loading ? (
          <div className="text-center py-12 text-gray-500">Loading…</div>
        ) : sorted.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            {rows.length === 0
              ? 'No points to track yet.'
              : 'No entries match these filters.'}
          </div>
        ) : (
          <TableFrame label="Points results">
              <table className="ta-table ta-points-table" role="table">
                <thead role="rowgroup" className="bg-gray-50">
                  <tr role="row">
                    <SortHeader columnLabel="Booking Name" active={sortKey === 'meeting'} dir={sortDir} onClick={() => onSort('meeting')}>Booking Name</SortHeader>
                    <SortHeader columnLabel="Status" active={sortKey === 'status'} dir={sortDir} onClick={() => onSort('status')}>Status</SortHeader>
                    <SortHeader columnLabel="Meeting End" active={sortKey === 'end'} dir={sortDir} onClick={() => onSort('end')}>Meeting End</SortHeader>
                    <SortHeader columnLabel="Hotel Flag" active={sortKey === 'type'} dir={sortDir} onClick={() => onSort('type')}>Hotel Flag</SortHeader>
                    <SortHeader columnLabel="Number of Points" right active={sortKey === 'points'} dir={sortDir} onClick={() => onSort('points')}>Number of Points</SortHeader>
                    <th scope="col" role="columnheader" data-label="Notes">Notes</th>
                  </tr>
                </thead>
                <tbody role="rowgroup" className="divide-y divide-gray-200">
                  {sorted.map((r) => (
                    <tr role="row" key={r.id} className="hover:bg-gray-50">
                      <th scope="row" role="rowheader" data-label="Booking Name">
                        <button
                          onClick={() => navigate(`/commissions/${r.event_id}`)}
                          className="text-[15px] font-semibold text-brand-700 hover:underline text-left"
                        >
                          {r.event_meeting_name}
                        </button>
                        {r.hotel_property && <div className="text-[13px] font-medium text-gray-500">{r.hotel_property}</div>}
                      </th>
                      <td role="cell" data-label="Status" className="px-3 py-2">
                        <span className="ta-lifecycle-label" data-pill
                          style={{ '--ta-exception': statuses[r.status].color } as CSSProperties}>
                          {statuses[r.status].label}
                        </span>
                      </td>
                      <td role="cell" data-label="Meeting End" className="px-3 py-2 text-gray-700 whitespace-nowrap">{fmtDate(r.event_depart_date)}</td>
                      <td role="cell" data-label="Hotel Flag" className="px-3 py-2 text-gray-700">{r.hotel_flag || <em className="text-gray-400">—</em>}</td>
                      <td role="cell" data-label="Number of Points" className="px-3 py-2 text-right tabular-nums">{pointsAmountLabel(r)}</td>
                      <td role="cell" data-label="Notes" className="px-3 py-2 text-gray-700">
                        {r.hotel_line_item_id ? (
                          <HotelPointsNotesCell row={r} lineId={r.hotel_line_item_id} />
                        ) : <NotesButton count={r.notes?.trim() ? 1 : 0} onOpen={() => setSelected(r)} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </TableFrame>
        )}
      </section>
      {selected && (
        <PointNotesDialog key={selected.id} row={selected} onClose={() => setSelected(null)}
          onSaved={notes => {
            setRows(previous => previous.map(row => row.id === selected.id ? { ...row, notes } : row));
            setSelected(null);
          }} />
      )}
    </div>
  );
};

function HotelPointsNotesCell({ row, lineId }: { row: CommissionPointsRow; lineId: string }) {
  const notes = useLineNotes(lineId, 'points');
  const [open, setOpen] = useState(false);
  const saved = row.notes?.trim() ? [row] : [];
  const count = (notes.data?.length ?? 0) + saved.length;
  const title = row.hotel_property || row.event_meeting_name;
  return <>
    <NotesButton count={count} label={`Points comments for ${title} (${count})`} onOpen={() => setOpen(true)} />
    {open && <NotesDialog label="Points comments" title={title} details={row.hotel_flag ?? undefined} onClose={() => setOpen(false)}>
      <LineNotes lineId={lineId} scope="points" notes={notes} savedPointNotes={saved} />
    </NotesDialog>}
  </>;
}

function PointNotesDialog({ row, onClose, onSaved }: {
  row: CommissionPointsRow;
  onClose: () => void;
  onSaved: (notes: string) => void;
}) {
  const [editing, setEditing] = useState(!row.notes?.trim());
  const [draft, setDraft] = useState(row.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = draft.trim() !== (row.notes ?? '').trim();

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await commissionApi.updatePoint(row.point_record_id ?? row.id, { notes: draft.trim() });
      onSaved(saved.notes);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the points note. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return <NotesDialog label="Points notes" title={row.event_meeting_name} details={row.hotel_flag ?? undefined}
    onClose={onClose} busy={saving}>
    {editing ? <form className="space-y-3" onSubmit={save}>
      <label className="ta-field">Point note
        <textarea className="ta-control w-full resize-y" rows={5} value={draft} disabled={saving}
          onChange={event => setDraft(event.target.value)} />
      </label>
      {error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
      <div className="flex justify-end">
        <button type="submit" className="ta-primary" disabled={!changed || saving}>{saving ? 'Saving…' : 'Save note'}</button>
      </div>
    </form> : <div className="space-y-3">
      <p className="whitespace-pre-wrap break-words rounded-lg border border-gray-200 bg-gray-50/60 p-4 text-sm leading-6 text-gray-800">
        {row.notes}
      </p>
      <div className="flex justify-end">
        <button type="button" className="ta-control" onClick={() => setEditing(true)}>Edit note</button>
      </div>
    </div>}
  </NotesDialog>;
}

export default PointsTracker;
