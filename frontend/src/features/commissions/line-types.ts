import type { LineType } from './types'

export const LINE_TYPE_ORDER: readonly LineType[] = ['hotel', 'dmc', 'air', 'cruise', 'other']

export const LINE_TYPE_LABEL: Record<LineType, string> = {
  hotel: 'Hotel',
  dmc: 'DMC',
  air: 'Air',
  cruise: 'Cruise',
  other: 'Other',
}

export const LINE_TYPE_OPTIONS = LINE_TYPE_ORDER.map(value => ({ value, label: LINE_TYPE_LABEL[value] }))

export function compareLineTypes(left: { line_type: LineType }, right: { line_type: LineType }) {
  return LINE_TYPE_ORDER.indexOf(left.line_type) - LINE_TYPE_ORDER.indexOf(right.line_type)
}
