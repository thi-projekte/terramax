import { describe, expect, it } from 'vitest'
import { GROUP_IDS, LAYER_KEYS } from './layerCatalog'
import {
  activePreset,
  applyPreset,
  closeSection,
  countActive,
  defaultLayers,
  defaultState,
  effectiveLayers,
  isResettable,
  parse,
  PRESETS,
  resetAll,
  resetSection,
  serialize,
  setAnalysis,
  setLayer,
  toggleGroup,
  toggleSection,
  type KartenmenueState
} from './menuState'

const changed: KartenmenueState = {
  version: 1,
  layers: { ...defaultLayers(), whiteSpots: true, territories: false, isochrones: true },
  analysis: { metric: 'cropCategory', crop: 'cereals', series: null },
  openSection: 'ebenen',
  expandedGroups: ['gebiete']
}

describe('defaultState', () => {
  it('zeigt die Ebenen wie vor dem Kartenmenü', () => {
    expect(defaultState().layers).toEqual({
      territories: true,
      customers: true,
      leads: true,
      leadsLost: false,
      whiteSpots: false,
      competitor: true,
      mixedCompetitor: true,
      johnDeere: true,
      isochrones: false,
      coverageGaps: true
    })
  })

  it('hat keine Analyse, keinen offenen Bereich und alle Gruppen aufgeklappt', () => {
    const state = defaultState()
    expect(state.version).toBe(1)
    expect(state.analysis).toBeNull()
    expect(state.openSection).toBeNull()
    expect(state.expandedGroups).toEqual([...GROUP_IDS])
  })
})

describe('Presets', () => {
  it('Marktlücken: Marktlücken, Kunden und eigene Standorte', () => {
    const state = applyPreset(defaultState(), 'marktluecken')
    expect(LAYER_KEYS.filter((key) => state.layers[key])).toEqual(['customers', 'whiteSpots', 'johnDeere'])
  })

  it('Abdeckung: Gebiete, Kunden, Leads, Standorte, Fahrzeitzonen und Versorgungslücken', () => {
    const state = applyPreset(setLayer(defaultState(), 'coverageGaps', false), 'abdeckung')
    expect(LAYER_KEYS.filter((key) => state.layers[key])).toEqual([
      'territories', 'customers', 'leads', 'johnDeere', 'isochrones', 'coverageGaps'
    ])
  })

  it('Wettbewerb: Gebiete und alle Händler', () => {
    const state = applyPreset(defaultState(), 'wettbewerb')
    expect(LAYER_KEYS.filter((key) => state.layers[key])).toEqual([
      'territories', 'competitor', 'mixedCompetitor', 'johnDeere'
    ])
  })

  it('ändert nur die Ebenen, nicht die Analyse', () => {
    const state = applyPreset(changed, 'wettbewerb')
    expect(state.analysis).toEqual(changed.analysis)
    expect(state.openSection).toBe('ebenen')
  })

  it('ignoriert unbekannte Presets', () => {
    const state = defaultState()
    expect(applyPreset(state, 'gibtsnicht' as never)).toBe(state)
  })

  it('erkennt das aktive Preset', () => {
    for (const preset of PRESETS) {
      expect(activePreset(applyPreset(defaultState(), preset.id))).toBe(preset.id)
    }
    expect(activePreset(defaultState())).toBeNull()
  })
})

describe('Änderungen', () => {
  it('setLayer und setAnalysis', () => {
    const state = setAnalysis(setLayer(defaultState(), 'leadsLost', true), { metric: 'x', crop: null, series: '5ML' })
    expect(state.layers.leadsLost).toBe(true)
    expect(state.analysis?.series).toBe('5ML')
  })

  it('toggleSection öffnet, wechselt und schließt', () => {
    const open = toggleSection(defaultState(), 'analyse')
    expect(open.openSection).toBe('analyse')
    expect(toggleSection(open, 'ebenen').openSection).toBe('ebenen')
    expect(toggleSection(open, 'analyse').openSection).toBeNull()
    expect(closeSection(open).openSection).toBeNull()
  })

  it('toggleGroup klappt zu und wieder auf', () => {
    const closed = toggleGroup(defaultState(), 'gebiete')
    expect(closed.expandedGroups).not.toContain('gebiete')
    expect(toggleGroup(closed, 'gebiete').expandedGroups).toContain('gebiete')
  })
})

describe('effectiveLayers', () => {
  it('schaltet Ebenen aus, die es in der Ansicht nicht gibt, ohne den Zustand zu ändern', () => {
    const layers = defaultLayers()
    expect(effectiveLayers(layers, ['coverageGaps']).coverageGaps).toBe(false)
    expect(layers.coverageGaps).toBe(true)
    expect(effectiveLayers(layers, [])).toBe(layers)
  })
})

describe('Zurücksetzen', () => {
  it('resetAll setzt Ebenen und Analyse zurück, offener Bereich und Gruppen bleiben', () => {
    const state = resetAll(changed)
    expect(state.layers).toEqual(defaultLayers())
    expect(state.analysis).toBeNull()
    expect(state.openSection).toBe('ebenen')
    expect(state.expandedGroups).toEqual(['gebiete'])
  })

  it('resetSection ebenen lässt die Analyse in Ruhe', () => {
    const state = resetSection(changed, 'ebenen')
    expect(state.layers).toEqual(defaultLayers())
    expect(state.analysis).toEqual(changed.analysis)
  })

  it('resetSection analyse lässt die Ebenen in Ruhe', () => {
    const state = resetSection(changed, 'analyse')
    expect(state.analysis).toBeNull()
    expect(state.layers).toEqual(changed.layers)
  })

  it('resetSection fahrzeit setzt nur Fahrzeitzonen und Versorgungslücken zurück', () => {
    const state = resetSection(setLayer(changed, 'coverageGaps', false), 'fahrzeit')
    expect(state.layers).toEqual({ ...changed.layers, isochrones: false, coverageGaps: true })
  })

  it('Empfehlungen haben nichts zum Zurücksetzen', () => {
    expect(isResettable('empfehlungen')).toBe(false)
    expect(isResettable('ebenen')).toBe(true)
    expect(resetSection(changed, 'empfehlungen')).toBe(changed)
  })
})

describe('countActive', () => {
  it('zählt im Standard nichts', () => {
    expect(countActive(defaultState())).toEqual({ ebenen: 0, analyse: false, fahrzeit: false })
  })

  it('zählt Abweichungen vom Standard, Analyse und Fahrzeit', () => {
    expect(countActive(changed)).toEqual({ ebenen: 3, analyse: true, fahrzeit: true })
  })

  it('ausgeblendete Versorgungslücken zählen bei Ebenen und Fahrzeit', () => {
    expect(countActive(setLayer(defaultState(), 'coverageGaps', false))).toEqual({ ebenen: 1, analyse: false, fahrzeit: true })
  })
})

describe('serialize und parse', () => {
  it('liest einen gespeicherten Zustand unverändert wieder ein', () => {
    expect(parse(JSON.parse(serialize(changed)))).toEqual(changed)
  })

  it.each([null, undefined, 'kaputt', 42, [], {}])('ergibt bei %j den Standard', (value) => {
    expect(parse(value)).toEqual(defaultState())
  })

  it('verwirft alte oder fremde Versionen', () => {
    expect(parse({ ...changed, version: 0 })).toEqual(defaultState())
    expect(parse({ ...changed, version: 2 })).toEqual(defaultState())
  })

  it('ein Zustand aus der ersten PR-Fassung ohne coverageGaps bekommt die Lücken sichtbar', () => {
    const alt = { ...changed, layers: { ...changed.layers } } as Record<string, unknown>
    delete (alt.layers as Record<string, unknown>).coverageGaps
    const state = parse(JSON.parse(JSON.stringify(alt)))
    expect(state.layers.coverageGaps).toBe(true)
    expect(state.layers.isochrones).toBe(true)
  })

  it('ergänzt fehlende Teile mit dem Standard', () => {
    const state = parse({ version: 1, layers: { whiteSpots: true } })
    expect(state.layers).toEqual({ ...defaultLayers(), whiteSpots: true })
    expect(state.analysis).toBeNull()
    expect(state.openSection).toBeNull()
    expect(state.expandedGroups).toEqual([...GROUP_IDS])
  })

  it('ignoriert unbekannte Keys und ungültige Werte', () => {
    const state = parse({
      version: 1,
      layers: { outlets: true, customers: 'ja', leads: false },
      analysis: { metric: 'cropType', crop: '', series: 7 },
      openSection: 'gibtsnicht',
      expandedGroups: ['potenzial', 'gibtsnicht', 3],
      extra: 'egal'
    })
    expect(state.layers).toEqual({ ...defaultLayers(), leads: false })
    expect(state).not.toHaveProperty('extra')
    expect(state.analysis).toEqual({ metric: 'cropType', crop: null, series: null })
    expect(state.openSection).toBeNull()
    expect(state.expandedGroups).toEqual(['potenzial'])
  })

  it('verwirft eine Analyse ohne Kennzahl', () => {
    expect(parse({ version: 1, analysis: { crop: 'cereals' } }).analysis).toBeNull()
    expect(parse({ version: 1, analysis: 'cereals' }).analysis).toBeNull()
  })
})
