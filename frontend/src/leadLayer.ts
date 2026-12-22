import mapboxgl from 'mapbox-gl'
import type { ExpressionSpecification } from 'mapbox-gl'
import { getLeads, type Lead } from './api/terramaxApi'
import { LEAD_STATUS_COLORS, leadPopupFields, leadsToFeatures } from './leadLayerData'

// Lead-Ebene der Karte (#126, Teil 1): ein Pin je Betrieb, Farbe nach Status, Popup mit „Lead öffnen“.
// Verlorene Leads liegen in einem eigenen Layer, der anfangs ausgeblendet ist.

const LEAD_LAYER_IDS = ['leads-circles', 'leads-lost-circles'] as const

export type LeadLayerOptions = Readonly<{
  /** liefert beim Klick den aktuellen Callback aus useShell(); ohne Callback kein Button */
  getOeffneLead?: () => ((customerId: number) => void) | undefined
  /** true, wenn die Karte inzwischen verworfen ist; dann wird nichts mehr hinzugefügt */
  isDisposed?: () => boolean
}>

export type LeadLayerResult = Readonly<{ ohneKoordinaten: number }>

const STATUS_COLOR: ExpressionSpecification = [
  'match',
  ['get', 'status'],
  'LEAD',
  LEAD_STATUS_COLORS.LEAD,
  'QUALIFIED',
  LEAD_STATUS_COLORS.QUALIFIED,
  LEAD_STATUS_COLORS.LOST,
]

/**
 * Erster Layer der Händlerstandorte (locations-…), falls schon vorhanden. Die Leads kommen darunter; laden die
 * Standorte erst danach, legt Mapbox sie ohnehin oben drauf. So liegen die Standort-Pins in beiden Fällen oben.
 */
function firstLocationLayerId(map: mapboxgl.Map): string | undefined {
  return map.getStyle()?.layers?.find((layer) => layer.id.startsWith('locations-'))?.id
}

function addCircleLayer(
  map: mapboxgl.Map,
  id: string,
  filter: ExpressionSpecification,
  visible: boolean,
  beforeId: string | undefined
) {
  map.addLayer(
    {
      id,
      type: 'circle',
      source: 'leads',
      filter,
      layout: { visibility: visible ? 'visible' : 'none' },
      paint: {
        'circle-radius': 6,
        'circle-color': STATUS_COLOR,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    },
    beforeId
  )
}

function popupContent(lead: Lead, onOeffnen: (() => void) | undefined): HTMLDivElement {
  const box = document.createElement('div')
  box.style.cssText = 'color:#222;padding:6px;min-width:180px;max-width:240px'

  const title = document.createElement('strong')
  title.textContent = lead.name
  box.append(title)

  for (const field of leadPopupFields(lead)) {
    const line = document.createElement('p')
    line.style.margin = '4px 0'
    line.textContent = `${field.label}: ${field.value}`
    box.append(line)
  }

  if (onOeffnen) {
    // Container mit Abstand zur letzten Zeile; Schrift wie in der App, weil .mapboxgl-map eine eigene Schrift
    // vorgibt und Buttons laut index.css die Schrift erben (font: inherit)
    const actions = document.createElement('div')
    actions.style.cssText = 'margin-top:8px;font-family:var(--font);line-height:1.45'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'btn sm primary'
    button.textContent = 'Lead öffnen'
    button.addEventListener('click', onOeffnen)
    actions.append(button)
    box.append(actions)
  }
  return box
}

function addLeadEvents(map: mapboxgl.Map, layerId: string, options: LeadLayerOptions) {
  map.on('click', layerId, (event) => {
    const feature = event.features?.[0]
    if (feature?.geometry.type !== 'Point') return
    const lead = leadsJeKarte.get(map)?.get(Number(feature.properties?.customerId))
    if (!lead) return

    const coordinates = feature.geometry.coordinates as [number, number]
    const oeffneLead = options.getOeffneLead?.()
    const popup = new mapboxgl.Popup({ closeButton: true, maxWidth: '260px' })
    const onOeffnen = oeffneLead
      ? () => {
          popup.remove()
          oeffneLead(lead.customerId)
        }
      : undefined

    popup.setLngLat(coordinates).setDOMContent(popupContent(lead, onOeffnen)).addTo(map)
  })

  map.on('mouseenter', layerId, () => {
    map.getCanvas().style.cursor = 'pointer'
  })
  map.on('mouseleave', layerId, () => {
    map.getCanvas().style.cursor = ''
  })
}

// Leads für die Popups; refreshLeadLayer tauscht sie aus
const leadsJeKarte = new WeakMap<mapboxgl.Map, ReadonlyMap<number, Lead>>()

const alsMap = (leads: readonly Lead[]) => new Map(leads.map((lead) => [lead.customerId, lead]))

/**
 * Holt die Leads neu und zeigt sie auf der bestehenden Karte (#194): Die Karte bleibt beim Wechsel der Bereiche
 * eingehängt, neue und geänderte Leads kämen sonst erst nach dem Neuladen der Seite. null, wenn die Ebene (noch) fehlt
 * oder das Laden scheitert; dann bleibt der bisherige Stand.
 */
export async function refreshLeadLayer(map: mapboxgl.Map, isDisposed: () => boolean = () => false): Promise<LeadLayerResult | null> {
  if (!map.getSource('leads')) return null
  try {
    const leads = await getLeads()
    if (isDisposed()) return null
    const { features, ohneKoordinaten } = leadsToFeatures(leads)
    const source = map.getSource('leads') as mapboxgl.GeoJSONSource | undefined
    source?.setData({ type: 'FeatureCollection', features })
    leadsJeKarte.set(map, alsMap(leads))
    return { ohneKoordinaten }
  } catch (error) {
    console.error('Leads konnten nicht aktualisiert werden:', error)
    return null
  }
}

/** Lädt die Leads und legt Source `leads` mit den Layern `leads-circles` und `leads-lost-circles` an. */
export async function addLeadLayer(map: mapboxgl.Map, options: LeadLayerOptions = {}): Promise<LeadLayerResult> {
  try {
    const leads = await getLeads()
    if (options.isDisposed?.()) return { ohneKoordinaten: 0 }
    const { features, ohneKoordinaten } = leadsToFeatures(leads)

    map.addSource('leads', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features },
    })
    const beforeId = firstLocationLayerId(map)
    addCircleLayer(map, 'leads-circles', ['!=', ['get', 'status'], 'LOST'], true, beforeId)
    addCircleLayer(map, 'leads-lost-circles', ['==', ['get', 'status'], 'LOST'], false, beforeId)

    leadsJeKarte.set(map, alsMap(leads))
    for (const id of LEAD_LAYER_IDS) addLeadEvents(map, id, options)

    if (ohneKoordinaten > 0) console.info(`Leads ohne Koordinaten (kein Pin): ${ohneKoordinaten}`)
    return { ohneKoordinaten }
  } catch (error) {
    console.error('Fehler bei den Leads:', error)
    return { ohneKoordinaten: 0 }
  }
}
