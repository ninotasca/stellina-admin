export const POINT_TYPE_OPTIONS = ['Marriott', 'Hyatt', 'Hilton', 'IHG', 'Preferred', 'Other'] as const;

export type PointTypeOption = typeof POINT_TYPE_OPTIONS[number];
export type PointTypeDraft = { selection: PointTypeOption | ''; custom: string };

export function pointTypeDraft(value: string): PointTypeDraft {
  if (!value) return { selection: '', custom: '' };
  const known = POINT_TYPE_OPTIONS.find(option => option !== 'Other' && option.toLowerCase() === value.trim().toLowerCase());
  return known ? { selection: known, custom: '' } : { selection: 'Other', custom: value };
}

export function pointTypeValue(draft: PointTypeDraft): string {
  return draft.selection === 'Other' ? draft.custom.trim() : draft.selection;
}
