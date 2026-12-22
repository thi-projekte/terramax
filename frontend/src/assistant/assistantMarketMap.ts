import { cellToLatLng, getResolution, isValidCell } from 'h3-js'

export type MarketRegion = {
  h3Index: string
  rank: number | null
  region: string
  score: number | null
  farmCount: number | null
}

export type MarketSelection = {
  regions: MarketRegion[]
  selectedId?: string
}

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

export function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function validH3(value: unknown): value is string {
  return typeof value === 'string' && isValidCell(value) && getResolution(value) === 6
}

export function marketRanking(data: Record<string, unknown>): MarketRegion[] {
  if (!Array.isArray(data.results)) return []
  const regions: MarketRegion[] = []
  const seen = new Set<string>()
  for (const raw of data.results) {
    const row = asRecord(raw)
    const rank = finiteNumber(row.rank)
    if (!validH3(row.h3Index) || seen.has(row.h3Index) ||
        rank === null || !Number.isInteger(rank) || rank < 1) continue
    seen.add(row.h3Index)
    regions.push({
      h3Index: row.h3Index,
      rank,
      region: typeof row.region === 'string' ? row.region : 'Region',
      score: finiteNumber(row.productPotentialScore),
      farmCount: finiteNumber(row.syntheticFarmCount),
    })
  }
  return regions.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
}

export function profileRegion(data: Record<string, unknown>): MarketRegion | null {
  if (!validH3(data.h3Index)) return null
  const details = asRecord(data.regionalDetails)
  const regional = asRecord(details.regionalProfile)
  const state = regional.dominant_agricultural_state
  return {
    h3Index: data.h3Index,
    rank: null,
    region: typeof state === 'string' ? state : 'Region',
    score: null,
    farmCount: null,
  }
}

export function regionCenter(h3Index: string): [number, number] {
  const [lat, lng] = cellToLatLng(h3Index)
  return [lng, lat]
}
