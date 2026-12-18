import { describe, expect, it } from 'vitest'
import type { PotentialResult } from '../potentialLayer'
import type { CellScore, Coverage } from '../potentialScore'
import { mapLayerFacts } from './mapLayers'

const A = '861e15b27ffffff'
const B = '861e15b2fffffff'

function cell(h3Index: string, points: number, weighted: number): CellScore {
  return { h3Index, hectares: 100, distanceKm: 70, nearestOutletId: null, reachFactor: 1, potentialPoints: points, weightedPotential: weighted }
}

function cover(total: number, isochrone: 0 | 1): Coverage {
  return { customer: 0, territory: total - isochrone > 0 ? 1 : 0, isochrone, total }
}

function base(): PotentialResult {
  const a = cell(A, 80, 80)
  const b = cell(B, 50, 50)
  return {
    farmland: new Map([[A, 100], [B, 100]]),
    scoresByCell: new Map([[A, a], [B, b]]),
    customerCells: new Set(),
    territoryCells: new Set([B]),
    coverageByCell: new Map([[A, cover(0, 0)], [B, cover(2, 1)]]),
    rankByCell: new Map([[A, 1], [B, 2]]),
    highlights: [{ ...a, coverage: cover(0, 0) }],
    outlets: []
  }
}

describe('mapLayerFacts', () => {
  it('übernimmt Marktlücke, Top-10, Rang und Fahrzeitzone wie die Kartenebenen', () => {
    expect(mapLayerFacts(base(), null, A, true, null)).toEqual({
      inTerritory: false,
      territoryOutlet: null,
      within60Min: false,
      travelTimeApproximated: false,
      marketGap: true,
      recommendationRank: 1,
      potentialRank: 1,
      rankedCells: 2,
      cropFocus: null,
      selectedSeries: null,
      analysisMetric: null,
      analysisTopic: null
    })
  })

  it('kennt Gebiet und Fahrzeitzone, aber keine Marktlücke bei mehrfacher Abdeckung', () => {
    const facts = mapLayerFacts(base(), null, B, false, 'Korneuburg')
    expect(facts).toMatchObject({
      inTerritory: true,
      territoryOutlet: 'Korneuburg',
      within60Min: true,
      travelTimeApproximated: true,
      marketGap: false,
      recommendationRank: null,
      potentialRank: 2
    })
  })

  it('nimmt mit gewählter Kultur deren Potenzial', () => {
    const analysis = {
      name: 'Obst',
      scores: new Map([[A, { h3Index: A, areaHa: 40, share: 0.4, points: 64.3 }]])
    }
    const facts = mapLayerFacts(base(), analysis, A, true, null)
    expect(facts.cropFocus).toEqual({ crop: 'Obst', points: 64.3, share: 0.4, areaHa: 40 })
    expect(facts.rankedCells).toBe(1)
  })

  it('merkt sich die in der Produktebene gewählte Baureihe', () => {
    const facts = mapLayerFacts(base(), null, A, true, null, { series: '5ML', cells: new Map() })
    expect(facts.selectedSeries).toBe('5ML')
  })
})
