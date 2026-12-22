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

describe('Marktraster', () => {
  it('schaltet h3-fill und h3-lines über visibility, nicht über die Opacity', () => {
    const { map, fake, visibility } = fakeMap(['h3-fill', 'h3-lines'])
    expect(applyLayers(map, defaultLayers())).toBe(0)

    expect(applyLayers(map, { ...defaultLayers(), marketGrid: false })).toBe(1)
    expect(visibility('h3-fill')).toBe('none')
    expect(visibility('h3-lines')).toBe('none')

    expect(applyLayers(map, defaultLayers())).toBe(1)
    expect(visibility('h3-fill')).toBe('visible')
    expect(visibility('h3-lines')).toBe('visible')
    for (const [, property] of fake.setLayoutProperty.mock.calls) expect(property).toBe('visibility')
  })

  it('ein vor dem Laden ausgeschaltetes Raster bleibt nach dem Nachladen aus', () => {
    const { map, addLayer, fire, visibility } = fakeMap([])
    const unbind = bindLayers(map, () => ({ ...defaultLayers(), marketGrid: false }))
    addLayer('h3-fill')
    addLayer('h3-lines')
    fire('styledata')
    expect(visibility('h3-fill')).toBe('none')
    expect(visibility('h3-lines')).toBe('none')
    unbind()
  })
})

describe('Fahrzeit-Ebenen', () => {
  const ids = ['ticket19-isochrones', 'ticket19-borders', 'ticket19-gap-fill']
  const start = { 'ticket19-isochrones': 'none', 'ticket19-borders': 'none' } as const

  it('Versorgungslücken sind im Standard sichtbar, Zonen nicht', () => {
    const { map, fake } = fakeMap(ids, start)
    expect(applyLayers(map, defaultLayers())).toBe(0)
    expect(fake.setLayoutProperty).not.toHaveBeenCalled()
  })

  it('coverageGaps schaltet nur ticket19-gap-fill', () => {
    const { map, visibility } = fakeMap(ids, start)
    applyLayers(map, { ...defaultLayers(), coverageGaps: false })
    expect(visibility('ticket19-gap-fill')).toBe('none')
    expect(visibility('ticket19-isochrones')).toBe('none')
    expect(visibility('ticket19-borders')).toBe('none')
  })

  it('isochrones schaltet nur Zonen und Grenzen', () => {
    const { map, visibility } = fakeMap(ids, start)
    applyLayers(map, { ...defaultLayers(), isochrones: true })
    expect(visibility('ticket19-isochrones')).toBe('visible')
    expect(visibility('ticket19-borders')).toBe('visible')
    expect(visibility('ticket19-gap-fill')).toBeUndefined()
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
