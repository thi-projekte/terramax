import type { Map as MapboxMap } from 'mapbox-gl'

/**
 * Auswahl der Gebietsfarben für das mehrfarbige Legendensymbol im Kartenmenü. Die Flächen selbst nehmen ihre Farbe
 * aus territories.geojson (je Verkäufer eine), beschriftet sind sie mit dem zuständigen Verkäufer.
 */
export const TERRITORY_LEGEND_COLORS = ['#3b82f6', '#ef4444', '#84cc16', '#f59e0b'] as const

export async function addTerritoryLayers(map: MapboxMap) {
  try {
    const response = await fetch('/territories.geojson')
    if (!response.ok) throw new Error('Vertriebsgebiete konnten nicht geladen werden')
    const territories = await response.json()

    map.addSource('territories', { type: 'geojson', data: territories })

    const below = map.getLayer('outlets-circles') ? 'outlets-circles' : undefined

    map.addLayer(
      {
        id: 'territories-fill',
        type: 'fill',
        source: 'territories',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.3
        }
      },
      below
    )

    map.addLayer(
      {
        id: 'territories-lines',
        type: 'line',
        source: 'territories',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2
        }
      },
      below
    )

    map.addLayer({
      id: 'territories-labels',
      type: 'symbol',
      source: 'territories',
      layout: {
        'text-field': ['get', 'salesperson'],
        'text-size': 11
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': '#000000',
        'text-halo-width': 1.5
      }
    })
  } catch (error) {
    console.error('Fehler bei den Vertriebsgebieten:', error)
  }
}