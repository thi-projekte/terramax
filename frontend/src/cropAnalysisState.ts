import type { Map as MapboxMap } from 'mapbox-gl'
import type { CropPotentialResult } from './cropPotential'

export type CropAnalysis = {
  name: string
  scores: Map<string, CropPotentialResult>
}

const activeAnalyses = new WeakMap<MapboxMap, CropAnalysis>()

export function setCropAnalysis(
  map: MapboxMap,
  analysis: CropAnalysis | null,
): void {
  if (analysis) {
    activeAnalyses.set(map, analysis)
  } else {
    activeAnalyses.delete(map)
  }
}

export function getCropAnalysis(
  map: MapboxMap,
): CropAnalysis | null {
  return activeAnalyses.get(map) ?? null
}
