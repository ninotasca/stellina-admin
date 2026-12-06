import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export type SortDirection = 'asc' | 'desc'
export function SortHeader({ active, dir, onClick, right, columnLabel, children }: {
  active: boolean; dir: SortDirection; onClick: () => void; right?: boolean; columnLabel?: string; children: ReactNode
}) {
  return <th scope="col" role="columnheader" data-label={columnLabel} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
    <button className={`ta-sort ${right ? 'ta-sort-number' : ''}`} type="button" onClick={onClick}>
      <span>{children}</span><span aria-hidden="true" className="ta-sort-arrows">
        <i className={active && dir === 'asc' ? 'active' : ''} /><i className={active && dir === 'desc' ? 'active' : ''} />
      </span>
    </button>
  </th>
}

export function RowDisclosureButton({ label, expanded, onToggle }: {
  label: string; expanded: boolean; onToggle: () => void
}) {
  return <button type="button" className="ta-row-toggle" aria-expanded={expanded}
    aria-label={`${expanded ? 'Collapse' : 'Expand'} ${label}`}
    onClick={event => { event.stopPropagation(); onToggle() }}>
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>
}

export function dateOrder(value: string | null | undefined): number {
  const time = value ? Date.parse(value) : NaN
  return Number.isFinite(time) ? time : Number.POSITIVE_INFINITY
}

export function compareDates(left: string | null | undefined, right: string | null | undefined, direction: SortDirection): number {
  const a = dateOrder(left)
  const b = dateOrder(right)
  if (a === b) return 0
  if (!Number.isFinite(a)) return 1
  if (!Number.isFinite(b)) return -1
  return (a - b) * (direction === 'asc' ? 1 : -1)
}

type Option<T extends string> = { value: T; label: string }
export function CollectionFilter<T extends string>({ label, options, selected, onChange, compact, selectionSummary }: {
  label: string; options: readonly (Option<T> & { color?: string })[]; selected: Set<T> | null; onChange: (value: Set<T> | null) => void; compact?: boolean
  selectionSummary?: string
}) {
  const summary = selectionSummary ?? (selected === null || (options.length > 0 && selected.size === options.length) ? 'All'
    : selected.size === 0 ? 'None' : selected.size === 1
      ? options.find(option => selected.has(option.value))?.label ?? '1 selected' : `${selected.size} selected`)
  return <details className={compact ? 'ta-multi ta-multi-quick flex-1' : 'ta-multi'} onBlur={event => {
    if (compact && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
  }} onKeyDown={event => {
    if (event.key === 'Escape' && event.currentTarget.open) {
      event.stopPropagation()
      event.currentTarget.open = false
      event.currentTarget.querySelector('summary')?.focus()
    }
  }}>
    <summary className="ta-control"><span>{label}</span><strong>{summary}</strong></summary>
    <div className="ta-options">
      <div className="flex gap-3">
        <button type="button" onClick={() => onChange(null)} aria-label={`Select all ${label}`}>All</button>
        <button type="button" onClick={() => onChange(new Set())} aria-label={`Select no ${label}`}>None</button>
      </div>
      {options.map(option => <label key={option.value}>
        <input type="checkbox" checked={selected === null || selected.has(option.value)} onChange={event => {
          const next = new Set(selected ?? options.map(item => item.value))
          if (event.target.checked) next.add(option.value)
          else next.delete(option.value)
          onChange(next)
        }} />
        {option.color && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full dark:ring-1 dark:ring-white/50" style={{ backgroundColor: option.color }} />}
        {option.label}
      </label>)}
    </div>
  </details>
}

export function ViewSelect<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly Option<T>[]; value: T; onChange: (value: T) => void
}) {
  return <label className="ta-field">
    <span>{label}</span>
    <select className="ta-control" value={value} onChange={event => onChange(event.target.value as T)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>
}

type QuickFilter = {
  label: string; active: boolean; changed?: boolean; onClick: () => void; description?: string;
  colors?: readonly string[]
}

export function queueViewFilters<T extends string>({ label, defaults, shortcuts, selected, hasResults, onChange }: {
  label: string; defaults: readonly T[];
  shortcuts: readonly ((Option<T> & { color?: string }) | { label: string; values: readonly T[]; colors?: readonly string[] })[];
  selected: ReadonlySet<T>; hasResults: (value: T) => boolean; onChange: (value: Set<T>) => void
}) {
  const matches = (values: readonly T[]) => selected.size === values.length && values.every(value => selected.has(value))
  const defaultSelected = matches(defaults)
  const views = shortcuts.map(shortcut => 'values' in shortcut ? shortcut : {
    label: shortcut.label, values: [shortcut.value], colors: shortcut.color ? [shortcut.color] : undefined,
  })
  const filters: QuickFilter[] = [
    ...(defaults.some(hasResults) ? [{ label, active: defaultSelected, onClick: () => onChange(new Set(defaults)) }] : []),
    ...views.filter(({ values }) => values.some(hasResults)).map(({ label: name, values, colors }) => ({
      label: name, colors, active: matches(values), onClick: () => onChange(new Set(values)),
    })),
  ]
  return { filters, customSelection: !defaultSelected && !views.some(({ values }) => matches(values)) }
}

function quickFilterLabel(filter: QuickFilter) {
  return <>
    {filter.colors?.length ? <span className="ta-chip-swatches" aria-hidden="true">
      {filter.colors.map(color => <span key={color} style={{ backgroundColor: color }} />)}
    </span> : null}
    {filter.label}
  </>
}

export function CollectionFilterBar({ filters, advanced, advancedActive, trailingFilter, expandTrailing, keepTrailingVisible, wrap, dividerAfter, onClear }: {
  filters: readonly QuickFilter[]; advanced?: ReactNode; advancedActive?: boolean; onClear: () => void
  trailingFilter?: (compact: boolean) => ReactNode; expandTrailing?: boolean; keepTrailingVisible?: boolean; wrap?: boolean; dividerAfter?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const [visible, setVisible] = useState(filters.length)
  const [trailingVisible, setTrailingVisible] = useState(false)
  const [open, setOpen] = useState(false)
  const trailingWidthClass = expandTrailing ? 'w-80' : 'w-40'

  useEffect(() => {
    const bar = ref.current
    const ruler = measure.current
    if (!bar || !ruler || (wrap && !trailingFilter)) return
    const fit = () => {
      const widths = [...ruler.children].slice(0, filters.length).map(child => Math.ceil(child.getBoundingClientRect().width))
      const available = bar.clientWidth - 16
      const leadingWidth = 32
      const advancedWidth = 48
      const total = leadingWidth + widths.reduce((sum, width) => sum + width + 8, 0)
      const trailingWidth = trailingFilter ? (ruler.lastElementChild?.getBoundingClientRect().width ?? 0) + 8 : 0
      const hasRoomForTrailing = Boolean(trailingFilter) && total + trailingWidth + (advanced ? advancedWidth : 0) <= available
      setTrailingVisible(hasRoomForTrailing)
      if (!advanced && (!trailingFilter || hasRoomForTrailing) && total <= available) { setVisible(widths.length); return }
      let used = leadingWidth + advancedWidth
      let count = 0
      for (const width of widths) {
        if (used + width > available) break
        used += width + 8
        count++
      }
      setVisible(count)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(bar)
    window.addEventListener('resize', fit)
    for (const child of ruler.children) observer.observe(child)
    fit()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [advanced, dividerAfter, filters.length, trailingFilter, trailingWidthClass, wrap])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  const trailingOnNextRow = Boolean(trailingFilter && keepTrailingVisible && !trailingVisible)
  const more = wrap ? [] : filters.slice(visible)
  const changed = advancedActive || more.some(filter => filter.changed ?? filter.active)
  const chip = (filter: QuickFilter) => <button key={filter.label} type="button" className="ta-chip" aria-pressed={filter.active}
    data-chart-color={filter.colors?.[0]}
    style={filter.colors?.length ? { '--ta-chip-color': filter.colors.length === 1 ? filter.colors[0] : '#475569' } as CSSProperties : undefined}
    title={filter.description} onClick={filter.onClick}>{quickFilterLabel(filter)}</button>
  const withDivider = (index: number, key: string, node: ReactNode) => dividerAfter && filters[index - 1]?.label === dividerAfter
    ? <span key={key} className="inline-flex shrink-0 items-center gap-2"><span aria-hidden="true" className="text-gray-500">|</span>{node}</span>
    : node

  return <div className={`ta-filter-bar ${trailingOnNextRow ? 'flex-wrap' : ''}`} data-wrap={wrap || undefined} ref={ref} role="group" aria-label="Quick filters">
    <div className="ta-ruler" ref={measure} aria-hidden="true">
      {filters.map((filter, index) => withDivider(index, filter.label, <span key={filter.label} className="ta-chip">{quickFilterLabel(filter)}</span>))}
      {trailingFilter && <span className={`shrink-0 ${trailingWidthClass}`} />}
    </div>
    <svg data-quick-filter-icon aria-hidden="true" className={`h-6 w-6 shrink-0 text-gray-500 ${wrap ? 'mt-1.5' : ''}`} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h18l-7 8v5l-4 2v-7z" />
    </svg>
    <div className={`flex min-w-0 gap-2 ${wrap ? 'flex-1 flex-wrap' : 'overflow-clip'}`} role="group" aria-label="Filters in bar">
      {(wrap ? filters : filters.slice(0, visible)).map((filter, index) => withDivider(index, filter.label, chip(filter)))}
    </div>
    {trailingFilter && (trailingVisible || trailingOnNextRow) &&
      <div className={`flex shrink-0 items-center gap-2 ${trailingOnNextRow ? 'order-last basis-full' : trailingWidthClass}`}>
        {trailingVisible && filters.length > 0 && <span className="text-gray-400" aria-hidden="true">|</span>}
        {trailingFilter(trailingVisible)}
      </div>}
    {(Boolean(advanced) || more.length > 0 || (trailingFilter && !trailingVisible && !trailingOnNextRow)) && <div className="ml-auto shrink-0" ref={panel} onKeyDown={event => {
      if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus() }
    }}>
      <button ref={trigger} type="button" className="ta-icon-button relative" aria-label="Advanced filters"
        aria-expanded={open} aria-controls={open ? id : undefined} aria-describedby={changed ? `${id}-changed` : undefined}
        title="Advanced filters" onClick={() => setOpen(value => !value)}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" /><circle cx="8" cy="7" r="2" fill="white" /><circle cx="16" cy="12" r="2" fill="white" /><circle cx="10" cy="17" r="2" fill="white" />
        </svg>
        {changed && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />}
      </button>
      {changed && <span className="sr-only" id={`${id}-changed`}>Filters changed</span>}
      {open && <div id={id} className="ta-advanced" role="group" aria-label="Advanced filter options">
        {more.length > 0 && <div className="flex flex-wrap gap-2">{more.map(chip)}</div>}
        {trailingFilter && !trailingVisible && !trailingOnNextRow && trailingFilter(false)}
        {advanced}
        <button type="button" className="ta-control justify-self-end" onClick={onClear}>Clear filters</button>
      </div>}
    </div>}
  </div>
}

export function TableFrame({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <div className={`ta-table-frame ${wide ? 'ta-table-wide' : ''}`} role="region" aria-label={label}>{children}</div>
}
