export function BookingBreakdownFields({ fields, label }: {
  fields: Array<{ label: string; value: string }>
  label?: string
}) {
  return <dl aria-label={label} className="grid gap-y-1 text-sm">
    {fields.map(({ label, value }) => <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <dt className="text-gray-600">{label}</dt>
      <dd className="ml-auto break-words text-right font-medium tabular-nums">{value}</dd>
    </div>)}
  </dl>
}
