import { readMapDeepLink } from './kartenmenue/mapDeepLink'
import { getCropAnalysis } from './cropAnalysisState'
import { appendCropPotential } from './cropPotentialPopup'
import { loadRegionalAgriculture } from './regionalPotential'
import RegionalAnalysis from './RegionalAnalysis'
import { resetRegionalAnalysis } from './regionalAnalysisReset'
import { isMarketGridPopupActive } from './cellPopupMode'
import { getClickablePointAt } from './pointPriority'
import { addRegionalDetailsButton } from './regionalPopup'
import { useContext, useEffect, useRef, useState } from 'react'
import { AssistantMarketMapContext } from './assistant/assistantMarketMapContext'
import { useAssistantMarketMarkers } from './assistant/useAssistantMarketMarkers'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import './mapFullscreen.css'
import { GESTEN_LOCALE, istTouchGeraet } from './kooperativeGesten'
import {
  getLocationAt,
  loadLocationLayers,
  type LocationCategory,
  type LocationLoadResult
} from './locationLayer'
import { addTerritoryLayers } from './territoryLayers'
import { addCustomerLayers } from './customerLayers'
import { addCustomerPopups } from './customerPopups'
import { addLeadLayer, refreshLeadLayer } from './leadLayer'
import type { KartenWerkzeug } from './karte/kartenWerkzeug'
import { istKartenHash, type Mode } from './shell/navigation'
import { useShell } from './shell/shellContext'
import { fetchLocations } from './locationLayer'
import { addWhiteSpotLayers } from './whiteSpotLayers'
import { addCellColourLayer } from './cellColourLayer'
import RecommendationList from './RecommendationList'
import type { Recommendation } from './recommendationData'
import { cellToLatLng } from 'h3-js'
import { fetchGeoCells } from './geoLayer'
import { DATENQUELLEN, ohneWert, type Datenquelle } from './konfidenz/datenquellen'
import { konfidenzElement } from './konfidenz/konfidenzElement'
import { Konfidenz } from './konfidenz/Konfidenz'
import { FOKUS_ZOOM, fliegeZuKunde, kundenPopup, type KartenFokus } from './kartenFokus'

type LocationState = { status: 'loading' } | LocationLoadResult
import type { Feature, FeatureCollection, Polygon, MultiPolygon, Point } from 'geojson'
import { getIsochrone } from './IsochroneLayer'
import { COVERAGE_COLORS } from './coverageStyle'
import Kartenmenue, { type FahrzeitBinding, type KameraSteuerung } from './kartenmenue/Kartenmenue'
import { hasRole, ROLES } from './roles'
import type { LayerHints } from './kartenmenue/EbenenBereich'
import { LAYER_CATALOG } from './kartenmenue/layerCatalog'
import { MARKET_GRID_COLORS } from './marketGridStyle'
import {
  OESTERREICH,
  introGesehen,
  kameraVon,
  loadKamera,
  merkeIntro,
  merkeKamera,
  startKamera,
  startetBeiFokus,
  type StartPlan
} from './kartenmenue/kamera'

// Ticket #19: Fahrzeitabdeckung – die Koordinaten liegen in [Längengrad, Breitengrad] vor.
type SiteProperties = { id: string; name: string }
type SiteCollection = FeatureCollection<Point, SiteProperties>
type AreaGeometry = Polygon | MultiPolygon
type AreaCollection = FeatureCollection<AreaGeometry>
type CoverageStatus = {
  text: string
  outsideCells: number | null
  outsideCropHectares: number | null
  outsideCustomers: number | null
}

// #20: Quellen der Fahrzeitauswertung; die Testkunden nur, wenn sie geladen wurden
function coverageSources(status: CoverageStatus): Datenquelle[] {
  return [
    DATENQUELLEN.mapboxFahrzeit,
    DATENQUELLEN.johnDeereStandorte,
    DATENQUELLEN.invekosGesamt,
    ...(status.outsideCustomers === null ? [] : [DATENQUELLEN.crmTestkunden])
  ]
}

function insideRing(point: number[], ring: number[][]): boolean {
  let inside = false
  const x = point[0]
  const y = point[1]
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    if ((a[1] > y) !== (b[1] > y) &&
        x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside
    }
  }
  return inside
}

function insidePolygon(point: number[], rings: number[][][]): boolean {
  return rings.length > 0 && insideRing(point, rings[0]) &&
    !rings.slice(1).some((hole) => insideRing(point, hole))
}

function insideArea(point: number[], geometry: AreaGeometry): boolean {
  return geometry.type === 'Polygon'
    ? insidePolygon(point, geometry.coordinates)
    : geometry.coordinates.some((polygon) => insidePolygon(point, polygon))
}

function covered(point: number[], areas: AreaCollection): boolean {
  return areas.features.some((f) => insideArea(point, f.geometry))
}

// Für den MVP wird jede H3-Zelle anhand ihres Mittelpunkts klassifiziert.
// Das ist eine Näherung, keine exakte Verschneidung entlang einer Fahrzeitgrenze.
function cellCenter(feature: Feature<Polygon>): number[] {
  const ring = feature.geometry.coordinates[0]
  const points = ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring
  return [
    points.reduce((sum, p) => sum + p[0], 0) / points.length,
    points.reduce((sum, p) => sum + p[1], 0) / points.length
  ]
}

function combineAreas(collections: AreaCollection[]): AreaCollection {
  return {
    type: 'FeatureCollection',
    features: collections.flatMap((collection) => collection.features)
  }
}

function styleLayerSource(map: mapboxgl.Map, sourceName: string, data: FeatureCollection) {
  const source = map.getSource(sourceName) as mapboxgl.GeoJSONSource | undefined
  if (source) source.setData(data)
  else map.addSource(sourceName, { type: 'geojson', data })
}

// Die Geschäftslogik für Ticket #19 liegt außerhalb der React-/Mapbox-Callbacks.
// So bleibt die Schachtelung der Funktionen gering und die Karte unverändert.
type CoverageContext = {
  map: mapboxgl.Map
  token: string
  features: Feature<Polygon>[]
  isDisposed: () => boolean
  isSimulationMode: () => boolean
  stopSimulation: () => void
  setStatus: (status: CoverageStatus | ((current: CoverageStatus) => CoverageStatus)) => void
  setRecommendations: (items: Recommendation[]) => void
  setCandidateLocation: (location: string) => void
  replaceMarker: (lng: number, lat: number) => void
}

function classifyCoverage(
  context: CoverageContext,
  areas: AreaCollection,
  customers: FeatureCollection<Point> | null,
  simulated: boolean
): void {
  const { map, features, setStatus } = context
  const outside = features.filter((feature) => !covered(cellCenter(feature), areas))
  const outsideKnownHectares = outside.reduce((sum, feature) =>
    sum + (typeof feature.properties?.acker_ha === 'number'
      ? feature.properties.acker_ha : 0), 0)

  const outsideCustomers = customers
    ? customers.features.filter((customer) =>
      customer.geometry?.type === 'Point' &&
      !covered(customer.geometry.coordinates, areas)).length
    : null

  if (customers) {
    const annotatedCustomers: FeatureCollection<Point> = {
      type: 'FeatureCollection',
      features: customers.features.map((customer) => ({
        ...customer,
        properties: {
          ...customer.properties,
          outside: !covered(customer.geometry.coordinates, areas)
        }
      }))
    }
    styleLayerSource(map, 'ticket19-customers', annotatedCustomers)
  }

  styleLayerSource(map, 'ticket19-gaps', {
    type: 'FeatureCollection', features: outside
  })
  if (!map.getLayer('ticket19-gap-fill')) {
    map.addLayer({
      id: 'ticket19-gap-fill', type: 'fill', source: 'ticket19-gaps',
      paint: { 'fill-color': COVERAGE_COLORS.gap, 'fill-opacity': 0.23 }
    }, 'h3-lines')
  }
  setStatus({
    text: simulated ? 'Mit neuem Teststandort' : 'Bestehende Standorte',
    outsideCells: outside.length,
    outsideCropHectares: outsideKnownHectares,
    outsideCustomers
  })
}

async function simulateLocation(
  event: mapboxgl.MapMouseEvent,
  context: CoverageContext,
  originalAreas: AreaCollection,
  customers: FeatureCollection<Point> | null
): Promise<void> {
  if (!context.isSimulationMode()) return
  const { lng, lat } = event.lngLat
  context.stopSimulation()
  context.setStatus((current) => ({
    ...current, text: 'Neuer Standort: Fahrzeit wird berechnet …'
  }))
  try {
    const candidateArea = await getIsochrone(lng, lat, context.token)
    if (context.isDisposed()) return
    context.replaceMarker(lng, lat)
    const combined = combineAreas([originalAreas, candidateArea])
    styleLayerSource(context.map, 'ticket19-areas', combined)
    classifyCoverage(context, combined, customers, true)
    context.setCandidateLocation(`${lat.toFixed(4)}, ${lng.toFixed(4)}`)
  } catch (error) {
    if (context.isDisposed()) return
    console.error('Teststandort konnte nicht simuliert werden:', error)
    context.setStatus((current) => ({
      ...current, text: 'Simulation fehlgeschlagen – bitte erneut versuchen'
    }))
  }
}

async function loadCoverage(context: CoverageContext): Promise<void> {
  const { map, token, isDisposed, isSimulationMode, setStatus } = context
  try {
    const locations = await fetchLocations()

    console.log('Location-Service: Standorte insgesamt:', locations.features.length)
    console.log('John-Deere-Standorte:', locations.features.filter(
        (feature) => feature.properties?.category === 'john_deere'
    ).length)

const sites: SiteCollection = {
  type: 'FeatureCollection',
  features: locations.features
    .filter(
      (feature) =>
        feature.properties?.category === 'john_deere' &&
        feature.geometry?.type === 'Point' &&
        feature.geometry.coordinates.length >= 2
    )
    .map((feature, index) => ({
      type: 'Feature' as const,
      geometry: feature.geometry,
      properties: {
  ...feature.properties,
  id: String(feature.properties?.id ?? index),
  name: String(feature.properties?.name ?? 'John Deere Standort')
}
    }))
}
    if (!sites.features.length) throw new Error('Keine Teststandorte vorhanden')

    const validSites = sites.features.filter((site) =>
      site.geometry?.type === 'Point' &&
      site.geometry.coordinates.length >= 2
    )
    if (validSites.length !== sites.features.length) {
      throw new Error('Ein Standort hat keine gültigen Koordinaten')
    }

    // Alle Standorte müssen geladen werden, sonst wäre die Lücke zu groß.
    const originalAreas = combineAreas(await Promise.all(
      validSites.map((site) => getIsochrone(
        site.geometry.coordinates[0],
        site.geometry.coordinates[1],
        token
      ))
    ))
    if (isDisposed()) return
    const isochroneCells = new Set<string>()
    for (const feature of context.features) {
      if (covered(cellCenter(feature), originalAreas)) {
        isochroneCells.add(String(feature.properties?.h3Index ?? ''))
      }
    }
      await addCellColourLayer(
        context.map,
        context.features,
        isochroneCells,
        highlightsResult => context.setRecommendations(
          highlightsResult.map((h, index) => ({
          rank: index + 1,
          h3Index: h.h3Index,
          hectares: h.hectares,
          points: h.potentialPoints,
          weighted: h.weightedPotential,
          distanceKm: h.distanceKm,
          lat: cellToLatLng(h.h3Index)[0],
          lng: cellToLatLng(h.h3Index)[1]
          }))
        )
      )

    styleLayerSource(map, 'ticket19-sites', {
      type: 'FeatureCollection', features: validSites
    })
    map.addLayer({
      id: 'ticket19-sites-points', type: 'circle',
      source: 'ticket19-sites',
      paint: {
        'circle-radius': 7, 'circle-color': COVERAGE_COLORS.site,
        'circle-stroke-color': '#fff', 'circle-stroke-width': 2
      }
    })
    map.on('click', 'ticket19-sites-points', (event) => {
      if (isSimulationMode()) return
      // Liegt deckungsgleich auf dem John-Deere-Standort; dessen Popup (locationLayer.ts) hat Vorrang
      if (getLocationAt(map, event.point)) return
      const name = event.features?.[0]?.properties?.name ?? 'Teststandort'
      new mapboxgl.Popup().setLngLat(event.lngLat)
        .setText(String(name)).addTo(map)
    })

    styleLayerSource(map, 'ticket19-areas', originalAreas)
    map.addLayer({
  id: 'ticket19-isochrones',
  type: 'fill',
  source: 'ticket19-areas',
  layout: { visibility: 'none' },
  paint: {
    'fill-color': COVERAGE_COLORS.zone,
    'fill-opacity': 0.20
  }
}, 'ticket19-sites-points')

    map.addLayer({
  id: 'ticket19-borders',
  type: 'line',
  source: 'ticket19-areas',
  layout: { visibility: 'none' },
  paint: {
    'line-color': COVERAGE_COLORS.border,
    'line-width': 2
  }
}, 'ticket19-sites-points')

    // Kunden nur aus vorhandenen Testdaten laden; keine Schätzwerte.
    let customers: FeatureCollection<Point> | null = null
    const customersResponse = await fetch('/kunden.geojson')
    if (customersResponse.ok) {
      customers = await customersResponse.json() as FeatureCollection<Point>
    }
    if (isDisposed()) return
    if (customers) {
      styleLayerSource(map, 'ticket19-customers', customers)
      map.addLayer({
        id: 'ticket19-customer-points', type: 'circle',
        source: 'ticket19-customers',
        paint: {
          'circle-radius': 4,
          'circle-color': ['case', ['get', 'outside'], COVERAGE_COLORS.gap, '#f59e0b'],
          'circle-stroke-color': '#fff', 'circle-stroke-width': 1
        }
      })
    }

    classifyCoverage(context, originalAreas, customers, false)
    map.on('click', (event) => {
      void simulateLocation(event, context, originalAreas, customers)
    })
  } catch (error) {
    if (isDisposed()) return
    console.error('Ticket #19:', error)
    setStatus({
      text: 'Fahrzeitzonen nicht verfügbar – API/Token prüfen',
      outsideCells: null, outsideCropHectares: null, outsideCustomers: null
    })
  }
}

// Ebenen-Zusatz im Kartenmenü: Anzahl der Standorte bzw. Ladezustand, Leads ohne Adresse
function locationHint(locations: LocationState, category: LocationCategory): string {
  if (locations.status === 'loading') return 'lädt …'
  if (locations.status === 'error') return 'nicht geladen'
  return String(locations.counts[category])
}

function layerHints(locations: LocationState, leadsOhneAdresse: number): LayerHints {
  const hints: LayerHints = {}
  if (leadsOhneAdresse > 0) hints.leads = `${leadsOhneAdresse} ohne Adresse`
  for (const def of LAYER_CATALOG) {
    if (def.locationCategory) hints[def.key] = locationHint(locations, def.locationCategory)
  }
  return hints
}

// Bereich „Fahrzeit“ im Kartenmenü (Ticket #19): Inhalt wie bisher im aufklappbaren Abschnitt
type FahrzeitProps = Readonly<{
  binding: FahrzeitBinding
  status: CoverageStatus
  simulationMode: boolean
  candidateLocation: string | null
  onToggleSimulation: () => void
}>

function FahrzeitInhalt({ binding, status, simulationMode, candidateLocation, onToggleSimulation }: FahrzeitProps) {
  return (
    <div>
      <label style={{ display: 'block', margin: '0 0 10px' }}>
        <input
          type="checkbox"
          checked={binding.zonesVisible}
          onChange={(e) => binding.setZonesVisible(e.target.checked)}
        />
        {' '}Fahrzeitzonen auf Karte anzeigen
      </label>
      <label style={{ display: 'block', margin: '0 0 10px' }}>
        <input
          type="checkbox"
          checked={binding.gapsVisible}
          onChange={(e) => binding.setGapsVisible(e.target.checked)}
        />
        {' '}Versorgungslücken (außerhalb 60 Min.) anzeigen
      </label>

      {/* Farben mit var(--km-…): im dunklen Kartenmenü dessen Sekundärschrift */}
      <p style={{ margin: '0 0 8px', color: 'var(--km-muted, #555)' }}>{status.text}</p>

      {status.outsideCells !== null && (
        <>
          <div>
            H3-Zellen außerhalb:{' '}
            <strong>{status.outsideCells}</strong>
          </div>

          <div>
            Agrarfläche in diesen Zellen:{' '}
            <strong>
              {status.outsideCropHectares?.toLocaleString(
                'de-DE',
                { maximumFractionDigits: 0 }
              ) ?? '–'}{' '}
              ha
            </strong>
          </div>

          <div>
            Kunden außerhalb:{' '}
            <strong>
              {status.outsideCustomers ?? 'Noch keine Kundendaten'}
            </strong>
          </div>

          <p style={{ fontSize: '10px', color: 'var(--km-muted, #555)' }}>
            H3-Zellen über Mittelpunkt klassifiziert (Näherung).
            Hektar beziehen sich auf sämtliche erfassten Agrarflächen.
          </p>
          <Konfidenz quellen={coverageSources(status)} />
        </>
      )}

      <button
        type="button"
        onClick={onToggleSimulation}
        style={{
          marginTop: '10px',
          padding: '10px 12px',
          width: '100%',
          backgroundColor: '#2563eb',
          color: '#ffffff',
          border: 'none',
          borderRadius: '6px',
          fontSize: '12px',
          fontWeight: 'bold',
          cursor: 'pointer'
        }}
      >
        {simulationMode
          ? 'Simulation abbrechen'
          : 'Neuen Standort auf Karte setzen'}
      </button>

      {simulationMode && (
        <p>Jetzt auf die Karte klicken.</p>
      )}

      {candidateLocation && (
        <p>Teststandort: {candidateLocation}</p>
      )}
    </div>
  )
}

type Props = Readonly<{
  /** Höhe der Karte, z. B. '520px' oder 'calc(100vh - 220px)' */
  height?: string
  /** Bereich „Fahrzeit“ (60 Min.) mit Standortsimulation im Kartenmenü anzeigen (Dealer-Sichten) */
  showCoverage?: boolean
  /** Versorgungslücken erst zeigen, wenn die Fahrzeitzonen an sind (Strategische Karte) */
  gapsOnlyWithZones?: boolean
  /** Kunde, den die Karte zeigen soll („Auf der Karte zeigen“ in der Glocke, #131) */
  fokus?: KartenFokus | null
  /** Rolle, in der die Karte gerade gezeigt wird; eine Karte für alle Rollen (#194) */
  rolle?: Mode
  /** Karte gerade zu sehen; auf den Seiten ohne Karte bleibt sie eingehängt */
  sichtbar?: boolean
  /** Bereich neben der Karte; wechselt er, endet das Vollbild, sonst läge er unsichtbar darunter */
  bereich?: string
  /** Neuer Wert: Kartenlink aus der URL noch einmal anwenden (Antwort des KI-Assistenten) */
  linkKey?: number
  /** Neuer Wert: Leads neu laden, z. B. nach der Schnellerfassung */
  leadsStand?: number
  /** Fahrzeit oder Standortsimulation aus dem Bereich „Erreichbarkeit & Standorte“, key neu je Klick */
  werkzeug?: KartenWerkzeug | null
}>

export default function AustriaMap({
  height = 'max(320px, calc(100dvh - 180px))',
  showCoverage = true,
  gapsOnlyWithZones = false,
  fokus = null,
  rolle,
  sichtbar = true,
  bereich = '',
  linkKey = 0,
  leadsStand = 0,
  werkzeug = null
}: Props) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [letzterBereich, setLetzterBereich] = useState(bereich)
  if (bereich !== letzterBereich) {
    setLetzterBereich(bereich)
    setFullscreen(false)
  }

  useEffect(() => {
    if (!fullscreen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      ) {
        setFullscreen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])
  const mapRef = useRef<mapboxgl.Map | null>(null)
  // Gespeicherte Kartenansichten (#188): nur der Dealer Principal, und nur für sich selbst
  const [eigeneAnsichten] = useState(() => hasRole(ROLES.DEALER_PRINCIPAL))
  const [kameraSteuerung] = useState<KameraSteuerung>(() => ({
    get: () => (mapRef.current ? kameraVon(mapRef.current) : null),
    fly: (ziel) => {
      mapRef.current?.flyTo({
        center: [ziel.center[0], ziel.center[1]],
        zoom: ziel.zoom,
        bearing: ziel.bearing,
        pitch: ziel.pitch,
        essential: true
      })
    }
  }))
  // Kunde aus der Glocke: Beim Intro fliegt die Karte gleich dorthin statt nach Österreich, ohne Intro startet sie
  // dort; ist die Karte schon da, fliegt sie direkt. erledigt merkt sich, welcher Klick schon angezeigt wurde.
  const fokusRef = useRef<KartenFokus | null>(fokus)
  const erledigtRef = useRef<number | null>(null)
  const flugRef = useRef<'warten' | 'fliegt' | 'fertig'>('warten')
  // Startbild (#185): Intro nur einmal je Sitzung, sonst der gemerkte Ausschnitt. Als Ref, damit der doppelte
  // Effekt im StrictMode dasselbe Startbild bekommt und das Intro nicht schon beim ersten Durchlauf verbraucht.
  const startRef = useRef<StartPlan | null>(null)
  // „Lead öffnen“ im Lead-Popup (#126): aktueller Callback per Ref, weil die Karte nur einmal geladen wird
  const { oeffneLead } = useShell()
  const oeffneLeadRef = useRef(oeffneLead)
  useEffect(() => {
    oeffneLeadRef.current = oeffneLead
      ? (customerId) => {
          setFullscreen(false)
          oeffneLead(customerId)
        }
      : undefined
  }, [oeffneLead])
  const [leadsOhneAdresse, setLeadsOhneAdresse] = useState(0)
  // Karte für das Kartenmenü (#185); als State, damit das Menü sie bekommt, sobald sie erzeugt ist
  const [mapInstance, setMapInstance] = useState<mapboxgl.Map | null>(null)
  const marketSelection = useContext(AssistantMarketMapContext)
  const marketSelectionRef = useRef(marketSelection)
  useEffect(() => {
    marketSelectionRef.current = marketSelection
  }, [marketSelection])
  const [geladen, setGeladen] = useState(false)
  useAssistantMarketMarkers(mapInstance, marketSelection, geladen)

  // #184: Mapbox an Änderungen der Containergröße anpassen.
  useEffect(() => {
    const container = mapContainer.current
    if (!container || !mapInstance) return

    // Ausgeblendet ist der Container 0 × 0: dann die Größe behalten, damit der Ausschnitt gleich bleibt (#194)
    const observer = new ResizeObserver(() => {
      if (container.clientWidth > 0) mapInstance.resize()
    })
    observer.observe(container)

    return () => observer.disconnect()
  }, [mapInstance])

  // Im Vollbild gibt es keine Seite zum Scrollen: dort verschiebt wieder ein Finger die Karte
  useEffect(() => {
    mapInstance?.setCooperativeGestures(istTouchGeraet() && !fullscreen)
  }, [mapInstance, fullscreen])

  const [locations, setLocations] = useState<LocationState>({
    status: 'loading'
  })

  const [cropName, setCropName] = useState<string | undefined>(undefined)
  const [recommendations, setRecommendations] = useState<Recommendation[] | null>(null)
    useEffect(() => {
    const started = performance.now()

    const timer = window.setInterval(() => {
      const map = mapRef.current
      // ausgeblendet nichts animieren
      if (!mapContainer.current?.clientWidth || !map?.getLayer('cell-colours-fill')) return

      const active =
        map.getLayer('white-spots-fill') &&
        map.getLayoutProperty(
          'white-spots-fill', 'visibility'
        ) !== 'none'

      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches

      const opacity = reducedMotion ? 1 :
        0.1 + 0.9 *
        (Math.sin((performance.now() - started) / 300) + 1) / 2

      map.setPaintProperty(
        'cell-colours-fill',
        'fill-color',
        '#000000'
      )

      map.setPaintProperty(
        'cell-colours-fill',
        'fill-opacity',
        active
          ? ['case', ['>', ['get', 'opacity'], 0], opacity, 0]
          : 0
      )
    }, 60)

    return () => window.clearInterval(timer)
  }, [])

  const selectRecommendation = (item: Recommendation) => {
        const map = mapRef.current
        if (!map) return

        for (const id of ['cell-colours-fill']) {
            if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible')
        }

        map.flyTo({ center: [item.lng, item.lat], zoom: 8, essential: true })

        map.once('moveend', () => {
            const box = document.createElement('div')
            box.style.cssText =
              'width:270px;max-width:100%;padding:10px;' +
              'box-sizing:border-box;color:#172033;' +
              'font-family:inherit;text-align:left'

            const format = (n: number) =>
              n.toLocaleString('de-DE', {
                maximumFractionDigits: 1
              })

            const badge = document.createElement('div')
            badge.textContent = '★ Empfehlung #' + item.rank
            badge.style.cssText =
              'display:inline-block;background:#fef3c7;' +
              'color:#854d0e;padding:6px 10px;' +
              'border-radius:7px;font-size:12px;' +
              'font-weight:700;margin-bottom:16px'

            box.append(badge)

            const hero = document.createElement('div')
            hero.style.cssText =
              'display:flex;align-items:center;gap:14px;' +
              'margin-bottom:16px'

            const points = Math.max(0, Math.min(100, item.points))

            const color =
              points >= 80 ? '#7028a0' :
              points >= 60 ? '#b83280' :
              points >= 40 ? '#e76f51' :
              points >= 20 ? '#f6ad55' : '#d4ad50'

            const ring = document.createElement('div')
            ring.style.cssText =
              'width:100px;height:100px;border-radius:50%;' +
              'display:grid;place-items:center;flex-shrink:0;' +
              'background:conic-gradient(' + color + ' ' +
              points + '%,#e5e7eb 0)'

            const inner = document.createElement('div')
            inner.style.cssText =
              'width:82px;height:82px;background:white;' +
              'border-radius:50%;display:flex;' +
              'flex-direction:column;align-items:center;' +
              'justify-content:center'

            const amount = document.createElement('strong')
            amount.textContent = format(points)
            amount.style.cssText =
              'font-size:26px;line-height:1.2;color:' + color

            const scale = document.createElement('small')
            scale.textContent = 'von 100'
            scale.style.color = '#64748b'

            inner.append(amount, scale)
            ring.append(inner)

            const text = document.createElement('div')
            const heading = document.createElement('strong')

            heading.textContent =
              points >= 80 ? 'Sehr hohes Vertriebspotenzial' :
              points >= 60 ? 'Hohes Vertriebspotenzial' :
              points >= 40 ? 'Mittleres Vertriebspotenzial' :
              'Geringes Vertriebspotenzial'

            heading.style.cssText =
              'display:block;font-size:15px;line-height:1.4'

            const sub = document.createElement('p')
            sub.textContent = getCropAnalysis(map)
              ? 'Kulturbezogene Empfehlung: ' +
                getCropAnalysis(map)!.name
              : 'Priorisierte Vertriebsregion'
            sub.style.cssText =
              'font-size:11px;color:#64748b;margin:6px 0'

            text.append(heading, sub)
            hero.append(ring, text)
            box.append(hero)

            const metrics = document.createElement('div')
            metrics.style.cssText =
              'display:grid;grid-template-columns:1fr 1fr;' +
              'gap:9px;padding-top:12px;' +
              'border-top:1px solid #e5e7eb'

            function metric(label: string, value: string) {
              const card = document.createElement('div')
              card.style.cssText =
                'background:#f8fafc;border:1px solid #e2e8f0;' +
                'border-radius:8px;padding:10px'

              const caption = document.createElement('div')
              caption.textContent = label
              caption.style.cssText =
                'font-size:11px;color:#64748b;margin-bottom:4px'

              const val = document.createElement('strong')
              val.textContent = value
              val.style.fontSize = '17px'

              card.append(caption, val)
              metrics.append(card)
            }

            metric(
              getCropAnalysis(map)
                ? getCropAnalysis(map)!.name + ' – Fläche'
                : 'Agrarfläche',
              Math.round(item.hectares).toLocaleString('de-DE') + ' ha'
            )

            metric('Nächster JD-Händler',
              item.distanceKm === null
                ? 'Unbekannt'
                : Math.round(item.distanceKm) + ' km')

            box.append(metrics)

            const confidence = document.createElement('p')
            confidence.textContent =
              'Konfidenz: niedrig · Modell- und Testdaten'
            confidence.style.cssText =
              'font-size:11px;color:#64748b;margin:12px 0 4px'

            box.append(confidence)

            appendCropPotential(box, map, item.h3Index)
            addRegionalDetailsButton(box, item.h3Index, { entfernungKm: item.distanceKm })
            new mapboxgl.Popup({ closeButton: true, maxWidth: '340px' })
                .setLngLat([item.lng, item.lat])
                .setDOMContent(box)
                .addTo(map)
        })
    }
  const simulationModeRef = useRef(false)
  const [simulationMode, setSimulationMode] = useState(false)
  const [coverageStatus, setCoverageStatus] = useState<CoverageStatus>({
    text: 'Fahrzeitzonen werden geladen …',
    outsideCells: null,
    outsideCropHectares: null,
    outsideCustomers: null
  })
  const [candidateLocation, setCandidateLocation] = useState<string | null>(null)

  useEffect(() => {
    if (!mapContainer.current) return

    const token = import.meta.env.VITE_MAPBOX_TOKEN

    if (!token) {
      console.error('Mapbox-Token fehlt')
      return
    }

    let disposed = false
    let animationTimer: ReturnType<typeof setTimeout> | undefined
    let marker: mapboxgl.Marker | undefined
    let unbindKamera: (() => void) | undefined

    const deepLink = istKartenHash(window.location.hash)
      ? readMapDeepLink(window.location.search)
      : null

    const linkedKamera = deepLink?.status === 'valid'
      ? deepLink.config.kamera
      : null

    startRef.current ??= marketSelectionRef.current
      ? { kamera: OESTERREICH, intro: false }
      : linkedKamera
        ? { kamera: linkedKamera, intro: false }
        : startKamera(fokusRef.current, loadKamera(), introGesehen())
    const start = startRef.current
    if (start.intro) merkeIntro()

    // Beim Intro zuerst die gesamte Erdkugel, sonst gleich der gemerkte Ausschnitt
    const map = new mapboxgl.Map({
      container: mapContainer.current,
      accessToken: token,
      style: 'mapbox://styles/mapbox/satellite-streets-v12',
      projection: 'globe',
      center: [...start.kamera.center],
      zoom: start.kamera.zoom,
      pitch: start.kamera.pitch,
      bearing: start.kamera.bearing,
      antialias: true,
      // Touch: ein Finger scrollt die Seite, zwei verschieben die Karte (im Vollbild wieder aus, siehe unten)
      cooperativeGestures: istTouchGeraet(),
      locale: GESTEN_LOCALE,
      // ODbL verlangt die Nennung; steht so immer sichtbar in der Attribution
      customAttribution: 'Datenquellen: OpenStreetMap-Mitwirkende (ODbL), Firmenwebseiten'
    })

    mapRef.current = map
    setMapInstance(map)
    // Ohne Intro gleich mitschreiben, beim Intro erst nach dem Flug (sonst würde der Globus gemerkt)
    if (!start.intro) unbindKamera = merkeKamera(map)

    map.on('cropanalysischange', () => {
      setCropName(getCropAnalysis(map)?.name)
    })
    map.addControl(new mapboxgl.NavigationControl(), 'top-right')

        map.on('load', async () => {
      if (!disposed) setGeladen(true)
      try {
        // H3-Raster und Agrardaten direkt vom Geo-Service laden
        const [grid, regional] = await Promise.all([
          fetchGeoCells(),
          loadRegionalAgriculture()
        ])

        if (disposed) return

        const hectares = new Map<string, number>()

        const features: Feature<Polygon>[] = grid.features.map(
          (feature) => {
            const { h3Index } = feature.properties

            const hektar = regional.farmland.get(h3Index)

            if (hektar !== undefined) {
              hectares.set(h3Index, hektar)
            }

            let geometry: Polygon

            if (feature.geometry.type === 'MultiPolygon') {
              if (feature.geometry.coordinates.length !== 1) {
                throw new Error(
                  `Unerwartete Geometrie für H3-Zelle ${h3Index}`
                )
              }

              geometry = {
                type: 'Polygon',
                coordinates: feature.geometry.coordinates[0]
              }
            } else {
              geometry = feature.geometry
            }

            return {
              type: 'Feature',
              geometry,
              properties: {
                ...feature.properties,
                h3Index,
                acker_ha: hektar ?? null,
                status:
                  hektar === undefined ? 'unbekannt' : 'vorläufig',
                marketPotential: regional.scores.get(h3Index) ?? null,
                color: regional.scores.has(h3Index)
                  ? MARKET_GRID_COLORS.scale[
                      Math.min(4, Math.floor(regional.scores.get(h3Index)! / 20))
                    ]
                  : MARKET_GRID_COLORS.unknown
              }
            }
          }
        )

        map.addSource('h3-grid', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features
          }
        })

        // H3-Sechsecke zunächst unsichtbar halten (Opacity, für das Einblenden nach dem Flug). Ein- und
        // ausgeschaltet werden sie über den Schalter „Marktraster“ im Kartenmenü (layout visibility, applyLayers.ts).
        map.addLayer({
          id: 'h3-fill',
          type: 'fill',
          source: 'h3-grid',
          paint: {
            'fill-color': ['get', 'color'],
            'fill-opacity': 0,
            'fill-opacity-transition': {
              duration: 1200,
              delay: 0
            }
          }
        })

        map.addLayer({
          id: 'h3-lines',
          type: 'line',
          source: 'h3-grid',
          paint: {
            'line-color': MARKET_GRID_COLORS.line,
            'line-width': 0.6,
            'line-opacity': 0,
            'line-opacity-transition': {
              duration: 1200,
              delay: 0
            }
          }
        })

        // Pop-up mit echten Hektarwerten
        map.on('click', 'h3-fill', (event) => {
          if (simulationModeRef.current) return
          // Marktraster aus oder Marktlücken eingeblendet (dann antwortet das Zellstatus-Popup): kein Hektar-Popup
          if (!isMarketGridPopupActive(map)) return
          const cell = event.features?.[0]
          if (!cell) return
          // Kunde, Lead oder Standort an dieser Stelle hat Vorrang und öffnet sein eigenes Popup
          if (getClickablePointAt(map, event.point)) return

          const h3Index = String(
            cell.properties?.h3Index ?? 'unbekannt'
          )

          const value = cell.properties?.acker_ha

          const hektar =
            typeof value === 'number' &&
            Number.isFinite(value)
              ? value
              : null

          const popup = document.createElement('div')
          popup.style.cssText =
            'color:#222;padding:6px;text-align:center;min-width:180px'

          const title = document.createElement('strong')
          title.textContent = 'H3-Zelle – Resolution 6'

          const id = document.createElement('p')
          id.textContent = `ID: ${h3Index}`

          const area = document.createElement('p')
          area.textContent =
            hektar === null
              ? 'Agrarfläche: unbekannt'
              : `Agrarfläche: ${hektar.toLocaleString(
                  'de-DE',
                  {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  }
                )} ha`

          // #20: Datenquelle und Konfidenzstufe, ohne Flächenwert „unbekannt“
          const source = konfidenzElement([
            hektar === null
              ? ohneWert(DATENQUELLEN.invekosGesamt, 'Für diese Zelle liegt kein Flächenwert vor')
              : DATENQUELLEN.invekosGesamt
          ])

          const potential = document.createElement('p')
          const score = cell.properties?.marketPotential
          potential.textContent =
            typeof score === 'number'
              ? `Marktpotenzial: ${score.toFixed(1)} / 100`
              : 'Marktpotenzial: unbekannt'

          popup.append(title, id, area, potential, source)
          appendCropPotential(popup, map, h3Index)
           addRegionalDetailsButton(popup, h3Index)

          new mapboxgl.Popup({
            closeButton: true,
            maxWidth: '300px'
          })
            .setLngLat(event.lngLat)
            .setDOMContent(popup)
            .addTo(map)
        })

        map.on('mouseenter', 'h3-fill', () => {
          map.getCanvas().style.cursor = 'pointer'
        })

        map.on('mouseleave', 'h3-fill', () => {
          map.getCanvas().style.cursor = ''
        })


        // Ticket #19: Die Fahrzeitlogik ist für die Wartbarkeit ausgelagert.
        void loadCoverage({
          map,
          token,
          features,
          isDisposed: () => disposed,
          isSimulationMode: () => simulationModeRef.current,
          stopSimulation: () => {
            simulationModeRef.current = false
            setSimulationMode(false)
          },
          setStatus: setCoverageStatus,
          setRecommendations,
          setCandidateLocation,
          replaceMarker: (lng, lat) => {
            marker?.remove()
            marker = new mapboxgl.Marker({ color: '#e11d48' })
              .setLngLat([lng, lat]).addTo(map)
          }
        })

        console.log(
          `H3-Raster geladen: ${features.length} Zellen`
        )
        console.log(
          `Zellen mit Agrardaten: ${hectares.size}`
        )
      } catch (error) {
        if (!disposed) {
          console.error('Fehler beim Laden der Daten:', error)
        }
      }

      // Nach dem Kameraflug die H3-Daten weich einblenden
      const showH3Grid = () => {
        if (disposed || !map.getLayer('h3-fill')) return

        map.setPaintProperty('h3-fill', 'fill-opacity', 0.85)
        map.setPaintProperty('h3-lines', 'line-opacity', 1)
      }

      // Intro: Kameraflug vom Globus nach Österreich, oder direkt zum Kunden aus der Glocke
      const startFlight = () => {
        if (disposed) return

        // Der KI-Assistent war schneller: sein Ausschnitt gilt, das Intro entfällt
        if (marketSelectionRef.current) {
          unbindKamera = merkeKamera(map)
          startDirect()
          return
        }

        const ziel = fokusRef.current
        if (ziel) erledigtRef.current = ziel.key
        flugRef.current = 'fliegt'
        map.once('moveend', () => {
          showH3Grid()
          flugRef.current = 'fertig'
          if (disposed) return
          unbindKamera = merkeKamera(map)
          if (ziel) kundenPopup(map, ziel)
        })

        map.flyTo({
          center: ziel ? [ziel.longitude, ziel.latitude] : [...OESTERREICH.center],
          zoom: ziel ? FOKUS_ZOOM : OESTERREICH.zoom,
          pitch: 0,
          bearing: 0,
          duration: 6000,
          curve: 1.5,
          essential: true
        })
      }

      // Ohne Intro: Raster gleich zeigen; ein Fokus aus der Glocke bekommt sein Popup bzw. seinen Flug
      const startDirect = () => {
        showH3Grid()
        flugRef.current = 'fertig'
        const ziel = fokusRef.current
        if (!ziel) return
        erledigtRef.current = ziel.key
        if (startetBeiFokus(start, ziel)) kundenPopup(map, ziel)
        else fliegeZuKunde(map, ziel)
      }

      // Der Start hängt nicht an den Geodaten: auch ohne Geo-Service fliegt das Intro und der Ausschnitt wird gemerkt
      if (start.intro) {
        // Die Erdkugel zuerst kurz sichtbar lassen
        if (!disposed) animationTimer = setTimeout(startFlight, 1500)
      } else if (!disposed) {
        startDirect()
      }

      // Eigene Ebenen (Dealer Principal) vor den Standorten laden, damit die Standorte oben liegen
      await addTerritoryLayers(map)
      await addWhiteSpotLayers(map)
      await addCustomerLayers(map)
      addCustomerPopups(map)
      // Leads (#126) parallel zu den Standorten laden (die Standorte warten nicht auf /leads);
      // sie kommen über Kunden und Zellen, unter die Standorte (siehe leadLayer.ts)
      void addLeadLayer(map, {
        getOeffneLead: () => oeffneLeadRef.current,
        isDisposed: () => disposed
      }).then((leadLayer) => {
        if (!disposed) setLeadsOhneAdresse(leadLayer.ohneKoordinaten)
      })
      // Standorte nach dem H3-Raster laden, damit sie darüber liegen.
      // Ein Fehler hier betrifft nur die Standorte, nicht die übrige Karte
        await loadLocationLayers(map, () => disposed, setLocations)
    })

    return () => {
      disposed = true
      if (animationTimer) clearTimeout(animationTimer)
      unbindKamera?.()
      mapRef.current = null
      setMapInstance(null)
      setGeladen(false)
      marker?.remove()
      map.remove()
    }
  }, [])

  // Karte ins Bild holen, sie liegt unter den Reitern
  useEffect(() => {
    if (fokus) mapContainer.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [fokus])

  // „Auf der Karte zeigen“, wenn die Karte schon da ist (sonst nimmt der Einstiegsflug das Ziel mit)
  useEffect(() => {
    fokusRef.current = fokus
    const map = mapRef.current
    if (!fokus || !map || erledigtRef.current === fokus.key || flugRef.current === 'warten') return
    erledigtRef.current = fokus.key
    if (flugRef.current === 'fliegt') {
      map.once('moveend', () => fliegeZuKunde(map, fokus))
    } else {
      fliegeZuKunde(map, fokus)
    }
  }, [fokus])

  // Karte sichtbar gemacht, Bereich gewechselt oder Lead erfasst: Leads auf den neuesten Stand bringen (#194)
  useEffect(() => {
    if (!mapInstance || !sichtbar) return
    let veraltet = false
    void refreshLeadLayer(mapInstance, () => veraltet).then((ergebnis) => {
      if (ergebnis && !veraltet) setLeadsOhneAdresse(ergebnis.ohneKoordinaten)
    })
    return () => {
      veraltet = true
    }
  }, [mapInstance, sichtbar, bereich, leadsStand])

  // Standortsimulation ist ein Werkzeug auf der Karte (#194); ohne Fahrzeitbereich (Vertrieb) endet sie
  const [letztesWerkzeug, setLetztesWerkzeug] = useState(werkzeug)
  if (werkzeug !== letztesWerkzeug) {
    setLetztesWerkzeug(werkzeug)
    setSimulationMode(werkzeug?.art === 'simulation')
  }
  if (!showCoverage && simulationMode) setSimulationMode(false)
  useEffect(() => {
    simulationModeRef.current = simulationMode
  }, [simulationMode])
  useEffect(() => {
    if (werkzeug) mapContainer.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [werkzeug])

  return (
    <div className={`km-host${fullscreen ? ' map-fullscreen' : ''}`}>
      <button
        type="button"
        className="map-fullscreen-toggle"
        aria-label={fullscreen ? 'Vollbild verlassen' : 'Karte im Vollbild anzeigen'}
        aria-pressed={fullscreen}
        title={fullscreen ? 'Vollbild verlassen (Esc)' : 'Vollbild'}
        onClick={() => setFullscreen(value => !value)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {fullscreen
            ? <path d="M4 9h5V4 M20 9h-5V4 M4 15h5v5 M20 15h-5v5" />
            : <path d="M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5" />}
        </svg>
      </button>
      <div
        ref={mapContainer}
        className="terramax-map-canvas"
        style={{
          width: '100%',
          height,
          background: '#101827'
        }}
      />

      <Kartenmenue
        map={mapInstance}
        fokus={fokus}
        eigeneAnsichten={eigeneAnsichten}
        kamera={kameraSteuerung}
        gapsOnlyWithZones={gapsOnlyWithZones}
        rolle={rolle}
        sichtbar={sichtbar}
        linkKey={linkKey}
        fahrzeitKey={werkzeug?.key}
        hints={layerHints(locations, leadsOhneAdresse)}
        onResetAnalysis={() => {
          if (mapRef.current) resetRegionalAnalysis(mapRef.current)
        }}
        analyse={(binding) => (
          <RegionalAnalysis
            key={binding.resetKey}
            mapRef={mapRef}
            embedded
            initialAnalysis={binding.initialAnalysis}
            onAnalysisChange={binding.onAnalysisChange}
          />
        )}
        empfehlungen={
          <RecommendationList
            embedded
            items={recommendations}
            onSelect={selectRecommendation}
            cropName={cropName}
          />
        }
        fahrzeit={showCoverage ? (binding) => (
          <FahrzeitInhalt
            binding={binding}
            status={coverageStatus}
            simulationMode={simulationMode}
            candidateLocation={candidateLocation}
            onToggleSimulation={() => {
              simulationModeRef.current = !simulationModeRef.current
              setSimulationMode(simulationModeRef.current)
              // Die Simulation berechnet die Lücken neu; sie sollen dann auch zu sehen sein
              if (simulationModeRef.current) binding.setGapsVisible(true)
            }}
          />
        ) : undefined}
      />
    </div>
  )
}
