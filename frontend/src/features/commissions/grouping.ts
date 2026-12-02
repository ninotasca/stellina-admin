export type Grouping = 'month' | 'quarter' | 'year';
export type DateBasis = 'start_date' | 'end_date' | 'booked_at' | 'paid_date';

export const DATE_BASIS_LABEL: Record<DateBasis, string> = {
  start_date: 'Start Date',
  end_date: 'End Date',
  booked_at: 'Date Booked',
  paid_date: 'Date Commission Paid',
};

export function defaultCommissionYears(currentYear: number, activityYears: readonly number[]): Set<string> {
  return new Set([currentYear, ...activityYears.filter(year => year > currentYear)].map(String));
}

export function periodKey(d: string | null, g: Grouping): string {
  if (!d) return 'Unscheduled';
  const dt = new Date(d);
  if (!Number.isFinite(dt.getTime())) return 'Unscheduled';
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  if (g === 'year') return `${y}`;
  if (g === 'month') return `${y}-${String(m).padStart(2, '0')}`;
  return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
}

export function periodLabel(key: string, g: Grouping): string {
  if (key === 'Unscheduled') return key;
  if (g === 'year') return key;
  if (g === 'quarter') return key; // already 2026-Q1
  // month: 2026-03 → Mar '26
  const [y, m] = key.split('-');
  const dt = new Date(Number(y), Number(m) - 1, 1);
  return dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });
}
