import { describe, expect, it } from 'vitest'
import { cellToLatLng, latLngToCell } from 'h3-js'
import { marketRanking, profileRegion, regionCenter, validH3 } from './assistantMarketMap'

const vienna = latLngToCell(48.2, 16.37, 6)
const graz = latLngToCell(47.07, 15.44, 6)

describe('Marktrangliste auf der Karte', () => {
  it('übernimmt H3-Zellen, Rang und Kennzahlen aus dem Ergebnis', () => {
    const rows = marketRanking({ results: [
      { h3Index: graz, rank: 2, region: 'Steiermark', productPotentialScore: 82 },
      { h3Index: vienna, rank: 1, region: 'Wien', productPotentialScore: 88.6, syntheticFarmCount: 0 },
    ] })
    expect(rows.map(row => row.h3Index)).toEqual([vienna, graz])
    expect(rows[0]).toMatchObject({ rank: 1, score: 88.6, farmCount: 0 })
  })

  it('ignoriert ungültige IDs, andere Auflösungen und Duplikate', () => {
    expect(marketRanking({ results: [
      { h3Index: vienna, rank: 1 },
      { h3Index: vienna, rank: 2 },
      { h3Index: 'invalid', rank: 3 },
      { h3Index: latLngToCell(48.2, 16.37, 7), rank: 4 },
      { h3Index: graz, rank: 0 },
    ] })).toHaveLength(1)
    expect(marketRanking({ results: null })).toEqual([])
  })

  it('verwendet exakt das H3-Zentrum in Mapbox-Koordinatenreihenfolge', () => {
    const [lat, lng] = cellToLatLng(vienna)
    expect(regionCenter(vienna)).toEqual([lng, lat])
    expect(validH3(vienna)).toBe(true)
  })

  it('markiert ein Marktprofil ohne erfundenen Rang oder Score', () => {
    expect(profileRegion({ h3Index: graz, regionalDetails: {
      regionalProfile: { dominant_agricultural_state: 'Steiermark' },
    } })).toEqual({
      h3Index: graz, rank: null, region: 'Steiermark', score: null, farmCount: null,
    })
    expect(profileRegion({ h3Index: 'invalid' })).toBeNull()
  })
})
