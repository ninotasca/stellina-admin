import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { createRemoteResource, type RemoteResourceState } from '@ninotasca/web-platform/state'
export type RemoteResource<T> = RemoteResourceState<T>
export function useRemoteResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>, initialData?: T): RemoteResource<T> & { refetch: () => void; invalidate: () => void } {
  // `key` is the caller's explicit identity for every input captured by `load`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resource = useMemo(() => createRemoteResource({ load, initialData }), [key])
  const state = useSyncExternalStore(resource.subscribe, resource.snapshot, resource.snapshot)
  const activation = useRef<{ resource: typeof resource } | null>(null)
  useEffect(() => {
    const previous = activation.current
    const lease = { resource }
    activation.current = lease
    if (previous?.resource !== resource && resource.snapshot().status === 'loading') void resource.refetch()

    // Strict Mode replays setup for the same mounted resource. Destroy only
    // after a real unmount or when a different request key takes ownership.
    return () => queueMicrotask(() => {
      if (activation.current === lease || activation.current?.resource !== resource) resource.destroy()
    })
  }, [resource])
  return { ...state, refetch: () => { void resource.refetch() }, invalidate: () => { resource.invalidate(); void resource.refetch() } }
}
