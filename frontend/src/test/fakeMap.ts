import { vi } from 'vitest'
import type { LayerMap } from '../kartenmenue/applyLayers'

type Handler = () => void

/** Kleine Fake-Karte: kennt nur die übergebenen Layer und merkt sich deren Sichtbarkeit. */
export function fakeMap(layerIds: string[], initial: Record<string, 'visible' | 'none'> = {}) {
  const layers = new Map<string, string | undefined>(layerIds.map((id) => [id, initial[id]]))
  const handlers = new Map<string, Handler[]>()
  const map = {
    getLayer: vi.fn((id: string) => (layers.has(id) ? { id } : undefined)),
    getLayoutProperty: vi.fn((id: string) => layers.get(id)),
    setLayoutProperty: vi.fn((id: string, _name: string, value: string) => {
      layers.set(id, value)
    }),
    on: vi.fn((type: string, handler: Handler) => {
      handlers.set(type, [...(handlers.get(type) ?? []), handler])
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
    fire: (type: string) => (handlers.get(type) ?? []).forEach((h) => h())
  }
}
