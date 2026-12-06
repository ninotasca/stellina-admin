import { useState, type ReactNode } from 'react'
import { CollectionFilterBar, queueViewFilters } from './TailAdmin'

type Props<T extends string> = Omit<Parameters<typeof queueViewFilters<T>>[0], 'hasResults'> & {
  filterLabel: string
  searchLabel: string
  search: string
  onSearchChange: (value: string) => void
  available: ReadonlySet<T>
  allValues: readonly T[]
  advanced: ReactNode
  advancedActive?: boolean
  resetAdditionalFilters?: () => void
}

export function QueueSearchFilterBar<T extends string>({
  filterLabel, searchLabel, search, onSearchChange, available, allValues,
  label, defaults, shortcuts, selected, onChange, advanced, advancedActive, resetAdditionalFilters,
}: Props<T>) {
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchAvailability, setSearchAvailability] = useState<ReadonlySet<T> | null>(null)
  const { filters: views, customSelection } = queueViewFilters({
    label, defaults, shortcuts, selected, onChange,
    hasResults: value => (searchAvailability ?? available).has(value),
  })
  const allSelected = allValues.every(value => selected.has(value))
  const selectAll = () => onChange(new Set(allValues))

  return <section className="px-2 py-3 sm:px-4" aria-label={filterLabel} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setSearchAvailability(null)
  }}>
    <CollectionFilterBar
      filters={[{ label: 'All', active: allSelected, onClick: selectAll }, ...views]}
      dividerAfter={label} keepTrailingVisible expandTrailing={searchFocused}
      advanced={advanced} advancedActive={advancedActive || (customSelection && !allSelected)}
      trailingFilter={compact => <input type="search" className={`ta-control w-full ${compact ? '!min-h-9 !py-1' : ''}`}
        aria-label={searchLabel} placeholder={searchLabel} value={search}
        onFocus={() => {
          setSearchFocused(true)
          setSearchAvailability(available)
        }}
        onBlur={() => setSearchFocused(false)}
        onChange={event => {
          const value = event.target.value
          if (!search.trim() && value.trim()) {
            selectAll()
            resetAdditionalFilters?.()
          }
          onSearchChange(value)
        }} />}
      onClear={() => {
        onSearchChange('')
        onChange(new Set(defaults))
        resetAdditionalFilters?.()
      }} />
  </section>
}
