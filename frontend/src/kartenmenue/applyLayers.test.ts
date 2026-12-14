import { describe, expect, it } from 'vitest'
import { fakeMap } from '../test/fakeMap'
import { applyLayers, bindLayers } from './applyLayers'
import { defaultLayers } from './menuState'

describe('applyLayers', () => {
  it('setzt visible bzw. none an die richtigen IDs', () => {
    // wie in whiteSpotLayers.ts: Marktlücken starten ausgeblendet
    const { map, visibility } = fakeMap(['white-spots-fill', 'white-spots-lines', 'territories-fill'], {
      'white-spots-fill': 'none',
      'white-spots-lines': 'none'
    })
    applyLayers(map, { ...defaultLayers(), whiteSpots: true, territories: false })
    expect(visibility('white-spots-fill')).toBe('visible')
    expect(visibility('white-spots-lines')).toBe('visible')
    expect(visibility('territories-fill')).toBe('none')
  })

  it('überspringt fehlende Layer', () => {
    const { map, fake } = fakeMap(['leads-circles'])
    expect(() => applyLayers(map, { ...defaultLayers(), leads: false })).not.toThrow()
    expect(fake.setLayoutProperty).toHaveBeenCalledTimes(1)
    expect(fake.setLayoutProperty).toHaveBeenCalledWith('leads-circles', 'visibility', 'none')
  })

  it('setzt nichts, wenn die Karte schon stimmt (keine Schleife über styledata)', () => {
    const { map, fake } = fakeMap(['territories-fill', 'leads-lost-circles'], { 'leads-lost-circles': 'none' })
    expect(applyLayers(map, defaultLayers())).toBe(0)
    expect(fake.setLayoutProperty).not.toHaveBeenCalled()
  })

  it('schaltet Händlerstandorte samt Fahrzeit-Standorten', () => {
    const ids = ['locations-john_deere-clusters', 'locations-john_deere-count', 'locations-john_deere-points', 'ticket19-sites-points']
    const { map, visibility } = fakeMap(ids)
    expect(applyLayers(map, { ...defaultLayers(), johnDeere: false })).toBe(1)
    for (const id of ids) expect(visibility(id)).toBe('none')
  })
})

describe('bindLayers', () => {
  it('wendet sofort an und erneut, wenn Layer nachgeladen werden', () => {
    const { map, visibility, addLayer, fire } = fakeMap([])
    const layers = { ...defaultLayers(), leads: false, isochrones: true }
    const unbind = bindLayers(map, () => layers)

    // Leads und Fahrzeitzonen kommen später, mit eigener Start-Sichtbarkeit
    addLayer('leads-circles', 'visible')
    addLayer('ticket19-isochrones', 'none')
    fire('styledata')
    expect(visibility('leads-circles')).toBe('none')
    expect(visibility('ticket19-isochrones')).toBe('visible')

    unbind()
    addLayer('leads-lost-circles', 'visible')
    fire('styledata')
    expect(visibility('leads-lost-circles')).toBe('visible')
  })
})
