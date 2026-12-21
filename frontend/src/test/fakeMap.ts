import { vi } from 'vitest'
import type { LayerMap } from '../kartenmenue/applyLayers'

type Handler = (event?: unknown) => void
type ScreenPoint = { x: number; y: number }
type Box = [[number, number], [number, number]]
type PlacedFeature = { layer: { id: string }; x: number; y: number }

/**
 * Kleine Fake-Karte: kennt nur die übergebenen Layer und merkt sich deren Sichtbarkeit. Mit place() liegen Punkte
 * an Bildschirmpositionen, die queryRenderedFeatures findet.
 */
export function fakeMap(layerIds: string[], initial: Record<string, 'visible' | 'none'> = {}) {
  const layers = new Map<string, string | undefined>(layerIds.map((id) => [id, initial[id]]))
  const handlers = new Map<string, Handler[]>()
  const placed: PlacedFeature[] = []
  // Handler für einen Layer (on('click', 'h3-fill', …)) liegen unter „click:h3-fill“
  const key = (type: string, layer: string | Handler) => (typeof layer === 'string' ? `${type}:${layer}` : type)
  const map = {
    getLayer: vi.fn((id: string) => (layers.has(id) ? { id } : undefined)),
    getLayoutProperty: vi.fn((id: string, _name?: string) => layers.get(id)),
    setLayoutProperty: vi.fn((id: string, _name: string, value: string) => {
      layers.set(id, value)
    }),
    queryRenderedFeatures: vi.fn((area: ScreenPoint | Box, options: { layers: string[] }) => {
      const [[x1, y1], [x2, y2]] = Array.isArray(area) ? area : [[area.x, area.y], [area.x, area.y]]
      return placed.filter(
        ({ layer, x, y }) => options.layers.includes(layer.id) && x >= x1 && x <= x2 && y >= y1 && y <= y2
      )
    }),
    on: vi.fn((type: string, layer: string | Handler, handler?: Handler) => {
      const k = key(type, layer)
      handlers.set(k, [...(handlers.get(k) ?? []), handler ?? (layer as Handler)])
    }),
    off: vi.fn((type: string, handler: Handler) => {
      handlers.set(type, (handlers.get(type) ?? []).filter((h) => h !== handler))
    })
  }
  return {
    map: map as unknown as LayerMap,
    fake: map,
    visibility: (id: string) => layers.get(id),
    addLayer: (id: string, visibility?: 'visible' | 'none') => layers.set(id, visibility),
    /** Legt einen Punkt des Layers an eine Bildschirmposition */
    place: (layerId: string, x: number, y: number) => placed.push({ layer: { id: layerId }, x, y }),
    /** Löst ein Ereignis aus, z. B. fire('styledata') oder für einen Layer fire('click:h3-fill', event) */
    fire: (type: string, event?: unknown) => (handlers.get(type) ?? []).forEach((h) => h(event))
  }
}
