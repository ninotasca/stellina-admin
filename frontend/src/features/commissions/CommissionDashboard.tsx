import { getApiErrorMessage } from '../../platform/http/index';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { CollectionFilter, CollectionFilterBar, compareDates, queueViewFilters, RowDisclosureButton, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin';
import { commissionApi } from './api';
import { hasActualCommission, LINE_FINANCIAL_LABEL } from './commission-amounts';
import { GroupingFooter } from './GroupingControls';
import { LineTypeBadge } from './LineTypeBadge';
import { LINE_TYPE_OPTIONS, LINE_TYPE_ORDER } from './line-types';
import { STAGE_COLOR } from './status-colors';
import { DATE_BASIS_LABEL, defaultCommissionYears, periodKey, periodLabel, type DateBasis, type Grouping } from './grouping';
import { formatWholeDollars, formatWholeDollarsCompact } from '../../platform/ui/currency';
import type {
  CommissionEventWithLineItems,
  LineType,
  PaymentStatus,
} from './types';

// ---------- Lifecycle stages (combined booking + payment) ----------

type Stage = 'paid' | 'invoiced' | 'booked' | 'tentative' | 'prospect' | 'on_hold' | 'cancelled' | 'lost';

const TRACKED_STAGES = ['paid', 'invoiced', 'booked', 'tentative', 'prospect'] as const;
const STAGE_ORDER: Stage[] = [...TRACKED_STAGES, 'on_hold', 'cancelled', 'lost'];

const PIPELINE_STAGES: readonly Stage[] = ['tentative', 'prospect'];
const QUICK_STAGES = [
  { label: 'Paid', values: ['paid'] },
  { label: 'Invoiced', values: ['invoiced'] },
  { label: 'Booked', values: ['booked'] },
  { label: 'In Pipeline', values: PIPELINE_STAGES },
] satisfies { label: string; values: readonly Stage[] }[];

const STAGE_LABEL: Record<Stage, string> = {
  paid: 'Paid',
  invoiced: 'Invoiced',
  booked: 'Booked',
  tentative: 'Tentative',
  prospect: 'Prospect',
  on_hold: 'On Hold',
  cancelled: 'Cancelled',
  lost: 'Lost',
};

const amountColumns = [
  ...TRACKED_STAGES.map(key => ({ key, label: STAGE_LABEL[key], color: STAGE_COLOR[key] })),
  { key: 'other', label: 'Other', color: STAGE_COLOR.on_hold },
  { key: 'total', label: 'Total', color: null },
] as const;
type AmountKey = typeof amountColumns[number]['key'];
type PeriodSortKey = 'period' | AmountKey;
const zeroAmounts: Record<AmountKey, number> = {
  paid: 0, invoiced: 0, booked: 0, tentative: 0, prospect: 0, other: 0, total: 0,
};

function amountBucket(stage: Stage): Exclude<AmountKey, 'total'> {
  return TRACKED_STAGES.find(tracked => tracked === stage) ?? 'other';
}

const stageRank = (dataKey: unknown) => STAGE_ORDER.findIndex(stage => stage === dataKey);

const snapshotAmountRows = [
  { category: 'Definite', color: STAGE_COLOR.booked },
  { category: 'Pipeline', color: STAGE_COLOR.tentative },
  { category: 'Total', color: STAGE_COLOR.paid },
] as const;

function amountColor(color: string) {
  return `color-mix(in srgb, ${color} var(--ta-amount-strength, 58%), var(--ta-amount-ink, #111827))`;
}

function amountText(amount: number, color: string | null) {
  return amount === 0 ? <span className="text-gray-500">—</span>
    : <span className="font-semibold text-gray-900" style={color ? { color: amountColor(color) } : undefined}>{fmtMoney0(amount)}</span>;
}

function deriveStage(bookingStatus: string, paymentStatus: PaymentStatus): Stage {
  if (bookingStatus === 'lost') return 'lost';
  if (bookingStatus === 'cancelled' || paymentStatus === 'cancelled') return 'cancelled';
  if (bookingStatus === 'on_hold' || paymentStatus === 'on_hold') return 'on_hold';
  if (bookingStatus === 'prospect') return 'prospect';
  if (bookingStatus === 'tentative') return 'tentative';
  // definite
  if (paymentStatus === 'paid') return 'paid';
  if (paymentStatus === 'invoiced') return 'invoiced';
  return 'booked';
}

function buildPeriodAxis(years: number[], g: Grouping): string[] {
  const sorted = [...years].sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  if (g === 'year') return sorted.map(String);
  if (g === 'quarter') {
    const out: string[] = [];
    for (const y of sorted) for (let q = 1; q <= 4; q++) out.push(`${y}-Q${q}`);
    return out;
  }
  const out: string[] = [];
  for (const y of sorted) for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`);
  return out;
}

const fmtMoney0 = formatWholeDollars;
const fmtMoneyK = formatWholeDollarsCompact;

const measureLabels = {
  commission: 'Commission',
  contractValue: LINE_FINANCIAL_LABEL.total_contract_value,
  revenue: LINE_FINANCIAL_LABEL.revenue,
};
type Measure = keyof typeof measureLabels;

// ---------- Component ----------

interface CommissionRow {
  id: string;
  line_type: LineType | null;
  event: CommissionEventWithLineItems;
  stage: Stage;
  commission: number;
  contractValue: number | null;
  revenue: number | null;
  dates: Record<DateBasis, string | null>;
}

type FlatRow = CommissionRow & {
  basisDate: string | null;
  period: string;
};

type MeasuredRow = FlatRow & { amount: number };

function commissionYear(row: FlatRow): number | null {
  return row.basisDate && row.period !== 'Unscheduled' ? new Date(row.basisDate).getUTCFullYear() : null;
}

function commissionYears(rows: FlatRow[]): number[] {
  const years = new Set<number>();
  for (const row of rows) {
    const year = commissionYear(row);
    if (year !== null) years.add(year);
  }
  return [...years].sort((a, b) => a - b);
}

function annualSnapshots(rows: CommissionRow[], currentYear: number, measure: Measure) {
  return [currentYear, currentYear + 1, currentYear + 2].map(year => {
    const totals = { Definite: 0, Pipeline: 0 };
    for (const row of rows) {
      const amount = row[measure];
      if (amount === null || !Number.isFinite(amount) || amountBucket(row.stage) === 'other') continue;
      const isPipeline = PIPELINE_STAGES.includes(row.stage);
      if (periodKey(row.dates.end_date, 'year') !== String(year)) continue;
      totals[isPipeline ? 'Pipeline' : 'Definite'] += amount;
    }
    return { year, totals: { ...totals, Total: totals.Definite + totals.Pipeline } };
  });
}

const CommissionDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState<CommissionEventWithLineItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const currentYear = new Date().getFullYear();

  const [grouping, setGrouping] = useState<Grouping>('year');
  const [dateBasis, setDateBasis] = useState<DateBasis>('end_date');
  const [measure, setMeasure] = useState<Measure>('commission');
  const [stageFilter, setStageFilter] = useState<Set<Stage> | null>(() => new Set(TRACKED_STAGES));
  const [typeFilter, setTypeFilter] = useState<Set<LineType> | null>(null);
  const [yearFilter, setYearFilter] = useState<Set<string> | null>();
  const [sort, setSort] = useState<{ key: PeriodSortKey; dir: SortDirection }>({ key: 'period', dir: 'asc' });

  useEffect(() => { (async () => {
    try {
      setLoading(true);
      const data = await commissionApi.listEvents();
      setEvents(data);
    } catch (e: any) {
      setError(getApiErrorMessage(e, 'Failed to load'));
    } finally { setLoading(false); }
  })(); }, []);

  const commissionRows = useMemo(() => {
    const out: CommissionRow[] = [];
    for (const ev of events) {
      for (const li of ev.line_items) {
        const stage = deriveStage(ev.booking_status, li.payment_status);
        out.push({
          id: li.id,
          line_type: li.line_type,
          event: ev,
          stage,
          commission: Number(li.commission_amount || 0),
          contractValue: li.total_contract_value == null ? null : Number(li.total_contract_value),
          revenue: li.revenue == null ? null : Number(li.revenue),
          dates: {
            booked_at: ev.booked_at,
            paid_date: li.paid_date,
            end_date: li.depart_date ?? ev.depart_date,
            start_date: li.arrival_date,
          },
        });
      }
      if ((ev.booking_status === 'prospect' || ev.booking_status === 'tentative') &&
          !ev.line_items.some(hasActualCommission)) {
        const commission = Number(ev.estimated_commission);
        if (!Number.isFinite(commission) || commission <= 0) continue;

        out.push({
          id: `estimate-${ev.id}`,
          line_type: null,
          event: ev,
          stage: ev.booking_status,
          commission,
          contractValue: null,
          revenue: null,
          dates: { booked_at: ev.booked_at, paid_date: null, end_date: ev.depart_date, start_date: ev.arrival_date },
        });
      }
    }
    return out;
  }, [events]);

  const allRows = useMemo(() => commissionRows.map(row => {
    const basisDate = row.dates[dateBasis];
    return { ...row, basisDate, period: periodKey(basisDate, grouping) };
  }), [commissionRows, dateBasis, grouping]);

  const snapshots = useMemo(() => annualSnapshots(commissionRows, currentYear, measure), [commissionRows, currentYear, measure]);

  const availableYears = useMemo(() => [...new Set([currentYear, ...commissionYears(allRows)])]
    .sort((a, b) => a - b), [allRows, currentYear]);
  const yearOptions = [...new Set([...availableYears.map(String), ...(yearFilter ?? [])])]
    .sort().map(year => ({ value: year, label: year }));

  const candidates = useMemo(() => {
    return allRows.filter((r) => {
      if (dateBasis === 'booked_at' && r.event.booking_status !== 'definite') return false;
      if (dateBasis === 'paid_date' && r.stage !== 'paid') return false;
      if (typeFilter !== null && (r.line_type === null || !typeFilter.has(r.line_type))) return false;
      return true;
    });
  }, [allRows, dateBasis, typeFilter]);

  const activityYears = useMemo(() => commissionYears(candidates.filter(row => amountBucket(row.stage) !== 'other')), [candidates]);
  const defaultYears = useMemo(() => defaultCommissionYears(currentYear, activityYears), [currentYear, activityYears]);
  const selectedYears = yearFilter === undefined ? defaultYears : yearFilter;
  const yearSummary = selectedYears && selectedYears.size > 0 && selectedYears.size <= 4
    ? [...selectedYears].sort().join(', ') : undefined;
  const yearChanged = selectedYears?.size !== defaultYears.size || [...defaultYears].some(year => !selectedYears.has(year));

  const yearRows = useMemo(() => selectedYears === null ? candidates
    : candidates.filter(row => selectedYears.has(String(commissionYear(row)))), [candidates, selectedYears]);
  const visibleRows = useMemo(() => stageFilter === null ? yearRows
    : yearRows.filter(row => stageFilter.has(row.stage)), [yearRows, stageFilter]);
  const measuredRows = useMemo<MeasuredRow[]>(() => visibleRows.flatMap(row => {
    const amount = row[measure];
    return amount !== null && Number.isFinite(amount) ? [{ ...row, amount }] : [];
  }), [visibleRows, measure]);
  const axis = useMemo(() => buildPeriodAxis(selectedYears === null ? availableYears : [...selectedYears].map(Number), grouping),
    [availableYears, grouping, selectedYears]);

  // Bar chart data: one row per period (full axis, including empty periods)
  const chartData = useMemo(() => {
    const byPeriod = new Map<string, Record<string, number>>();
    for (const r of measuredRows) {
      if (r.period === 'Unscheduled') continue;
      const cur = byPeriod.get(r.period) || {};
      cur[r.stage] = (cur[r.stage] || 0) + r.amount;
      byPeriod.set(r.period, cur);
    }
    return axis.map(p => Object.assign(
      { period: p, label: periodLabel(p, grouping) },
      STAGE_ORDER.reduce<Record<string, number>>((acc, stage) => {
        acc[stage] = byPeriod.get(p)?.[stage] ?? 0;
        return acc;
      }, {}),
    ));
  }, [measuredRows, grouping, axis]);
  const plottedStages = STAGE_ORDER.filter(stage => chartData.some(row => Number.isFinite(row[stage]) && row[stage] !== 0));

  // Period rollup follows the chart's tracked-stage order.
  type PeriodRow = Record<AmountKey, number> & {
    period: string;
    label: string;
    lines: MeasuredRow[];
  };

  const periodRollup: PeriodRow[] = useMemo(() => {
    const byPeriod = new Map<string, MeasuredRow[]>();
    for (const r of measuredRows) {
      const arr = byPeriod.get(r.period) || [];
      arr.push(r);
      byPeriod.set(r.period, arr);
    }

    const buildRow = (period: string, lines: MeasuredRow[]): PeriodRow => {
      const amounts = { ...zeroAmounts };
      for (const r of lines) {
        amounts[amountBucket(r.stage)] += r.amount;
        amounts.total += r.amount;
      }
      return {
        period,
        label: periodLabel(period, grouping),
        ...amounts,
        lines,
      };
    };

    const rows: PeriodRow[] = axis.map((p) => buildRow(p, byPeriod.get(p) || []));
    const unscheduledLines = byPeriod.get('Unscheduled');
    if (unscheduledLines && unscheduledLines.length > 0) {
      rows.push(buildRow('Unscheduled', unscheduledLines));
    }
    return rows;
  }, [measuredRows, grouping, axis]);

  const grandTotals = useMemo(() => {
    return periodRollup.reduce((totals, period) => {
      for (const { key } of amountColumns) totals[key] += period[key];
      return totals;
    }, { ...zeroAmounts });
  }, [periodRollup]);

  // Which period row is expanded (only one at a time)
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);

  const { filters: stageViews, customSelection } = queueViewFilters({
    label: 'Tracked', defaults: TRACKED_STAGES, shortcuts: QUICK_STAGES,
    selected: stageFilter ?? new Set(STAGE_ORDER), onChange: setStageFilter,
    hasResults: stage => yearRows.some(row => row.stage === stage),
  });

  const orderedPeriods = [...periodRollup].sort((left, right) => {
    if (sort.key === 'period') {
      if (left.period === 'Unscheduled') return right.period === 'Unscheduled' ? 0 : 1;
      if (right.period === 'Unscheduled') return -1;
      // The axis is built from year/month/quarter boundaries, before labels are formatted.
      return (axis.indexOf(left.period) - axis.indexOf(right.period)) * (sort.dir === 'asc' ? 1 : -1);
    }
    return (left[sort.key] - right[sort.key]) * (sort.dir === 'asc' ? 1 : -1);
  });
  function sortPeriods(key: PeriodSortKey) {
    setSort(previous => ({ key, dir: previous.key === key && previous.dir === 'asc' ? 'desc' : 'asc' }));
  }
  const changeYears = (selection: Set<string> | null) => {
    if (selection?.size === 1 && (selectedYears?.size ?? yearOptions.length) !== 1) {
      setGrouping('quarter');
    }
    setYearFilter(selection);
  };
  const clearFilters = () => {
    setYearFilter(undefined);
    setStageFilter(new Set(TRACKED_STAGES));
    setTypeFilter(null);
  };

  return (
    <div>
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <h1 className="text-2xl font-bold text-gray-900">Commission Tracker</h1>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {error && <div className="p-4 bg-red-100 text-red-700 rounded-md">{error}</div>}
        {loading && <div className="text-center py-12 text-gray-500">Loading…</div>}

        {!loading && (
          <>
            <section className="grid gap-3 lg:grid-cols-3" aria-label={`${measureLabels[measure]} annual snapshot`}>
              {snapshots.map(({ year, totals }) => (
                <section key={year} aria-label={`${year} Commission`}
                  data-accent="green" className="ta-panel ta-card-accent grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                  <h2 className="whitespace-nowrap text-2xl font-bold leading-none tabular-nums text-gray-900"
                    title="By meeting end date">{year}</h2>
                  <dl className="min-w-0 space-y-1">
                    {snapshotAmountRows.map(({ category, color }) => (
                      <div key={category} className={`flex items-baseline justify-between gap-2 ${category === 'Total'
                        ? 'border-t border-gray-200 pt-1 text-sm font-semibold' : 'text-xs text-gray-600'}`}>
                        <dt>{category}</dt>
                        <dd className={`min-w-0 break-words text-right font-semibold tabular-nums ${category === 'Total' ? 'text-lg leading-tight' : ''}`}
                          style={{ color: amountColor(color) }}>{fmtMoney0(totals[category])}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </section>

            <section className="ta-panel !p-0" aria-labelledby="commission-chart-title">
              <header className="ta-card-header flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 sm:px-5">
                <h2 id="commission-chart-title" className="text-lg font-semibold">
                  {measureLabels[measure]} by {DATE_BASIS_LABEL[dateBasis]} / {grouping === 'month' ? 'Month' : grouping === 'quarter' ? 'Quarter' : 'Year'}
                </h2>
                <span className="text-xs text-white/90">stacked by lifecycle stage</span>
              </header>
              <div className="min-w-0 py-3">
                <section className="mx-3 mb-3 sm:mx-4" aria-label="Commission filters">
                  <CollectionFilterBar filters={stageViews} dividerAfter="Tracked" advancedActive={yearChanged || typeFilter !== null || customSelection}
                    trailingFilter={compact => (
                      <CollectionFilter label="Year" options={yearOptions} selected={selectedYears} onChange={changeYears}
                        selectionSummary={yearSummary} compact={compact} />
                    )}
                    advanced={<>
                      <CollectionFilter label="Deal Stage" options={STAGE_ORDER.map(value => ({ value, label: STAGE_LABEL[value] }))}
                        selected={stageFilter} onChange={setStageFilter} />
                      <CollectionFilter label="Line Type" options={LINE_TYPE_OPTIONS}
                        selected={typeFilter} onChange={setTypeFilter} />
                    </>} onClear={clearFilters} />
                </section>
                {plottedStages.length === 0 ? (
                  <p className="text-sm text-gray-500 py-12 text-center">No data — try widening filters.</p>
                ) : (
                  <div className="min-w-0 overflow-hidden">
                    <ResponsiveContainer width="100%" height={340}>
                      <BarChart data={chartData} reverseStackOrder={false} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--ta-chart-grid, #f1f5f9)" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis tickFormatter={fmtMoneyK} tick={{ fontSize: 12 }} width={60} />
                        <Tooltip
                          itemSorter={item => stageRank(item.dataKey)}
                          cursor={{ fill: 'var(--ta-chart-grid, #f8fafc)' }}
                          formatter={(v: any) => fmtMoney0(Number(v))}
                          contentStyle={{ borderRadius: 8, border: '1px solid var(--ta-chart-grid, #e5e7eb)', backgroundColor: 'var(--ta-chart-surface, white)', fontSize: 12 }}
                        />
                        <Legend itemSorter={item => stageRank(item.dataKey)} wrapperStyle={{ fontSize: 12 }} />
                        {plottedStages.map((s) => (
                          <Bar key={s} dataKey={s} stackId="a" name={STAGE_LABEL[s]} fill={STAGE_COLOR[s]}
                            stroke={s === 'paid' || s === 'lost' ? 'var(--ta-chart-stage-outline, transparent)' : undefined} />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <div className="px-3 sm:px-4">
                  <GroupingFooter dateChoices={{
                    label: 'Group Bookings By',
                    options: (Object.keys(DATE_BASIS_LABEL) as DateBasis[]).map(value => ({ value, label: DATE_BASIS_LABEL[value] })),
                    value: dateBasis, onChange: setDateBasis,
                  }} periodChoices={{
                    label: 'Period',
                    options: [{ value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'year', label: 'Year' }],
                    value: grouping, onChange: setGrouping,
                  }} measureChoices={{
                    label: 'Page measure',
                    options: (Object.keys(measureLabels) as Measure[]).map(value => ({ value, label: measureLabels[value] })),
                    value: measure, onChange: setMeasure,
                  }} />
                </div>
              </div>
            </section>

            <section aria-labelledby="commission-breakdown-title" className="ta-panel ta-flush-table !p-0">
              <header className="ta-card-header px-4 py-3 sm:px-5">
                <h2 id="commission-breakdown-title" className="text-lg font-semibold">
                  Period breakdown · {measureLabels[measure]}
                </h2>
              </header>
              <TableFrame label="Commission period breakdown">
                <table className="ta-table ta-expandable-table" role="table">
                  <thead role="rowgroup"><tr role="row">
                    <SortHeader active={sort.key === 'period'} dir={sort.dir} onClick={() => sortPeriods('period')}>Period</SortHeader>
                    {amountColumns.map(({ key, label }) => <SortHeader key={key} right active={sort.key === key}
                      dir={sort.dir} onClick={() => sortPeriods(key)}>{label}</SortHeader>)}
                    <th scope="col" role="columnheader" className="ta-row-toggle-cell"><span className="sr-only">Details</span></th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {measuredRows.length === 0 && <tr role="row"><td colSpan={amountColumns.length + 2} className="ta-empty">No data for this measure and these filters.</td></tr>}
                    {measuredRows.length > 0 && orderedPeriods.map(period => {
                      const expanded = expandedPeriod === period.period;
                      const hasLines = period.lines.length > 0;
                      const toggle = () => setExpandedPeriod(previous => previous === period.period ? null : period.period);
                      return <React.Fragment key={period.period}>
                        <tr role="row" className={hasLines ? 'ta-expandable-row' : undefined}
                          data-expanded={expanded && hasLines ? 'true' : undefined} onClick={hasLines ? toggle : undefined}>
                          <th scope="row" role="rowheader" data-label="Period">
                            {period.label}{hasLines && <span className="ml-2 text-xs font-normal text-gray-600">({period.lines.length})</span>}
                          </th>
                          {amountColumns.map(({ key, label, color }) => <td key={key} role="cell" data-label={label} className="text-right tabular-nums">
                            {amountText(period[key], color)}
                          </td>)}
                          <td role="cell" className="ta-row-toggle-cell">
                            {hasLines && <RowDisclosureButton label={period.label} expanded={expanded} onToggle={toggle} />}
                          </td>
                        </tr>
                        {expanded && expandLines(period.lines).map((line, index) => <tr key={line.id} role="row" className="ta-expanded-detail"
                          data-stripe={index % 2 === 0 ? 'a' : 'b'}>
                          <th scope="row" role="rowheader" data-label="Booking">
                            <div className="flex flex-wrap items-center gap-2 ps-5 sm:ps-8">
                              <button type="button" onClick={() => navigate(`/commissions/${line.event.id}`)}
                                className="text-left font-medium text-brand-700 hover:underline">{line.event.meeting_name}</button>
                              {line.line_type ? <LineTypeBadge type={line.line_type} /> :
                                <span className="px-2 py-0.5 text-xs font-medium text-gray-700">Estimate</span>}
                            </div>
                          </th>
                          {amountColumns.map(({ key, label }) => <td key={key} role="cell" data-label={label} className="text-right tabular-nums">
                            {amountText(key === 'total' || key === amountBucket(line.stage) ? line.amount : 0,
                              key === 'total' ? null : STAGE_COLOR[line.stage])}
                          </td>)}
                          <td role="cell" className="ta-row-toggle-cell" />
                        </tr>)}
                      </React.Fragment>;
                    })}
                  </tbody>
                  {measuredRows.length > 0 && <tfoot role="rowgroup"><tr role="row" className="bg-gray-50 font-semibold">
                    <td role="cell">Total</td>
                    {amountColumns.map(({ key, label, color }) => <td key={key} role="cell" data-label={label} className="text-right tabular-nums">{amountText(grandTotals[key], color)}</td>)}
                    <td role="cell" className="ta-row-toggle-cell" />
                  </tr></tfoot>}
                </table>
              </TableFrame>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

function expandLines(lines: MeasuredRow[]): MeasuredRow[] {
  const typeOrder = (type: LineType | null) => type ? LINE_TYPE_ORDER.indexOf(type) : LINE_TYPE_ORDER.length;
  return [...lines].sort((a, b) => compareDates(a.basisDate, b.basisDate, 'asc')
    || a.event.meeting_name.localeCompare(b.event.meeting_name)
    || typeOrder(a.line_type) - typeOrder(b.line_type));
}

export default CommissionDashboard;
