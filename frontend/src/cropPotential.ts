export const CROP_WEIGHTS = {
  area: 0.7,
  specialization: 0.3,
} as const

export type CropPotentialInput = {
  h3Index: string
  totalAreaHa: number | null
  cropAreaHa: number | null
}

export type CropPotentialResult = {
  h3Index: string
  areaHa: number
  share: number
  points: number
}

function percentile95(values: number[]): number {
  const sorted = values
    .filter(value => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b)

  if (!sorted.length) return 0

  return sorted[Math.ceil(sorted.length * 0.95) - 1]
}

function normalize(value: number, reference: number): number {
  if (value <= 0 || reference <= 0) return 0

  return value / (value + reference * 0.4)
}

export function calculateCropPotential(
  cells: CropPotentialInput[],
): Map<string, CropPotentialResult> {
  const reference = percentile95(
    cells.map(cell => cell.cropAreaHa ?? 0),
  )

  const result = new Map<string, CropPotentialResult>()

  for (const cell of cells) {
    const total = cell.totalAreaHa
    const area = cell.cropAreaHa

    if (
      total === null ||
      area === null ||
      !Number.isFinite(total) ||
      !Number.isFinite(area) ||
      total <= 0 ||
      area < 0
    ) {
      continue
    }

    const share = Math.min(1, area / total)

    const points = 100 * (
      CROP_WEIGHTS.area * normalize(area, reference) +
      CROP_WEIGHTS.specialization * share
    )

    result.set(cell.h3Index, {
      h3Index: cell.h3Index,
      areaHa: area,
      share,
      points: Math.round(points * 10) / 10,
    })
  }

  return result
}
