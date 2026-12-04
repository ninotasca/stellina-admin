import { getApiErrorMessage } from '../../platform/http/index';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { CollectionFilter, CollectionFilterBar, compareDates, RowDisclosureButton, SortHeader, TableFrame, type SortDirection } from '../../platform/ui/TailAdmin';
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

const STAGE_ORDER: Stage[] = ['paid', 'invoiced', 'booked', 'tentative', 'prospect', 'on_hold', 'cancelled', 'lost'];

const ACTIVE_STAGES: Stage[] = ['paid', 'invoiced', 'booked', 'tentative', 'prospect', 'on_hold'];
const OTHER_STAGES = STAGE_ORDER.slice(3);
const PIPELINE_STAGES: readonly Stage[] = ['tentative', 'prospect'];
const QUICK_STAGES: { label: string; stages: Stage[] }[] = [
  { label: 'Paid', stages: ['paid'] }, { label: 'Invoiced', stages: ['invoiced'] },
  { label: 'Booked', stages: ['booked'] }, { label: 'Other', stages: OTHER_STAGES },
];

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
  { key: 'paid', label: 'Paid', color: STAGE_COLOR.paid },
  { key: 'invoiced', label: 'Invoiced', color: STAGE_COLOR.invoiced },
  { key: 'booked', label: 'Booked', color: STAGE_COLOR.booked },
  { key: 'pipeline', label: 'In Pipeline', color: STAGE_COLOR.tentative },
  { key: 'other', label: 'Other', color: STAGE_COLOR.on_hold },
  { key: 'total', label: 'Total', color: null },
] as const;
type AmountKey = typeof amountColumns[number]['key'];
type PeriodSortKey = 'period' | AmountKey;

function amountBucket(stage: Stage): Exclude<AmountKey, 'total'> {
  if (stage === 'paid' || stage === 'invoiced' || stage === 'booked') return stage;
  return PIPELINE_STAGES.includes(stage) ? 'pipeline' : 'other';
}

function amountText(amount: number, color: string | null) {
  return amount === 0 ? <span className="text-gray-500">—</span>
    : <span className="font-semibold" style={{ color: color
      ? `color-mix(in srgb, ${color} var(--ta-amount-strength, 58%), var(--ta-amount-ink, #111827))`
      : 'var(--ta-amount-ink, #111827)' }}>{fmtMoney0(amount)}</span>;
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

const chartMeasureLabels = {
  commission: 'Commission',
  contractValue: LINE_FINANCIAL_LABEL.total_contract_value,
  revenue: LINE_FINANCIAL_LABEL.revenue,
};
type ChartMeasure = keyof typeof chartMeasureLabels;

// ---------- Component ----------

interface FlatRow {
  id: string;
  line_type: LineType | null;
  event: CommissionEventWithLineItems;
  stage: Stage;
  commission: number;
  contractValue: number | null;
  revenue: number | null;
  basisDate: string | null;
  period: string;
}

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

const CommissionDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState<CommissionEventWithLineItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const currentYear = new Date().getFullYear();

  const [grouping, setGrouping] = useState<Grouping>('year');
  const [dateBasis, setDateBasis] = useState<DateBasis>('start_date');
  const [chartMeasure, setChartMeasure] = useState<ChartMeasure>('commission');
  const [stageFilter, setStageFilter] = useState<Set<Stage> | null>(new Set(ACTIVE_STAGES));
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

  // Flatten + derive
  const allRows: FlatRow[] = useMemo(() => {
    const out: FlatRow[] = [];
    for (const ev of events) {
      for (const li of ev.line_items) {
        const stage = deriveStage(ev.booking_status, li.payment_status);
        const basisDate =
          dateBasis === 'booked_at'
            ? ev.booked_at
            : dateBasis === 'paid_date'
              ? li.paid_date
              : dateBasis === 'end_date'
                ? li.depart_date
                : li.arrival_date;
        out.push({
          id: li.id,
          line_type: li.line_type,
          event: ev,
          stage,
          commission: Number(li.commission_amount || 0),
          contractValue: li.total_contract_value == null ? null : Number(li.total_contract_value),
          revenue: li.revenue == null ? null : Number(li.revenue),
          basisDate,
          period: periodKey(basisDate, grouping),
        });
      }
      if ((ev.booking_status === 'prospect' || ev.booking_status === 'tentative') &&
          !ev.line_items.some(hasActualCommission)) {
        const commission = Number(ev.estimated_commission);
        if (!Number.isFinite(commission) || commission <= 0) continue;

        const basisDate = dateBasis === 'start_date' ? ev.arrival_date : dateBasis === 'end_date' ? ev.depart_date : null;
        out.push({
          id: `estimate-${ev.id}`,
          line_type: null,
          event: ev,
          stage: ev.booking_status,
          commission,
          contractValue: null,
          revenue: null,
          basisDate,
          period: periodKey(basisDate, grouping),
        });
      }
    }
    return out;
  }, [events, grouping, dateBasis]);

  const availableYears = useMemo(() => [...new Set([currentYear, ...commissionYears(allRows)])]
    .sort((a, b) => a - b), [allRows, currentYear]);
  const yearOptions = [...new Set([...availableYears.map(String), ...(yearFilter ?? [])])]
    .sort().map(year => ({ value: year, label: year }));

  const matchingRows = useMemo(() => {
    return allRows.filter((r) => {
      if (dateBasis === 'booked_at' && r.event.booking_status !== 'definite') return false;
      if (dateBasis === 'paid_date' && r.stage !== 'paid') return false;
      if (stageFilter !== null && !stageFilter.has(r.stage)) return false;
      if (typeFilter !== null && (r.line_type === null || !typeFilter.has(r.line_type))) return false;
      return true;
    });
  }, [allRows, dateBasis, stageFilter, typeFilter]);

  const activityYears = useMemo(() => commissionYears(matchingRows), [matchingRows]);
  const defaultYears = useMemo(() => defaultCommissionYears(currentYear, activityYears), [currentYear, activityYears]);
  const selectedYears = yearFilter === undefined ? defaultYears : yearFilter;
  const yearSummary = selectedYears && selectedYears.size > 0 && selectedYears.size <= 4
    ? [...selectedYears].sort().join(', ') : undefined;
  const yearChanged = selectedYears?.size !== defaultYears.size || [...defaultYears].some(year => !selectedYears.has(year));

  const visibleRows = useMemo(() => selectedYears === null ? matchingRows
    : matchingRows.filter(row => selectedYears.has(String(commissionYear(row)))), [matchingRows, selectedYears]);
  const axis = useMemo(() => buildPeriodAxis(selectedYears === null ? availableYears : [...selectedYears].map(Number), grouping),
    [availableYears, grouping, selectedYears]);

  // KPIs — all derived from visibleRows so they respect every active filter (year included)
  const kpis = useMemo(() => {
    let paid = 0, pendingInvoice = 0, bookedNotInvoiced = 0, inPipeline = 0, total = 0;
    for (const r of visibleRows) {
      total += r.commission;
      if (r.stage === 'paid') paid += r.commission;
      else if (r.stage === 'invoiced') pendingInvoice += r.commission;
      else if (r.stage === 'booked') bookedNotInvoiced += r.commission;
      else if (PIPELINE_STAGES.includes(r.stage)) inPipeline += r.commission;
    }
    return { paid, pendingInvoice, bookedNotInvoiced, inPipeline, total };
  }, [visibleRows]);

  // Bar chart data: one row per period (full axis, including empty periods)
  const chartData = useMemo(() => {
    const byPeriod = new Map<string, Record<string, number>>();
    for (const r of visibleRows) {
      const amount = r[chartMeasure];
      if (r.period === 'Unscheduled' || amount == null || !Number.isFinite(amount)) continue;
      const cur = byPeriod.get(r.period) || {};
      cur[r.stage] = (cur[r.stage] || 0) + amount;
      byPeriod.set(r.period, cur);
    }
    return axis.map(p => Object.assign(
      { period: p, label: periodLabel(p, grouping) },
      STAGE_ORDER.reduce<Record<string, number>>((acc, stage) => {
        acc[stage] = byPeriod.get(p)?.[stage] ?? 0;
        return acc;
      }, {}),
    ));
  }, [visibleRows, grouping, axis, chartMeasure]);
  const plottedStages = STAGE_ORDER.filter(stage => chartData.some(row => Number.isFinite(row[stage]) && row[stage] !== 0));

  // Period rollup — one row per period (Paid / Invoiced / Booked / In Pipeline / Total)
  type PeriodRow = Record<AmountKey, number> & {
    period: string;
    label: string;
    lines: FlatRow[];
  };

  const periodRollup: PeriodRow[] = useMemo(() => {
    const byPeriod = new Map<string, FlatRow[]>();
    for (const r of visibleRows) {
      const arr = byPeriod.get(r.period) || [];
      arr.push(r);
      byPeriod.set(r.period, arr);
    }

    const buildRow = (period: string, lines: FlatRow[]): PeriodRow => {
      const amounts = { paid: 0, invoiced: 0, booked: 0, pipeline: 0, other: 0, total: 0 };
      for (const r of lines) {
        amounts[amountBucket(r.stage)] += r.commission;
        amounts.total += r.commission;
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
  }, [visibleRows, grouping, axis]);

  const grandTotals = useMemo(() => {
    return periodRollup.reduce(
      (acc, p) => ({
        paid: acc.paid + p.paid,
        invoiced: acc.invoiced + p.invoiced,
        booked: acc.booked + p.booked,
        pipeline: acc.pipeline + p.pipeline,
        other: acc.other + p.other,
        total: acc.total + p.total,
      }),
      { paid: 0, invoiced: 0, booked: 0, pipeline: 0, other: 0, total: 0 }
    );
  }, [periodRollup]);

  // Which period row is expanded (only one at a time)
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);

  const stageSelection = stageFilter ?? new Set(STAGE_ORDER);
  function toggleStages(group: Stage[]) {
    const next = new Set(stageSelection);
    const active = group.some(stage => next.has(stage));
    group.forEach(stage => active ? next.delete(stage) : next.add(stage));
    setStageFilter(next.size === STAGE_ORDER.length ? null : next);
  }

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
  const clearFilters = () => {
    setYearFilter(undefined);
    setStageFilter(new Set(ACTIVE_STAGES));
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
            <section className="ta-panel" aria-label="Commission filters">
              <CollectionFilterBar filters={QUICK_STAGES.map(({ label, stages }) => ({
                label, colors: stages.map(stage => STAGE_COLOR[stage]), active: stages.some(stage => stageSelection.has(stage)),
                changed: stages.some(stage => stageSelection.has(stage) !== ACTIVE_STAGES.includes(stage)),
                onClick: () => toggleStages(stages),
              }))} advancedActive={yearChanged || typeFilter !== null ||
                stageFilter === null || stageFilter.size !== ACTIVE_STAGES.length || ACTIVE_STAGES.some(stage => !stageSelection.has(stage))}
                advanced={<>
                  <CollectionFilter label="Year" options={yearOptions} selected={selectedYears} onChange={setYearFilter}
                    selectionSummary={yearSummary} />
                  <CollectionFilter label="Deal Stage" options={STAGE_ORDER.map(value => ({ value, label: STAGE_LABEL[value] }))}
                    selected={stageFilter} onChange={setStageFilter} />
                  <CollectionFilter label="Line Type" options={LINE_TYPE_OPTIONS}
                    selected={typeFilter} onChange={setTypeFilter} />
                </>} onClear={clearFilters} />
            </section>

            {/* KPI tiles — all values reflect the active filters */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <Kpi label="Paid" value={fmtMoney0(kpis.paid)} tone="green" />
              <Kpi label="Pending Invoice" value={fmtMoney0(kpis.pendingInvoice)} tone="blue" />
              <Kpi label="Booked, Not Invoiced" value={fmtMoney0(kpis.bookedNotInvoiced)} tone="indigo" />
              <Kpi label="In Pipeline" value={fmtMoney0(kpis.inPipeline)} tone="yellow" />
              <Kpi label="Total Visible" value={fmtMoney0(kpis.total)}
                sub={`${visibleRows.length} ${visibleRows.some(row => row.line_type === null) ? 'entries' : 'line items'}`} />
            </div>

            {/* Main chart */}
            <div className="ta-panel max-w-full overflow-hidden">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-gray-900">
                  {chartMeasureLabels[chartMeasure]} by {DATE_BASIS_LABEL[dateBasis]} / {grouping === 'month' ? 'Month' : grouping === 'quarter' ? 'Quarter' : 'Year'}
                </h2>
                <span className="text-xs text-gray-500">stacked by lifecycle stage</span>
              </div>
              {plottedStages.length === 0 ? (
                <p className="text-sm text-gray-500 py-12 text-center">No data — try widening filters.</p>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--ta-chart-grid, #f1f5f9)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={fmtMoneyK} tick={{ fontSize: 12 }} width={60} />
                    <Tooltip
                      cursor={{ fill: 'var(--ta-chart-grid, #f8fafc)' }}
                      formatter={(v: any) => fmtMoney0(Number(v))}
                      contentStyle={{ borderRadius: 8, border: '1px solid var(--ta-chart-grid, #e5e7eb)', backgroundColor: 'var(--ta-chart-surface, white)', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {plottedStages.map((s) => (
                      <Bar key={s} dataKey={s} stackId="a" name={STAGE_LABEL[s]} fill={STAGE_COLOR[s]}
                        stroke={s === 'paid' || s === 'lost' ? 'var(--ta-chart-stage-outline, transparent)' : undefined} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              )}
              <GroupingFooter dateChoices={{
                label: 'Group Bookings By',
                options: (Object.keys(DATE_BASIS_LABEL) as DateBasis[]).map(value => ({ value, label: DATE_BASIS_LABEL[value] })),
                value: dateBasis, onChange: setDateBasis,
              }} periodChoices={{
                label: 'Period',
                options: [{ value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'year', label: 'Year' }],
                value: grouping, onChange: setGrouping,
              }} measureChoices={{
                label: 'Chart measure',
                options: (Object.keys(chartMeasureLabels) as ChartMeasure[]).map(value => ({ value, label: chartMeasureLabels[value] })),
                value: chartMeasure, onChange: setChartMeasure,
              }} />
            </div>

            <section aria-label="Commission period breakdown" className="space-y-3">
              <h2 className="text-lg font-semibold text-gray-900">Period breakdown</h2>
              <TableFrame label="Commission period breakdown">
                <table className="ta-table ta-expandable-table" role="table">
                  <thead role="rowgroup"><tr role="row">
                    <SortHeader active={sort.key === 'period'} dir={sort.dir} onClick={() => sortPeriods('period')}>Period</SortHeader>
                    {amountColumns.map(({ key, label }) => <SortHeader key={key} right active={sort.key === key}
                      dir={sort.dir} onClick={() => sortPeriods(key)}>{label}</SortHeader>)}
                    <th scope="col" role="columnheader" className="ta-row-toggle-cell"><span className="sr-only">Details</span></th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {visibleRows.length === 0 && <tr role="row"><td colSpan={amountColumns.length + 2} className="ta-empty">No data for these filters.</td></tr>}
                    {visibleRows.length > 0 && orderedPeriods.map(period => {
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
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Estimate</span>}
                            </div>
                          </th>
                          {amountColumns.map(({ key, label, color }) => <td key={key} role="cell" data-label={label} className="text-right tabular-nums">
                            {amountText(key === 'total' || key === amountBucket(line.stage) ? line.commission : 0,
                              key === 'total' ? color : STAGE_COLOR[line.stage])}
                          </td>)}
                          <td role="cell" className="ta-row-toggle-cell" />
                        </tr>)}
                      </React.Fragment>;
                    })}
                  </tbody>
                  {visibleRows.length > 0 && <tfoot role="rowgroup"><tr role="row" className="bg-gray-50 font-semibold">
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

function expandLines(lines: FlatRow[]): FlatRow[] {
  const typeOrder = (type: LineType | null) => type ? LINE_TYPE_ORDER.indexOf(type) : LINE_TYPE_ORDER.length;
  return [...lines].sort((a, b) => compareDates(a.basisDate, b.basisDate, 'asc')
    || a.event.meeting_name.localeCompare(b.event.meeting_name)
    || typeOrder(a.line_type) - typeOrder(b.line_type));
}

const Kpi: React.FC<{ label: string; value: string; sub?: string; tone?: 'green' | 'blue' | 'indigo' | 'yellow' }> = ({ label, value, sub, tone }) => {
  const color =
    tone === 'green' ? 'text-green-700' :
    tone === 'blue' ? 'text-blue-700' :
    tone === 'indigo' ? 'text-indigo-700' :
    tone === 'yellow' ? 'text-yellow-700' :
    'text-gray-900';
  return (
    <div className="bg-white rounded-lg shadow-sm p-4">
      <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
};

export default CommissionDashboard;
