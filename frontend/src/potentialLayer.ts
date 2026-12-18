import type { Feature, FeatureCollection, Polygon } from 'geojson'
import { cellToLatLng, latLngToCell } from 'h3-js'
import { fetchLocations } from './locationLayer'
import { loadCustomers } from './crmExport'
import { loadRegionalAgriculture } from './regionalPotential'
import { coverageScore, pickHighlights, scoreCell, type Coverage, type Highlight, type Outlet, type CellScore } from './potentialScore'

const FARMLAND_RESOLUTION = 6

export type PotentialResult = {
  farmland: Map<string, number>
  scoresByCell: Map<string, CellScore>
  customerCells: Set<string>
  territoryCells: Set<string>
  coverageByCell: Map<string, Coverage>
  rankByCell: Map<string, number>
  highlights: Highlight[]
  outlets: Outlet[]
}

async function loadTerritoryRings(): Promise<number[][][]> {
  const response = await fetch('/territories.geojson')
  if (!response.ok) throw new Error('Vertriebsgebiete konnten nicht geladen werden')
  const data = (await response.json()) as FeatureCollection<Polygon>
  return data.features.map((f: Feature<Polygon>) => f.geometry.coordinates[0])
}

export function pointInRing(lat: number, lng: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

export async function computePotential(isochroneCells: Set<string> | null = null): Promise<PotentialResult> {
  const [regional, customers, rings, locations] = await Promise.all([
    loadRegionalAgriculture(),
    loadCustomers(),
    loadTerritoryRings(),
    fetchLocations()
  ])

  const { farmland, scores } = regional

  const outlets: Outlet[] = locations.features
    .filter((f) => f.properties?.category === 'john_deere')
    .map((f) => ({
      id: String(f.properties?.id ?? ''),
      name: String(f.properties?.name ?? ''),
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1]
    }))

  const customerCells = new Set(customers.map((c) => latLngToCell(c.lat, c.lng, FARMLAND_RESOLUTION)))

  const territoryCells = new Set<string>()
  const isochroneSet = new Set<string>()
  for (const h3Index of farmland.keys()) {
    const [lat, lng] = cellToLatLng(h3Index)
    if (rings.some((ring) => pointInRing(lat, lng, ring))) territoryCells.add(h3Index)
    if (isochroneCells && isochroneCells.has(h3Index)) isochroneSet.add(h3Index)
  }

  const scored: CellScore[] = [...scores].map(
    ([h3Index, points]) =>
      scoreCell(h3Index, farmland.get(h3Index)!, outlets, points)
  )

  const scoresByCell = new Map(
    scored.map(cell => [cell.h3Index, cell])
  )

  const coverageByCell = new Map<string, Coverage>()
  for (const h3Index of farmland.keys()) {
    const coverage = coverageScore(h3Index, customerCells, territoryCells, isochroneCells ? isochroneSet : null)
    if (!isochroneCells) {
      const nearest = scoresByCell.get(h3Index)
      const near = nearest && nearest.distanceKm !== null && nearest.distanceKm <= 60 ? 1 : 0
      coverage.isochrone = near
      coverage.total = coverage.customer + coverage.territory + near
    }
    coverageByCell.set(h3Index, coverage)
  }

  const ranked = [...scored].sort((a, b) => b.weightedPotential - a.weightedPotential || b.hectares - a.hectares)
  const rankByCell = new Map<string, number>(ranked.map((cell, index) => [cell.h3Index, index + 1]))

  const highlights = pickHighlights(scored, coverageByCell).filter((h) => h.weightedPotential > 0)

  return { farmland, scoresByCell, customerCells, territoryCells, coverageByCell, rankByCell, highlights, outlets }
}