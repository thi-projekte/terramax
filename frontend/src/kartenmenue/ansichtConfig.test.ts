import { describe, expect, it } from 'vitest'
import { matchesConfig, parseConfig, toConfig } from './ansichtConfig'
import { OESTERREICH } from './kamera'
import { defaultLayers, defaultState, setAnalysis, setLayer } from './menuState'

const wein = { metric: 'cropType', crop: 'Wein', series: null }

describe('toConfig', () => {
  it('speichert Version, Ebenen, Analyse und Kamera, sonst nichts', () => {
    const state = setAnalysis(setLayer(defaultState(), 'leads', false), wein)
    const config = toConfig(state, OESTERREICH)
    expect(Object.keys(config).sort()).toEqual(['analysis', 'kamera', 'layers', 'version'])
    expect(config).toEqual({ version: 1, layers: state.layers, analysis: wein, kamera: OESTERREICH })
  })

  it('übersteht den Weg über JSON unverändert', () => {
    const config = toConfig(setAnalysis(defaultState(), wein), OESTERREICH)
    expect(parseConfig(JSON.parse(JSON.stringify(config)))).toEqual(config)
  })

  it('ohne bekannte Kamera ist kamera null', () => {
    expect(toConfig(defaultState(), null).kamera).toBeNull()
  })
})

describe('parseConfig', () => {
  it('ignoriert unbekannte Ebenen und ergänzt fehlende mit dem Standard', () => {
    const config = parseConfig({ version: 1, layers: { leads: false, gibtsNicht: true, whiteSpots: 'ja' }, analysis: null })
    expect(config?.layers).toEqual({ ...defaultLayers(), leads: false })
    expect(config?.layers).not.toHaveProperty('gibtsNicht')
  })

  it('lässt eine ungültige Analyse oder Kamera weg, statt abzustürzen', () => {
    const config = parseConfig({ version: 1, layers: {}, analysis: { metric: '' }, kamera: { center: [999, 0], zoom: 3 } })
    expect(config?.analysis).toBeNull()
    expect(config?.kamera).toBeNull()
  })

  it.each([null, undefined, 'kaputt', 42, [], {}, { version: 2, layers: {} }, { version: 1 }, { version: 1, layers: [] }])(
    'ergibt bei %j null',
    (value) => {
      expect(parseConfig(value)).toBeNull()
    }
  )
})

describe('matchesConfig', () => {
  it('passt, solange Ebenen und Analyse gleich sind; die Kamera zählt nicht', () => {
    const state = setAnalysis(defaultState(), wein)
    const config = toConfig(state, OESTERREICH)
    expect(matchesConfig(state, { ...config, kamera: null })).toBe(true)
    expect(matchesConfig(setLayer(state, 'leads', false), config)).toBe(false)
    expect(matchesConfig(setAnalysis(state, null), config)).toBe(false)
    expect(matchesConfig(state, null)).toBe(false)
  })
})
