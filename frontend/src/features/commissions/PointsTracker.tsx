import { getApiErrorMessage } from '../../platform/http/index';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { commissionApi } from './api';
import { CollectionFilter, CollectionFilterBar, compareDates, SortHeader, TableFrame } from '../../platform/ui/TailAdmin';
import { parseLocalDate } from '../../platform/ui/date';
import { POINT_TYPE_OPTIONS, pointTypeDraft, pointTypeValue, type PointTypeOption } from './point-types';
import { HOTEL_POINTS_STATUS_LABEL, pointsReceiptStatus } from './hotel-points';
import { LineNotes, useLineNotes } from './LineNotes';
import { NotesButton, NotesDialog } from './TrackerNotes';
import { STAGE_COLOR } from './status-colors';
import type { CommissionPointsRow } from './types';

type SortKey = 'meeting' | 'end' | 'type' | 'points' | 'status';
type SortDir = 'asc' | 'desc';
const statuses = {
  received: { label: 'Received', color: STAGE_COLOR.paid, badge: 'text-white', priority: 0 },
  pending: { label: 'Pending', color: STAGE_COLOR.tentative, badge: 'bg-yellow-200 text-yellow-950', priority: 1 },
  outstanding: { label: 'Outstanding', color: STAGE_COLOR.cancelled, badge: 'bg-red-700 text-white', priority: 2 },
} as const;
type PointsStatus = keyof typeof statuses;
const statusOrder: PointsStatus[] = ['received', 'pending', 'outstanding'];
const defaultStatuses: PointsStatus[] = ['pending', 'outstanding'];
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
  const filtered = useMemo(() => {
    const today = new Date(todayStart);
    return rows.map(row => ({ ...row, status: pointsReceiptStatus(row.received, row.event_depart_date, today) })).filter((r) => {
      if (!statusFilter.has(r.status)) return false;
      const { selection } = pointTypeDraft(r.hotel_flag ?? '');
      return typeFilter === null || (selection !== '' && typeFilter.has(selection));
    });
  }, [rows, typeFilter, statusFilter, todayStart]);

  const sorted = useMemo(() => {
    const out = filtered.slice();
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
  }, [filtered, sortKey, sortDir]);

  const onSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'points' || key === 'status' ? 'desc' : 'asc');
    }
  };

  return (
    <div>
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <h1 className="text-2xl font-bold text-gray-900">Points Tracker</h1>
        <p className="text-sm text-gray-500 mt-1">Rewards and loyalty points earned across bookings.</p>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <section className="ta-panel space-y-3" aria-label="Points filters">
          <CollectionFilterBar filters={statusOrder.map(key => ({
            label: statuses[key].label, colors: [statuses[key].color],
            active: statusFilter.has(key), changed: statusFilter.has(key) !== defaultStatuses.includes(key),
            onClick: () => setStatusFilter(previous => {
              const next = new Set(previous);
              if (next.has(key)) next.delete(key); else next.add(key);
              return next;
            }),
          }))} advancedActive={typeFilter !== null}
            advanced={<CollectionFilter label="Hotel Flag" options={hotelFlagOptions} selected={typeFilter} onChange={setTypeFilter} />}
            onClear={() => { setTypeFilter(null); setStatusFilter(new Set(defaultStatuses)); }} />
        </section>

        {error && <div className="p-4 bg-red-100 text-red-700 rounded-md">{error}</div>}

        {loading ? (
          <div className="text-center py-12 text-gray-500">Loading…</div>
        ) : sorted.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
            {rows.length === 0
              ? 'No points to track yet.'
              : 'No entries match these filters.'}
          </div>
        ) : (
          <TableFrame label="Points results">
              <table className="ta-table" role="table">
                <thead role="rowgroup" className="bg-gray-50">
                  <tr role="row">
                    <SortHeader active={sortKey === 'meeting'}  dir={sortDir} onClick={() => onSort('meeting')}>Booking Name</SortHeader>
                    <SortHeader active={sortKey === 'end'}      dir={sortDir} onClick={() => onSort('end')}>Meeting End</SortHeader>
                    <SortHeader active={sortKey === 'type'}     dir={sortDir} onClick={() => onSort('type')}>Hotel Flag</SortHeader>
                    <SortHeader right active={sortKey === 'points'}   dir={sortDir} onClick={() => onSort('points')}>Number of Points</SortHeader>
                    <SortHeader active={sortKey === 'status'} dir={sortDir} onClick={() => onSort('status')}>Status</SortHeader>
                    <th scope="col" role="columnheader">Notes</th>
                  </tr>
                </thead>
                <tbody role="rowgroup" className="divide-y divide-gray-200">
                  {sorted.map((r) => (
                    <tr role="row" key={r.id} className="hover:bg-gray-50">
                      <td role="cell" data-label="Booking Name" className="px-3 py-2">
                        <button
                          onClick={() => navigate(`/commissions/${r.event_id}`)}
                          className="text-blue-700 hover:underline font-medium text-left"
                        >
                          {r.event_meeting_name}
                        </button>
                        {r.hotel_property && <div className="text-xs text-gray-600">{r.hotel_property}</div>}
                      </td>
                      <td role="cell" data-label="Meeting End" className="px-3 py-2 text-gray-700 whitespace-nowrap">{fmtDate(r.event_depart_date)}</td>
                      <td role="cell" data-label="Hotel Flag" className="px-3 py-2 text-gray-700">{r.hotel_flag || <em className="text-gray-400">—</em>}</td>
                      <td role="cell" data-label="Number of Points" className="px-3 py-2 text-right tabular-nums">{pointsAmountLabel(r)}</td>
                      <td role="cell" data-label="Status" className="px-3 py-2">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${statuses[r.status].badge}`}
                          style={r.status === 'received' ? { backgroundColor: STAGE_COLOR.paid } : undefined}>
                          {statuses[r.status].label}
                        </span>
                      </td>
                      <td role="cell" data-label="Notes" className="px-3 py-2 text-gray-700">
                        {r.hotel_line_item_id ? (
                          <button type="button" aria-haspopup="dialog"
                            aria-label={`Points comments for ${r.hotel_property || r.event_meeting_name}`}
                            className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700"
                            onClick={() => setSelected(r)}>Comments</button>
                        ) : r.notes?.trim() ? <NotesButton count={1} onOpen={() => setSelected(r)} /> : (
                          <button type="button" aria-haspopup="dialog" aria-label={`Add points note for ${r.event_meeting_name}`}
                            title="Add points note" className="min-h-8 min-w-8 rounded text-gray-500 hover:bg-gray-50 hover:text-brand-700"
                            onClick={() => setSelected(r)}>—</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </TableFrame>
        )}
      </div>
      {selected?.hotel_line_item_id ? (
        <HotelPointsComments key={selected.id} row={selected} lineId={selected.hotel_line_item_id} onClose={() => setSelected(null)} />
      ) : selected && (
        <PointNotesDialog key={selected.id} row={selected} onClose={() => setSelected(null)}
          onSaved={notes => {
            setRows(previous => previous.map(row => row.id === selected.id ? { ...row, notes } : row));
            setSelected(null);
          }} />
      )}
    </div>
  );
};

function HotelPointsComments({ row, lineId, onClose }: { row: CommissionPointsRow; lineId: string; onClose: () => void }) {
  const notes = useLineNotes(lineId, 'points');
  return <NotesDialog label="Points comments" title={row.hotel_property || row.event_meeting_name}
    details={row.hotel_flag ?? undefined} onClose={onClose}>
    <LineNotes lineId={lineId} scope="points" notes={notes} savedPointNotes={row.notes?.trim() ? [row] : []} />
  </NotesDialog>;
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
