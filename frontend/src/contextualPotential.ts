import type { CropAnalysis } from './cropAnalysisState'
import type { PotentialResult } from './potentialLayer'
import {
  pickHighlights,
  scoreCell,
  type CellScore
} from './potentialScore'

export function contextualPotential(
  base: PotentialResult,
  analysis: CropAnalysis | null
): PotentialResult {
  if (!analysis) return base

  const farmland = new Map<string, number>()
  const scored: CellScore[] = []

  for (const [h3Index, crop] of analysis.scores) {
    if (crop.areaHa <= 0) continue

    farmland.set(h3Index, crop.areaHa)

    scored.push(
      scoreCell(
        h3Index,
        crop.areaHa,
        base.outlets,
        crop.points
      )
    )
  }

  const ranked = [...scored].sort(
    (a, b) =>
      b.weightedPotential - a.weightedPotential ||
      b.hectares - a.hectares
  )

  const highlights = pickHighlights(
    scored.filter(cell => cell.weightedPotential > 0),
    base.coverageByCell
  )

  return {
    ...base,
    farmland,
    scoresByCell: new Map(
      scored.map(cell => [cell.h3Index, cell])
    ),
    rankByCell: new Map(
      ranked.map((cell, index) => [
        cell.h3Index, index + 1
      ])
    ),
    highlights
  }
}
