import { useId, useRef, useState } from 'react'

export function InvoiceCorrectionDateField({ label, value, required, error, disabled, min, max, onChange }: {
  label: string; value: string; required: boolean; error?: string; disabled: boolean
  min?: string; max: string; onChange: (value: string) => void
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [clearedValue, setClearedValue] = useState<string | null>(null)
  return <div className="ta-field min-w-0">
    <label htmlFor={id}>{label}</label>
    <input ref={inputRef} id={id} type="date" className="ta-control ta-invoice-date-control w-full" value={value} min={min} max={max}
      required={required} disabled={disabled} aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={event => { setClearedValue(null); onChange(event.target.value) }} />
    {value && <button type="button" className="ta-control ta-invoice-date-control" disabled={disabled}
      aria-label={`Clear ${label}`} onClick={() => { setClearedValue(value); onChange(''); inputRef.current?.focus() }}>Clear</button>}
    {!value && clearedValue !== null && <div className="flex flex-wrap items-center gap-2">
      <span role="status">Clears on save</span>
      <button type="button" className="ta-control ta-invoice-date-control" disabled={disabled} aria-label={`Undo clear ${label}`}
        onClick={() => { onChange(clearedValue); setClearedValue(null); inputRef.current?.focus() }}>Undo</button>
    </div>}
    {error && <span id={`${id}-error`} role="alert" className="ta-invoice-date-error text-sm text-red-700">{error}</span>}
  </div>
}
