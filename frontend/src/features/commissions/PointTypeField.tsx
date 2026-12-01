import { POINT_TYPE_OPTIONS, pointTypeValue, type PointTypeDraft, type PointTypeOption } from './point-types';

export function PointTypeField({ value, onChange, onCommit }: {
  value: PointTypeDraft;
  onChange: (value: PointTypeDraft) => void;
  onCommit?: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="ta-field">
        <span>Point Type</span>
        <select className="ta-control w-full" value={value.selection} onChange={event => {
          const selection = event.target.value as PointTypeOption | '';
          onChange({ selection, custom: value.custom });
          if (selection !== 'Other') onCommit?.(selection);
        }}>
          <option value="">Select point type</option>
          {POINT_TYPE_OPTIONS.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>
      {value.selection === 'Other' && (
        <label className="ta-field">
          <span>Other point type name</span>
          <input className="ta-control w-full" value={value.custom} onChange={event => onChange({ ...value, custom: event.target.value })}
            onBlur={() => {
              const name = pointTypeValue(value);
              if (name) onCommit?.(name);
            }}
            onKeyDown={event => {
              if (onCommit && event.key === 'Enter') event.currentTarget.blur();
            }} />
        </label>
      )}
    </div>
  );
}
