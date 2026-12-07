import {
  fetchEnrichedGeoCells,
  type EnrichedGeoCell
} from './enrichedGeoLayer'

export const REGIONAL_WEIGHTS = {
  agriculture: 0.40,
  farms: 0.35,
  machinery: 0.25
}

function valid(value: number | null): value is number {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
}

function percentile95(values: (number | null)[]): number {
  const sorted = values
    .filter(valid)
    .filter(value => value > 0)
    .sort((a, b) => a - b)

  if (!sorted.length) return 1

  return sorted[Math.ceil(sorted.length * 0.95) - 1]
}

function normalize(value: number, reference: number): number {
  return value / (value + reference * 0.4)
}

export function calculateRegionalPotential(
  cells: EnrichedGeoCell[]
): Map<string, number> {
  const result = new Map<string, number>()

  const areaRef = percentile95(
    cells.map(c => c.totalAreaHa)
  )

  const farmRef = percentile95(
    cells.map(c => c.estimatedFarmCount)
  )

  const machineRef = percentile95(
    cells.map(c => c.syntheticTractorCount)
  )

  for (const cell of cells) {
    if (!cell.hasCropData ||
        !valid(cell.totalAreaHa) ||
        cell.totalAreaHa <= 0 ||
        !cell.hasFarmData ||
        !valid(cell.estimatedFarmCount)) {
      continue
    }

    let score =
      normalize(cell.totalAreaHa, areaRef) *
        REGIONAL_WEIGHTS.agriculture +
      normalize(cell.estimatedFarmCount, farmRef) *
        REGIONAL_WEIGHTS.farms

    let availableWeight =
      REGIONAL_WEIGHTS.agriculture +
      REGIONAL_WEIGHTS.farms

    if (cell.hasSyntheticData &&
        valid(cell.syntheticTractorCount)) {
      score +=
        normalize(cell.syntheticTractorCount, machineRef) *
        REGIONAL_WEIGHTS.machinery

      availableWeight += REGIONAL_WEIGHTS.machinery
    }

    result.set(
      cell.h3Index,
      Math.round(score / availableWeight * 1000) / 10
    )
  }

  return result
}

export async function loadRegionalAgriculture() {
  const cells = await fetchEnrichedGeoCells()
  const farmland = new Map<string, number>()

  for (const cell of cells) {
    if (cell.hasCropData &&
        valid(cell.totalAreaHa) &&
        cell.totalAreaHa > 0) {
      farmland.set(cell.h3Index, cell.totalAreaHa)
    }
  }

  return {
    cells,
    farmland,
    scores: calculateRegionalPotential(cells)
  }
}
