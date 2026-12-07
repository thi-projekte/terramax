import type { Map as MapboxMap } from 'mapbox-gl'

const categories = new WeakMap<MapboxMap, string>()

export function setActiveCropCategory(
  map: MapboxMap,
  category: string | null
) {
  if (category) {
    categories.set(map, category)
  } else {
    categories.delete(map)
  }
}

export function getActiveCropCategory(
  map: MapboxMap
): string | null {
  return categories.get(map) ?? null
}
