export const POINT_TYPE_OPTIONS = [
  'Marriott', 'Hyatt', 'Hilton', 'IHG', 'Preferred', 'Accor', 'Wyndham', 'Choice', 'Best Western', 'Other',
] as const;

export type PointTypeOption = typeof POINT_TYPE_OPTIONS[number];
export type PointTypeDraft = { selection: PointTypeOption | ''; custom: string };

const aliases = new Map<string, PointTypeOption>([
  ['marriot bonvoy', 'Marriott'],
  ['marriott bonvoy', 'Marriott'],
  ['hyatt points', 'Hyatt'],
  ['preferred points', 'Preferred'],
]);

export function pointTypeDraft(value: string): PointTypeDraft {
  const key = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!key) return { selection: '', custom: '' };
  const known = aliases.get(key) ?? POINT_TYPE_OPTIONS.find(option => option !== 'Other' && option.toLowerCase() === key);
  return known ? { selection: known, custom: '' } : { selection: 'Other', custom: value };
}

export function pointTypeValue(draft: PointTypeDraft): string {
  if (draft.selection !== 'Other') return draft.selection;
  const custom = pointTypeDraft(draft.custom);
  return custom.selection === 'Other' ? custom.custom.trim() : custom.selection;
}
