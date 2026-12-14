import type { Map as MapboxMap } from 'mapbox-gl'
import { setActiveCropCategory } from './activeCropCategory'
import { setBusinessAnalysis } from './businessAnalysisState'
import { setCropAnalysis } from './cropAnalysisState'
import { setProductAnalysis } from './productAnalysisState'

// Setzt die Regionalanalyse auf den Stand nach dem Laden der Karte zurück (#185, „Zurücksetzen“ im Kartenmenü):
// H3-Raster wieder mit dem allgemeinen Marktpotenzial aus AustriaMap, keine Kultur-, Produkt- oder Fachanalyse.
// Das Ereignis aktualisiert wie beim Wechsel der Kennzahl Marktlücken, Empfehlungen und Überschriften.
export function resetRegionalAnalysis(map: MapboxMap): void {
  if (map.getLayer('h3-fill')) {
    map.setPaintProperty('h3-fill', 'fill-color', ['get', 'color'])
  }
  setCropAnalysis(map, null)
  setProductAnalysis(map, null)
  setActiveCropCategory(map, null)
  setBusinessAnalysis(map, null)
  map.fire('cropanalysischange')
}
