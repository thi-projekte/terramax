import { describe, expect, it } from 'vitest'
import type { EnrichedGeoDetails } from '../enrichedGeoLayer'
import { buildRegionFacts } from './regionFacts'

const H3 = '871e15b2dffffff'

function details(): EnrichedGeoDetails {
  return {
    h3Index: H3,
    syntheticData: true,
    sources: {},
    regionalProfile: {
      total_recorded_area_ha: 1234.5,
      crop_categories: {
        mais: { name: 'Mais', area_ha: 100, area_share: 0.08 },
        wein: { name: 'Weinbau', area_ha: 312.5, area_share: 0.25 }
      },
      elevation_m: 320,
      slope_deg: 2.5,
      climate: { mean_annual_temperature_c: 9.8, mean_annual_precipitation_mm: 'x' },
      farm_estimates: { estimated_farm_count: 42 },
      dominant_agricultural_state: 'Niederösterreich',
      state_shares: null,
      has_crop_data: true,
      has_terrain_data: true,
      has_complete_climate_data: false,
      has_farm_data: true,
      irrigable_area_exceeds_recorded_area: false
    },
    machineProfile: null
  }
}

describe('buildRegionFacts', () => {
  it('stellt Markt, Kulturen und Standort strukturiert zusammen', () => {
    const facts = buildRegionFacts(details(), H3, { potentialScore: 72.4, coverage: 1, knownCustomer: false })

    expect(facts.h3Index).toBe(H3)
    expect(facts.state).toBe('Niederösterreich')
    expect(facts.market).toEqual({ potentialScore: 72.4, coverage: 1, nearestDealerKm: null, knownCustomer: false })
    expect(facts.agriculture.crops.map(c => c.name)).toEqual(['Weinbau', 'Mais'])
    expect(facts.agriculture.farms).toBe(42)
    expect(facts.site.temperatureC).toBe(9.8)
    expect(facts.site.precipitationMm).toBeNull()
    expect(facts.machines).toBeNull()
    expect(facts.latitude).toBeGreaterThan(40)
    expect(facts.longitude).not.toBeNull()
    expect(facts.products).toEqual([])
  })

  it('übernimmt die Baureihen der Zelle als Kandidaten', () => {
    const facts = buildRegionFacts(details(), H3, {}, {
      h3Index: H3,
      cropCategory: null,
      dataType: 'synthetic',
      hasModelData: true,
      products: [{ series: '6M', segment: 'Mittelklasse', application: 'arable_mixed', syntheticFarmCount: 9, meanAffinityScore: 64, productPotentialScore: 71.5 }]
    })
    expect(facts.products).toEqual([
      { series: '6M', segment: 'Mittelklasse', application: 'arable_mixed', modeledFarms: 9, affinity: 64, potentialScore: 71.5 }
    ])
  })

  it('ungültiger H3-Index ergibt keine Koordinaten', () => {
    const facts = buildRegionFacts(details(), 'kein-h3', {})
    expect(facts.latitude).toBeNull()
    expect(facts.longitude).toBeNull()
  })

  it('übernimmt die Kartenebenen, ohne sie zu ändern', () => {
    const layers = {
      inTerritory: true, territoryOutlet: 'Korneuburg', within60Min: false, travelTimeApproximated: false,
      marketGap: true, recommendationRank: 3, potentialRank: 42, rankedCells: 3400, cropFocus: null,
      selectedSeries: '5ML', analysisMetric: 'productPotential', analysisTopic: 'Produktpotenzial: John Deere 5ML'
    }
    expect(buildRegionFacts(details(), H3, {}, null, layers).layers).toEqual(layers)
    expect(buildRegionFacts(details(), H3, {}).layers).toBeNull()
  })
})
