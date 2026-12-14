// Persist fingerprints and identifiers, never comment text. Keep every uncertain
// submission so editing the draft and later retrying its original text is safe.
const maxPending = 100
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function readPending(storage: Storage, key: string): Record<string, string> {
  const raw = storage.getItem(key)
  if (raw === null) return {}
  const invalid = () => new Error('Could not recover unconfirmed comments. Submission is blocked to prevent duplicates.')
  let saved: unknown
  try { saved = JSON.parse(raw) } catch { throw invalid() }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw invalid()
  const state = saved as { pending?: unknown; digest?: unknown; id?: unknown }
  // Preserve identifiers written by the first compatible frontend release.
  let entries: [unknown, unknown][]
  if ('pending' in state) {
    if (!state.pending || typeof state.pending !== 'object' || Array.isArray(state.pending)) throw invalid()
    entries = Object.entries(state.pending)
  } else entries = [[state.digest, state.id]]
  if (!entries.every(([digest, id]) =>
    typeof digest === 'string' && /^[0-9a-f]{64}$/.test(digest) && typeof id === 'string' && uuid.test(id))) throw invalid()
  return Object.fromEntries(entries as [string, string][])
}

export async function pointsSubmission(storage: Storage, actorId: string, pointId: string, body: string, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const key = `stellina:points-submission:${actorId}:${pointId}`
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))
  signal?.throwIfAborted()
  const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
  const pending = readPending(storage, key)
  if (!pending[digest] && Object.keys(pending).length >= maxPending) {
    throw new Error('Too many unconfirmed comments. Retry an earlier comment before adding another.')
  }
  const id = pending[digest] ?? crypto.randomUUID()
  storage.setItem(key, JSON.stringify({ pending: { ...pending, [digest]: id } }))
  return { id, complete: () => {
    const current = readPending(storage, key)
    if (current[digest] !== id) return
    delete current[digest]
    if (Object.keys(current).length) storage.setItem(key, JSON.stringify({ pending: current }))
    else storage.removeItem(key)
  } }
}
