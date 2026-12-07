import type { Map as MapboxMap } from 'mapbox-gl'
import type { ProductPotentialCell } from './productGeoLayer'

export type ProductAnalysis = {
  series: string
  cells: Map<string, ProductPotentialCell>
}

const activeAnalyses =
  new WeakMap<MapboxMap, ProductAnalysis>()

export function setProductAnalysis(
  map: MapboxMap,
  analysis: ProductAnalysis | null
) {
  if (analysis) {
    activeAnalyses.set(map, analysis)
  } else {
    activeAnalyses.delete(map)
  }
}

export function getProductAnalysis(
  map: MapboxMap
): ProductAnalysis | null {
  return activeAnalyses.get(map) ?? null
}
