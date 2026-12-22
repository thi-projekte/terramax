import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useEffect, useRef } from 'react'
import { GESTEN_LOCALE, istTouchGeraet } from '../kooperativeGesten'
import { formatKm, formatMinuten, hatKoordinaten, summe, type Basis, type Etappe, type RouteAnsicht, type RouteHalt } from './route'
import { useFahrroute, type Fahrroute } from './useFahrroute'

// Tourroute (Prototyp: tourLayer/viewTour): Karte mit nummerierten Halten und Linie Basis → Halte → Basis, darunter der
// Tagesablauf mit Fahrzeit und Strecke je Etappe. Farben der Halte wie im Prototyp: erledigt grün, übersprungen gelb,
// aktueller Halt violett.

const MAPBOX_TOKEN: string | undefined = import.meta.env.VITE_MAPBOX_TOKEN
const ROUTE_SOURCE = 'tourroute'

/** Rand beim Einpassen: am Handy schmaler, sonst bliebe für die Route kaum Platz */
function randFuer(map: mapboxgl.Map): number {
  return Math.round(Math.min(48, map.getContainer().clientWidth * 0.08))
}

/** Halte, Basis und Linie ganz zeigen; die Linie kann über die Halte hinausreichen */
function einpassen(map: mapboxgl.Map, grenzen: mapboxgl.LngLatBounds | null, duration: number) {
  if (!grenzen || grenzen.isEmpty()) return
  map.fitBounds(grenzen, { padding: randFuer(map), maxZoom: 11, duration })
}

function haltKlasse(halt: RouteHalt, aktuell: boolean): string {
  if (aktuell) return 'jetzt'
  if (halt.status === 'DOKUMENTIERT') return 'erledigt'
  if (halt.status === 'UEBERSPRUNGEN') return 'uebersprungen'
  return ''
}

/** Kurzfassung für die Kopfzeile: "Basis → 5 Halte → Basis · ca. 2 h 10 min Fahrt, 143 km" */
function routeZusammenfassung(ansicht: RouteAnsicht, route: Fahrroute, mitBasis: boolean): string {
  const { km, minuten } = summe(route.etappen)
  const halte = `${ansicht.halte.length} ${ansicht.halte.length === 1 ? 'Halt' : 'Halte'}`
  const weg = mitBasis ? `Basis → ${halte} → Basis` : halte
  if (route.etappen.length === 0) return weg
  return `${weg} · ${route.strasse ? '' : 'ca. '}${formatMinuten(minuten)} Fahrt, ${formatKm(km)}`
}

export function TourRouteKarte({
  ansicht,
  basis,
  route,
}: Readonly<{ ansicht: RouteAnsicht; basis: Basis | null; route: Fahrroute }>) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markerRef = useRef<mapboxgl.Marker[]>([])
  const geladen = useRef(false)
  // Linie, die gezeichnet werden soll; die Karte übernimmt sie beim Laden, falls sie vorher feststeht
  const linieRef = useRef(route.linie)
  // Zuletzt eingepasster Ausschnitt; nach einer Größenänderung (Handy drehen, Fenster schmaler) neu einpassen
  const grenzenRef = useRef<mapboxgl.LngLatBounds | null>(null)

  // Karte einmal anlegen
  useEffect(() => {
    if (!container.current || !MAPBOX_TOKEN) return
    const map = new mapboxgl.Map({
      container: container.current,
      accessToken: MAPBOX_TOKEN,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [15.5, 48.2],
      zoom: 6.5,
      attributionControl: false,
      // Touch: ein Finger scrollt die Seite, zwei verschieben die Karte
      cooperativeGestures: istTouchGeraet(),
      locale: GESTEN_LOCALE,
    })
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(new mapboxgl.AttributionControl({ compact: true }))
    map.on('load', () => {
      map.addSource(ROUTE_SOURCE, { type: 'geojson', data: linieAlsGeoJson(linieRef.current) })
      map.addLayer({
        id: `${ROUTE_SOURCE}-unter`,
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
      })
      map.addLayer({
        id: ROUTE_SOURCE,
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#0f1c2b', 'line-width': 3.5, 'line-opacity': 0.85 },
      })
      geladen.current = true
    })
    mapRef.current = map
    let frame = 0
    const beobachter = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        map.resize()
        einpassen(map, grenzenRef.current, 0)
      })
    })
    beobachter.observe(container.current)
    return () => {
      beobachter.disconnect()
      cancelAnimationFrame(frame)
      markerRef.current.forEach((m) => m.remove())
      markerRef.current = []
      geladen.current = false
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Halte, Basis und Linie neu zeichnen, wenn sich etwas Sichtbares ändert (nicht bei jedem Rendern)
  const sichtbar = JSON.stringify([ansicht.halte, ansicht.aktuellKundeId, basis, route.linie])
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    linieRef.current = route.linie
    if (geladen.current) {
      const source = map.getSource(ROUTE_SOURCE) as mapboxgl.GeoJSONSource | undefined
      source?.setData(linieAlsGeoJson(route.linie))
    }

    markerRef.current.forEach((m) => m.remove())
    const marker: mapboxgl.Marker[] = []
    const grenzen = new mapboxgl.LngLatBounds()

    if (basis) {
      const el = document.createElement('div')
      el.className = 'route-marker basis'
      el.textContent = '⌂'
      el.title = `Basis: ${basis.name}`
      marker.push(new mapboxgl.Marker({ element: el }).setLngLat([basis.longitude, basis.latitude]).addTo(map))
      grenzen.extend([basis.longitude, basis.latitude])
    }
    ansicht.halte.forEach((halt, index) => {
      if (!hatKoordinaten(halt)) return
      const el = document.createElement('div')
      el.className = `route-marker ${haltKlasse(halt, halt.kundeId === ansicht.aktuellKundeId)}`
      el.textContent = String(index + 1)
      el.title = `${index + 1}. ${halt.name}${halt.ort ? `, ${halt.ort}` : ''}`
      if (halt.resultNote) el.title += ` · ${halt.resultNote}`
      marker.push(
        new mapboxgl.Marker({ element: el })
          .setLngLat([halt.longitude, halt.latitude])
          .setPopup(new mapboxgl.Popup({ offset: 14, closeButton: false }).setText(el.title))
          .addTo(map),
      )
      grenzen.extend([halt.longitude, halt.latitude])
    })
    route.linie.forEach((punkt) => grenzen.extend(punkt))
    markerRef.current = marker
    grenzenRef.current = grenzen
    einpassen(map, grenzen, 400)
    // sichtbar fasst ansicht, basis und route zusammen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sichtbar])

  if (!MAPBOX_TOKEN) return <p className="empty">Karte nicht verfügbar: Mapbox-Token fehlt.</p>
  return <div ref={container} className="route-karte" role="img" aria-label="Karte der Tourroute" />
}

function linieAlsGeoJson(linie: [number, number][]): GeoJSON.Feature<GeoJSON.LineString> {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: linie } }
}

const STATUS_TEXT = { DOKUMENTIERT: 'dokumentiert', UEBERSPRUNGEN: 'übersprungen', OFFEN: 'offen' } as const

function EtappenZeile({ etappe, geschaetzt }: Readonly<{ etappe: Etappe | undefined; geschaetzt: boolean }>) {
  if (!etappe) return null
  return (
    <li className="route-etappe">
      {geschaetzt ? 'ca. ' : ''}
      {formatMinuten(etappe.minuten)} · {formatKm(etappe.km)}
    </li>
  )
}

/** Tagesablauf als Zeitleiste: Basis, Etappe, Halt, Etappe, …, Basis. */
export function RoutenAblauf({
  ansicht,
  basis,
  route,
}: Readonly<{ ansicht: RouteAnsicht; basis: Basis | null; route: Fahrroute }>) {
  const etappeNach = new Map(route.etappen.map((e) => [e.nach, e]))
  const geschaetzt = !route.strasse
  const ohneKoordinaten = ansicht.halte.filter((h) => !hatKoordinaten(h)).length
  return (
    <>
      <ol className="route-ablauf">
        {basis && (
          <li className="route-punkt basis">
            <span className="route-nr">⌂</span>
            <span>
              <strong>Start: {basis.name}</strong>
            </span>
          </li>
        )}
        {ansicht.halte.map((halt, index) => {
          const aktuell = halt.kundeId === ansicht.aktuellKundeId
          return [
            <EtappenZeile key={`e${halt.kundeId}`} etappe={etappeNach.get(index)} geschaetzt={geschaetzt} />,
            <li key={halt.kundeId} className={`route-punkt ${haltKlasse(halt, aktuell)}`} aria-current={aktuell ? 'step' : undefined}>
              <span className="route-nr">{index + 1}</span>
              <span>
                <strong>{halt.name}</strong>
                {halt.ort && <> · {halt.ort}</>}
                {halt.lead && <span className="tag LEAD">Lead</span>}
                {!hatKoordinaten(halt) && <small> · ohne Koordinaten, nicht in der Route</small>}
              </span>
              {ansicht.art !== 'entwurf' && (
                <span className={`tour-status ${halt.status.toLowerCase()}`}>{aktuell ? 'aktuell' : STATUS_TEXT[halt.status]}</span>
              )}
            </li>,
          ]
        })}
        {basis && ansicht.halte.length > 0 && (
          <>
            <EtappenZeile etappe={etappeNach.get(-1)} geschaetzt={geschaetzt} />
            <li className="route-punkt basis">
              <span className="route-nr">⌂</span>
              <span>
                <strong>Rückkehr: {basis.name}</strong>
              </span>
            </li>
          </>
        )}
      </ol>
      <p className="route-quelle">
        {route.strasse
          ? 'Fahrzeiten und Strecken: Straßenroute (Mapbox).'
          : 'Fahrzeiten geschätzt aus der Luftlinie (+30 % Umweg, 60 km/h).'}
        {!basis && ' Händlerstandort unbekannt: Route ohne Start und Rückkehr.'}
        {ohneKoordinaten > 0 && ` ${ohneKoordinaten} Halt(e) ohne Koordinaten.`}
      </p>
    </>
  )
}

/** Karte und Ablauf zusammen, mit eigener Routenberechnung (für die rechte Spalte der Tour-Ansicht). */
export function TourRoute({
  ansicht,
  basis,
}: Readonly<{ ansicht: RouteAnsicht; basis: Basis | null }>) {
  const route = useFahrroute(basis, ansicht.halte)
  return (
    <div className="route">
      <p className="route-sub">{routeZusammenfassung(ansicht, route, basis != null)}</p>
      <TourRouteKarte ansicht={ansicht} basis={basis} route={route} />
      <RoutenAblauf ansicht={ansicht} basis={basis} route={route} />
    </div>
  )
}
