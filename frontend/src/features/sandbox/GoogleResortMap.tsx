import { createElement, useEffect, useState } from 'react'

type MapPoint = { id: string; title: string; position: string; label: string; onClick: () => void }
type MapWindow = Window & { gm_authFailure?: () => void }
let mapsLoading: Promise<void> | undefined
let authorizationFailed = false
const authFailureEvent = 'stellina-google-maps-auth-failure'

function loadGoogleMaps(apiKey: string) {
  if (mapsLoading) return mapsLoading

  const mapWindow = window as MapWindow
  const previousAuthFailure = mapWindow.gm_authFailure
  mapWindow.gm_authFailure = () => {
    authorizationFailed = true
    window.dispatchEvent(new Event(authFailureEvent))
    previousAuthFailure?.()
  }

  mapsLoading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    const timeout = window.setTimeout(() => reject(new Error('Google Maps did not load')), 12000)
    script.async = true
    script.src = 'https://maps.googleapis.com/maps/api/js?' + new URLSearchParams({
      key: apiKey, loading: 'async', libraries: 'maps,marker', v: 'weekly',
    })
    script.onerror = () => {
      window.clearTimeout(timeout)
      reject(new Error('Google Maps could not load'))
    }
    void Promise.all([
      customElements.whenDefined('gmp-map'),
      customElements.whenDefined('gmp-advanced-marker'),
    ]).then(() => {
      window.clearTimeout(timeout)
      resolve()
    })
    document.head.append(script)
  })

  return mapsLoading
}

export function GoogleResortMap({ apiKey, center, zoom, points, fallback }: {
  apiKey: string
  center: string
  zoom: number
  points: MapPoint[]
  fallback: React.ReactNode
}) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    let active = true
    const fail = () => { if (active) setStatus('failed') }
    window.addEventListener(authFailureEvent, fail)
    void loadGoogleMaps(apiKey).then(() => {
      if (active) setStatus(authorizationFailed ? 'failed' : 'ready')
    }, fail)
    return () => {
      active = false
      window.removeEventListener(authFailureEvent, fail)
    }
  }, [apiKey])

  if (status !== 'ready') return fallback

  return createElement('gmp-map', {
    center, zoom, 'map-id': 'DEMO_MAP_ID', 'gesture-handling': 'cooperative',
    'zoom-control': '', className: 'block h-full w-full',
    'aria-label': 'Google Maps resort and airport map',
  }, points.map(point => createElement('gmp-advanced-marker', {
    key: point.id, position: point.position, title: point.title,
    'gmp-clickable': '', 'ongmp-click': point.onClick,
  }, <span className={point.label
    ? 'rounded-full border-2 border-white bg-sky-900 px-2 py-1 text-xs font-bold text-white shadow'
    : 'block h-3 w-3 rounded-full border-2 border-white bg-violet-700 shadow'}>{point.label}</span>)))
}
