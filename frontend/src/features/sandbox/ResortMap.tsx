import { useState } from 'react'
import land from './resortMapLand'
import { GoogleResortMap } from './GoogleResortMap'

type Region = keyof typeof land
type Destination = Exclude<Region, 'caribbean'>
type Coordinates = readonly [longitude: number, latitude: number]
const googleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
const googleZoom: Record<Region, number> = { caribbean: 4, jamaica: 9, turks: 11, curacao: 11 }

const regionNames: Record<Region, string> = {
  caribbean: 'Caribbean overview',
  jamaica: 'Jamaica',
  turks: 'Turks & Caicos',
  curacao: 'Curaçao',
}

const airports = {
  jamaica: { code: 'MBJ', name: 'Sangster International Airport', location: [-77.91333, 18.50361] },
  turks: { code: 'PLS', name: 'Providenciales International Airport', location: [-72.26583, 21.77361] },
  curacao: { code: 'CUR', name: 'Curaçao International Airport', location: [-68.9598, 12.1889] },
} as const

const resortLocations = {
  'iberostar-selection': { region: 'jamaica', location: [-77.768671, 18.51484] },
  'iberostar-waves': { region: 'jamaica', location: [-77.76674, 18.514393] },
  'dreams-rose-hall': { region: 'jamaica', location: [-77.8107, 18.52162] },
  'hyatt-ziva': { region: 'jamaica', location: [-77.8333, 18.52292] },
  'ocean-coral': { region: 'jamaica', location: [-77.57533, 18.48569] },
  'royalton-negril': { region: 'jamaica', location: [-78.33948, 18.34034] },
  'club-med': { region: 'turks', location: [-72.1675, 21.8034] },
  kunuku: { region: 'curacao', location: [-69.031642, 12.224903] },
} as const satisfies Record<string, { region: Destination; location: Coordinates }>

type MapVenue = { id: keyof typeof resortLocations; name: string; airport: string }

function project(region: Region, [longitude, latitude]: Coordinates) {
  const [west, south, east, north] = land[region].bounds
  return [(longitude - west) * 720 / (east - west), (north - latitude) * 480 / (north - south)]
}

function googlePosition([longitude, latitude]: Coordinates) {
  return `${latitude},${longitude}`
}

function PlaneIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
    <path d="M21 16v-2l-8-5V4a1 1 0 0 0-2 0v5l-8 5v2l8-2.5V19l-2 1.5V22l3-1 3 1v-1.5L13 19v-5.5z" />
  </svg>
}

export function ResortMap<T extends MapVenue>({ venues, onOpen }: { venues: T[]; onOpen: (venue: T) => void }) {
  const [region, setRegion] = useState<Region>('caribbean')
  const [selected, setSelected] = useState<MapVenue['id'] | null>(null)
  const [zoom, setZoom] = useState(0)
  const shownAirports = (Object.keys(airports) as Destination[]).filter(destination => region === 'caribbean' || region === destination)
  const shownVenues = venues.filter(venue => region === 'caribbean' || resortLocations[venue.id].region === region)
  const [west, south, east, north] = land[region].bounds
  const center = selected ? resortLocations[selected].location : [(west + east) / 2, (south + north) / 2] as const
  const [centerX, centerY] = project(region, center)
  const scale = 1.6 ** zoom
  const width = 720 / scale
  const height = 480 / scale
  const left = Math.min(720 - width, Math.max(0, centerX - width / 2))
  const top = Math.min(480 - height, Math.max(0, centerY - height / 2))

  function selectRegion(destination: Region) {
    setRegion(destination)
    setSelected(null)
    setZoom(0)
  }

  function selectResort(id: MapVenue['id']) {
    if (region !== resortLocations[id].region) setZoom(0)
    setRegion(resortLocations[id].region)
    setSelected(id)
  }

  const fallback = <div className="absolute inset-0 overflow-hidden">
    <svg aria-hidden="true" viewBox={`${left} ${top} ${width} ${height}`} className="absolute inset-0 h-full w-full">
      <path d={land[region].coastline} fillRule="evenodd" fill="#eaf0df" stroke="#a7bda0" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      {shownVenues.map(venue => {
        const [x, y] = project(region, resortLocations[venue.id].location)
        return <circle key={venue.id} cx={x} cy={y} r={(selected === venue.id ? 8 : 4.5) / scale}
          fill="#6d28d9" stroke="white" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      })}
    </svg>
    {shownAirports.map(destination => {
      const airport = airports[destination]
      const [x, y] = project(region, airport.location)
      if (x < left || x > left + width || y < top || y > top + height) return null
      return <button key={airport.code} type="button" title={airport.name} aria-label={`${airport.name} (${airport.code})`}
        onClick={() => selectRegion(destination)}
        style={{ left: `${(x - left) / width * 100}%`, top: `${(y - top) / height * 100}%` }}
        className="absolute z-10 inline-flex -translate-x-[13px] -translate-y-1/2 items-center gap-1 rounded-full bg-sky-900 py-1 pl-1.5 pr-2 text-xs font-bold text-white shadow-sm ring-2 ring-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-950">
        <PlaneIcon />{airport.code}
      </button>
    })}
    <div role="group" aria-label="Map zoom" className="absolute bottom-3 right-3 z-20 flex overflow-hidden rounded-lg border border-gray-300 bg-white text-lg font-semibold text-gray-900 shadow">
      <button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(value + 1, 4))}
        disabled={zoom === 4} className="h-10 w-10 border-r border-gray-200 hover:bg-gray-50 disabled:opacity-40">+</button>
      <button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(value - 1, 0))}
        disabled={zoom === 0} className="h-10 w-10 hover:bg-gray-50 disabled:opacity-40">−</button>
    </div>
  </div>

  return <section aria-label="Resort and airport map" className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-4" aria-label="Map region" role="group">
      {(Object.keys(regionNames) as Region[]).map(destination =>
        <button key={destination} type="button" aria-pressed={region === destination}
          onClick={() => selectRegion(destination)}
          className={`rounded-full px-3 py-1.5 text-sm font-semibold ${region === destination ? 'bg-gray-950 text-white' : 'bg-gray-100 text-gray-700'}`}>
          {regionNames[destination]}
        </button>
      )}
    </div>
    <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <div className="relative aspect-[3/2] overflow-hidden bg-sky-100">
          {googleMapsKey ? <GoogleResortMap apiKey={googleMapsKey} center={googlePosition(center)} zoom={googleZoom[region]}
            fallback={fallback} points={[
              ...shownAirports.map(destination => {
                const airport = airports[destination]
                return { id: airport.code, title: airport.name, position: googlePosition(airport.location), label: airport.code, onClick: () => selectRegion(destination) }
              }),
              ...shownVenues.map(venue => ({
                id: venue.id, title: venue.name, position: googlePosition(resortLocations[venue.id].location),
                label: '', onClick: () => selectResort(venue.id),
              })),
            ]} /> : fallback}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
          <span className="inline-flex items-center gap-1"><PlaneIcon /> Arrival airport</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-violet-700" /> Resort</span>
          {!googleMapsKey && <span>Coastlines by <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer" className="underline">Natural Earth</a></span>}
        </div>
      </div>
      <div className="border-t border-gray-200 p-4 lg:border-l lg:border-t-0">
        <h2 className="font-semibold text-gray-950">{region === 'caribbean' ? 'All resorts' : regionNames[region]}</h2>
        <ul className="mt-2 divide-y divide-gray-100">
          {shownVenues.map(venue => {
            const airport = airports[resortLocations[venue.id].region]
            return <li key={venue.id} className="py-1">
              <button type="button" aria-pressed={selected === venue.id}
                onClick={() => selectResort(venue.id)}
                className="block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-violet-50 aria-pressed:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600">
                <span className="block font-semibold text-gray-900">{venue.name}</span>
                <span className="text-xs text-gray-600">{venue.airport} from {airport.code}</span>
              </button>
              {selected === venue.id && <button type="button" onClick={() => onOpen(venue)}
                className="mb-1 ml-2 text-xs font-semibold text-violet-800 underline">View proposal details</button>}
            </li>
          })}
        </ul>
      </div>
    </div>
  </section>
}
