import type { DateBasis, Grouping } from './grouping'

const symbols = {
  grouping: 'M4 5h16M4 10h11M4 15h7M4 20h3',
  calendar: 'M7 3v4m10-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1z',
  money: 'M12 2v20m5-15c0-4-10-4-10 0s10 3 10 7-10 4-10 0',
  sliders: 'M4 7h7m4 0h5M4 12h12m4 0h1M4 17h3m4 0h9M11 4v6m5-1v6m-9-1v6',
  chevron: 'm6 9 6 6 6-6',
  check: 'm5 12 4 4L19 6',
} as const

export function GroupingIcon({ name, className = 'h-4 w-4' }: { name: keyof typeof symbols; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`}
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={symbols[name]} /></svg>
}

export type Choices<T extends string> = { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }

export function QuietSelect<T extends string>({ label, icon, options, value, onChange }: Choices<T> & { icon: 'grouping' | 'calendar' | 'money' }) {
  return <label className="relative inline-flex min-w-0 max-w-full items-center rounded-md text-sm text-gray-700 hover:bg-gray-100">
    <span className="sr-only">{label}</span>
    <GroupingIcon name={icon} className="pointer-events-none absolute left-2 h-4 w-4 text-gray-500" />
    <select className="min-h-10 min-w-0 max-w-full cursor-pointer appearance-none rounded-md border-0 bg-transparent py-1 pl-8 pr-7"
      value={value} onChange={event => onChange(event.target.value as T)}>
      {options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
    <GroupingIcon name="chevron" className="pointer-events-none absolute right-2 h-3 w-3 text-gray-500" />
  </label>
}

export function GroupingFooter<M extends string>({ dateChoices, periodChoices, measureChoices }: {
  dateChoices: Choices<DateBasis>; periodChoices: Choices<Grouping>; measureChoices?: Choices<M>
}) {
  return <div className="mt-2 flex flex-wrap items-center justify-end gap-1 border-t border-gray-100 pt-1" aria-label="Chart grouping controls" role="group">
    <QuietSelect icon="grouping" {...dateChoices} />
    <QuietSelect icon="calendar" {...periodChoices} />
    {measureChoices && <QuietSelect icon="money" {...measureChoices} />}
  </div>
}
