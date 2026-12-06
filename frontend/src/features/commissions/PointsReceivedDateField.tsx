export function PointsReceivedDateField({ value, onChange, required = false }: {
  value: string
  onChange: (date: string) => void
  required?: boolean
}) {
  return <label className="ta-field">
    <span>Date Received</span>
    <input type="date" className="ta-control w-full" value={value} required={required}
      onChange={event => onChange(event.target.value)} />
  </label>
}
