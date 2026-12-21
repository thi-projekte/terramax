import type { GeoJSONFeature, Map as MapboxMap, PointLike } from 'mapbox-gl'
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

type PointMap = Pick<MapboxMap, 'getLayer' | 'getLayoutProperty' | 'queryRenderedFeatures'>

/**
 * Oberster sichtbarer anklickbarer Punkt an der Bildschirmposition, sonst undefined. Bewusst ohne Toleranz: Die
 * Punkte selbst reagieren nur auf exakte Treffer, sonst bliebe knapp daneben jedes Popup aus.
 */
export function getClickablePointAt(
  map: PointMap,
  point: PointLike
): GeoJSONFeature | undefined {
  const layers = CLICKABLE_POINT_LAYER_IDS.filter(
    (id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none'
  )
  if (layers.length === 0) return undefined
  return map.queryRenderedFeatures(point, { layers })[0]
}
