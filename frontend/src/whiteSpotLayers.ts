import type {
  Map as MapboxMap,
  GeoJSONSource
} from 'mapbox-gl'
import { cellToBoundary } from 'h3-js'
import type { Feature, Polygon } from 'geojson'
import { computePotential } from './potentialLayer'
import { contextualPotential } from './contextualPotential'
import { getCropAnalysis } from './cropAnalysisState'

export async function addWhiteSpotLayers(map: MapboxMap) {
  try {
    const base = await computePotential()

    function buildFeatures(): Feature<Polygon>[] {
      const {
        farmland,
        scoresByCell,
        customerCells,
        coverageByCell
      } = contextualPotential(base, getCropAnalysis(map))

      const features: Feature<Polygon>[] = []

      for (const [h3Index, hectares] of farmland) {
        if (customerCells.has(h3Index)) continue

        const score = scoresByCell.get(h3Index)
        const coverage = coverageByCell.get(h3Index)

        if (!score || score.potentialPoints < 60) continue
        if (!coverage || coverage.total > 1) continue

        const boundary = cellToBoundary(h3Index, true)

        features.push({
          type: 'Feature',
          properties: { h3Index, hectares },
          geometry: {
            type: 'Polygon',
            coordinates: [[...boundary, boundary[0]]]
          }
        })
      }

      return features
    }

    map.addSource('white-spots', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: buildFeatures()
      }
    })

    map.addLayer({
      id: 'white-spots-fill',
      type: 'fill',
      source: 'white-spots',
      layout: { visibility: 'none' },
      paint: {
        'fill-color': '#ffffff',
        'fill-opacity': 0.88
      }
    })

    map.addLayer({
      id: 'white-spots-lines',
      type: 'line',
      source: 'white-spots',
      layout: { visibility: 'none' },
      paint: {
        'line-color': '#9ca3af',
        'line-width': 1.8,
        'line-opacity': 0.85,
        'line-dasharray': [2, 1]
      }
    })

    if (map.getLayer('cell-colours-fill')) {
      map.moveLayer('cell-colours-fill')
    }

    map.on('cropanalysischange', () => {
      const source =
        map.getSource<GeoJSONSource>('white-spots')

      source?.setData({
        type: 'FeatureCollection',
        features: buildFeatures()
      })
    })

  } catch (error) {
    console.error(
      'Fehler bei den weissen Flecken:', error
    )
  }
}
