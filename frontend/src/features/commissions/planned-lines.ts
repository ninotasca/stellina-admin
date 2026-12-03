import type { ConsiderationType } from './types'

// Each occurrence in the booking's considerations represents one planned line.
export function countPlannedLines(considerations: readonly ConsiderationType[]) {
  const counts = new Map<ConsiderationType, number>()
  for (const type of considerations) counts.set(type, (counts.get(type) ?? 0) + 1)
  return counts
}
