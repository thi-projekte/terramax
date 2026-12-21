import type { GeoJSONFeature, Map as MapboxMap } from 'mapbox-gl'
import { LOCATION_CATEGORIES, clusterLayerId, pointLayerId } from './locationLayer'

// Klick auf die Karte: Mapbox feuert `click` für jeden Layer unter dem Cursor. Liegt ein Punkt mit eigenem Popup
// (Kunde, Lead, Standort) auf einer H3-Zelle, hat er Vorrang, und das Popup der Zelle bleibt zu.

/** Alle anklickbaren Punkt-Layer. Neue Punkt-Layer mit eigenem Popup nur hier ergänzen. */
export const CLICKABLE_POINT_LAYER_IDS: readonly string[] = [
  ...LOCATION_CATEGORIES.flatMap((c) => [pointLayerId(c), clusterLayerId(c)]),
  'customers-circles',
  'leads-circles',
  'leads-lost-circles',
  'ticket19-sites-points',
  // ohne eigenes Popup, liegt aber deckungsgleich auf customers-circles (gleiche Daten, gleicher Schalter)
  'ticket19-customer-points'
]

/** Toleranz um den Klickpunkt in Pixeln, für ungenaues Tippen auf Touch-Geräten */
const CLICK_TOLERANCE_PX = 4

type PointMap = Pick<MapboxMap, 'getLayer' | 'getLayoutProperty' | 'queryRenderedFeatures'>

/** Oberster sichtbarer anklickbarer Punkt an der Bildschirmposition, sonst undefined. */
export function getClickablePointAt(
  map: PointMap,
  point: Readonly<{ x: number; y: number }>
): GeoJSONFeature | undefined {
  const layers = CLICKABLE_POINT_LAYER_IDS.filter(
    (id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none'
  )
  if (layers.length === 0) return undefined
  return map.queryRenderedFeatures(
    [
      [point.x - CLICK_TOLERANCE_PX, point.y - CLICK_TOLERANCE_PX],
      [point.x + CLICK_TOLERANCE_PX, point.y + CLICK_TOLERANCE_PX]
    ],
    { layers }
  )[0]
}
