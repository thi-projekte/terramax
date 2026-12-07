import type { Map as MapboxMap } from 'mapbox-gl'

export type BusinessAnalysis = {
  metric: string
  metricLabel: string
  crop: string
  cropName: string
  series: string
  values?: Map<string, number>
  limits?: number[]
  unit?: string

}

const analyses =
  new WeakMap<MapboxMap, BusinessAnalysis>()

export function setBusinessAnalysis(
  map: MapboxMap,
  analysis: BusinessAnalysis
) {
  analyses.set(map, analysis)
}

export function getBusinessAnalysis(
  map: MapboxMap
): BusinessAnalysis {
  return analyses.get(map) ?? {
    metric: 'marketPotential',
    metricLabel: 'Allgemeines Marktpotenzial',
    crop: '',
    cropName: '',
    series: ''
  }
}
