import { useEffect } from 'react'
import mapboxgl from 'mapbox-gl'
import { regionCenter, type MarketRegion, type MarketSelection } from './assistantMarketMap'
import './assistantMarketMap.css'

function focusRegion(map: mapboxgl.Map, region: MarketRegion) {
  map.easeTo({ center: regionCenter(region.h3Index), zoom: 10, pitch: 0, bearing: 0 })
}

function focusSelection(map: mapboxgl.Map, selection: MarketSelection) {
  const region = selection.regions.find(row => row.h3Index === selection.selectedId)
  if (region) {
    focusRegion(map, region)
  } else if (selection.regions.length === 1) {
    focusRegion(map, selection.regions[0])
  } else if (selection.regions.length > 1) {
    const bounds = new mapboxgl.LngLatBounds()
    for (const row of selection.regions) bounds.extend(regionCenter(row.h3Index))
    const container = map.getContainer()
    const padding = Math.min(64, Math.floor(Math.min(container.clientWidth, container.clientHeight) / 8))
    map.fitBounds(bounds, { padding, maxZoom: 9, pitch: 0, bearing: 0 })
  }
}

/**
 * Zeigt die Regionen des KI-Assistenten auf der Karte. `geladen` kommt aus dem load-Ereignis der Karte: Sie bleibt
 * eingehängt (#194), und isStyleLoaded() ist auch später immer wieder kurz false, z. B. während Ebenen nachladen.
 */
export function useAssistantMarketMarkers(map: mapboxgl.Map | null, selection: MarketSelection | null, geladen: boolean) {
  useEffect(() => {
    if (!map || !selection?.regions.length) return
    const markers = selection.regions.map(region => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'assistant-market-pin'
      if (region.h3Index === selection.selectedId) button.classList.add('is-selected')
      button.textContent = region.rank === null ? '●' : String(region.rank)
      const label = [region.rank === null ? '' : 'Rang ' + region.rank, region.region,
        region.score === null ? '' : region.score.toLocaleString('de-DE') + ' Punkte',
        'H3 ' + region.h3Index].filter(Boolean).join(' · ')
      button.title = label
      button.setAttribute('aria-label', label + ' – Karte zentrieren')
      button.addEventListener('click', event => {
        event.stopPropagation()
        focusRegion(map, region)
      })
      return new mapboxgl.Marker({ element: button, anchor: 'center' })
        .setLngLat(regionCenter(region.h3Index)).addTo(map)
    })
    if (geladen) focusSelection(map, selection)
    return () => markers.forEach(marker => marker.remove())
  }, [map, selection, geladen])
}
