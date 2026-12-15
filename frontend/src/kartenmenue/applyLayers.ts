// Überträgt die Sichtbarkeit aus dem Kartenmenü auf die Mapbox-Layer (#185).
// Kunden, Leads, Standorte und Fahrzeitzonen werden asynchron nachgeladen. Deshalb wird bei jedem `styledata`
// (feuert u. a. nach addLayer) erneut angewendet. Gesetzt wird nur, was abweicht: So entsteht keine Schleife,
// und ein Schalter vor dem Laden geht nicht verloren.

import type { Map as MapboxMap } from 'mapbox-gl'
import { setCategoryVisible } from '../locationLayer'
import { LAYER_CATALOG, type LayerDef } from './layerCatalog'
import type { LayerVisibility } from './menuState'

/** Der Teil der Mapbox-Karte, den das Menü braucht (in Tests ein kleines Fake-Objekt). */
export type LayerMap = Pick<MapboxMap, 'getLayer' | 'getLayoutProperty' | 'setLayoutProperty' | 'on' | 'off'>

type Visibility = 'visible' | 'none'

function currentVisibility(map: LayerMap, id: string): Visibility {
  // ohne Angabe ist ein Mapbox-Layer sichtbar
  return map.getLayoutProperty(id, 'visibility') === 'none' ? 'none' : 'visible'
}

/** IDs eines Eintrags, die es auf der Karte schon gibt und deren Sichtbarkeit abweicht. */
function staleIds(map: LayerMap, def: LayerDef, wanted: Visibility): string[] {
  return def.layerIds.filter((id) => map.getLayer(id) && currentVisibility(map, id) !== wanted)
}

function applyDef(map: LayerMap, def: LayerDef, visible: boolean): number {
  const wanted: Visibility = visible ? 'visible' : 'none'
  if (staleIds(map, def, wanted).length === 0) return 0
  if (def.locationCategory) setCategoryVisible(map, def.locationCategory, visible)
  const rest = staleIds(map, def, wanted)
  for (const id of rest) map.setLayoutProperty(id, 'visibility', wanted)
  return 1
}

/** Wendet die Sichtbarkeit an; fehlende Layer werden übersprungen. Ergebnis: Anzahl geänderter Einträge. */
export function applyLayers(map: LayerMap, layers: LayerVisibility): number {
  let changed = 0
  for (const def of LAYER_CATALOG) changed += applyDef(map, def, layers[def.key])
  return changed
}

/**
 * Wendet die Sichtbarkeit sofort und nach jedem Nachladen an. getLayers liefert immer den aktuellen Stand.
 * Ergebnis: Funktion zum Abmelden.
 */
export function bindLayers(map: LayerMap, getLayers: () => LayerVisibility): () => void {
  const onStyleData = () => {
    applyLayers(map, getLayers())
  }
  map.on('styledata', onStyleData)
  onStyleData()
  return () => {
    map.off('styledata', onStyleData)
  }
}
