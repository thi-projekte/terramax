import { describe, expect, it } from 'vitest'
import { GROUP_IDS, LAYER_KEYS } from './layerCatalog'
import {
  activePreset,
  applyPreset,
  applyView,
  clearAll,
  clearSection,
  closeSection,
  countActive,
  defaultLayers,
  defaultState,
  effectiveLayers,
  ensureLayerVisible,
  ANALYSIS_LAYER,
  chooseAnalysis,
  isClearable,
  parse,
  PRESETS,
  presetsFuer,
  startState,
  wechsleRolle,
  zeigeFahrzeit,
  serialize,
  setAnalysis,
  setLayer,
  toggleGroup,
  toggleSection,
  toggleViews,
  type KartenmenueState
} from './menuState'

const changed: KartenmenueState = {
  version: 1,
  layers: { ...defaultLayers(), whiteSpots: true, territories: false, isochrones: true },
  analysis: { metric: 'cropCategory', crop: 'cereals', series: null },
  openSection: 'ebenen',
  expandedGroups: ['gebiete'],
  viewsExpanded: false
}

describe('Ansichten (#188)', () => {
  it('toggleViews klappt den Block zu und wieder auf, im Standard ist er offen', () => {
    expect(defaultState().viewsExpanded).toBe(true)
    expect(toggleViews(defaultState()).viewsExpanded).toBe(false)
    expect(toggleViews(toggleViews(defaultState())).viewsExpanded).toBe(true)
  })

  it('applyView übernimmt Ebenen und Analyse, Bereich und Klappzustände bleiben', () => {
    const layers = { ...defaultLayers(), leads: false }
    const analysis = { metric: 'cropType', crop: 'Wein', series: null }
    const state = applyView(changed, { layers, analysis })
    expect(state.layers).toEqual(layers)
    expect(state.analysis).toEqual(analysis)
    expect(state.openSection).toBe(changed.openSection)
    expect(state.expandedGroups).toEqual(changed.expandedGroups)
    expect(state.viewsExpanded).toBe(changed.viewsExpanded)
  })

  it('ein gemerkter Zustand ohne viewsExpanded lädt mit aufgeklapptem Block', () => {
    const { viewsExpanded: _neu, ...alt } = changed
    expect(parse(JSON.parse(JSON.stringify(alt))).viewsExpanded).toBe(true)
    expect(parse({ ...alt, viewsExpanded: 'ja' }).viewsExpanded).toBe(true)
  })
})

describe('defaultState', () => {
  it('zeigt die Ebenen wie vor dem Kartenmenü', () => {
    expect(defaultState().layers).toEqual({
      territories: true,
      customers: true,
      leads: true,
      leadsLost: false,
      whiteSpots: false,
      marketGrid: true,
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
  it('Marktlücken: Marktlücken, Marktraster, Kunden und eigene Standorte', () => {
    const state = applyPreset(defaultState(), 'marktluecken')
    expect(LAYER_KEYS.filter((key) => state.layers[key])).toEqual(['customers', 'whiteSpots', 'marketGrid', 'johnDeere'])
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

  it('Standardansicht stellt die Ebenen wie beim ersten Laden her', () => {
    const state = applyPreset(clearAll(changed), 'standard')
    expect(state.layers).toEqual(defaultLayers())
    expect(PRESETS.map((p) => p.id)).toEqual(['gebiet', 'marktluecken', 'abdeckung', 'wettbewerb', 'standard'])
    expect(PRESETS.find((p) => p.id === 'standard')?.label).toBe('Standardansicht')
  })

  it('ignoriert unbekannte Presets', () => {
    const state = defaultState()
    expect(applyPreset(state, 'gibtsnicht' as never)).toBe(state)
  })

  it('erkennt das aktive Preset', () => {
    for (const preset of PRESETS) {
      expect(activePreset(applyPreset(defaultState(), preset.id))).toBe(preset.id)
    }
    expect(activePreset(defaultState())).toBe('standard')
    expect(activePreset(changed)).toBeNull()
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

describe('ensureLayerVisible', () => {
  it('schaltet die Ebene ein und lässt alle anderen unverändert', () => {
    const before = setLayer(changed, 'leads', false)
    const { state, changed: didChange } = ensureLayerVisible(before, 'leads')
    expect(didChange).toBe(true)
    expect(state.layers).toEqual({ ...before.layers, leads: true })
    expect(state.analysis).toEqual(before.analysis)
    expect(state.openSection).toBe(before.openSection)
  })

  it('meldet keine Änderung, wenn die Ebene schon an ist', () => {
    const result = ensureLayerVisible(changed, 'customers')
    expect(result.changed).toBe(false)
    expect(result.state).toBe(changed)
  })
})

describe('chooseAnalysis', () => {
  const wein = { metric: 'cropType', crop: 'Wein', series: null }
  const rasterAus = setLayer(defaultState(), 'marketGrid', false)

  it('eine neue Kennzahl blendet das ausgeschaltete Marktraster ein und lässt den Rest', () => {
    const { state, layerShown } = chooseAnalysis(rasterAus, wein)
    expect(layerShown).toBe(true)
    expect(state.analysis).toEqual(wein)
    expect(state.layers).toEqual({ ...rasterAus.layers, marketGrid: true })
    expect(ANALYSIS_LAYER).toBe('marketGrid')
  })

  it('auch ein Wechsel von Kultur oder Serie zählt als neue Auswahl', () => {
    const start = setAnalysis(rasterAus, wein)
    expect(chooseAnalysis(start, { ...wein, crop: 'Mais' }).layerShown).toBe(true)
    expect(chooseAnalysis(start, { ...wein, series: '6R' }).layerShown).toBe(true)
  })

  it('die gespeicherte Auswahl wiederherstellen lässt das Raster aus', () => {
    const { state, layerShown } = chooseAnalysis(setAnalysis(rasterAus, wein), { ...wein })
    expect(layerShown).toBe(false)
    expect(state.layers.marketGrid).toBe(false)
  })

  it('ist das Raster schon an, ändert sich nur die Analyse', () => {
    const { state, layerShown } = chooseAnalysis(defaultState(), wein)
    expect(layerShown).toBe(false)
    expect(state.layers).toEqual(defaultState().layers)
    expect(state.analysis).toEqual(wein)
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

const visibleKeys = (state: KartenmenueState) => LAYER_KEYS.filter((key) => state.layers[key])

describe('Alle aus', () => {
  it('clearAll blendet alle Ebenen aus und leert die Analyse, offener Bereich und Gruppen bleiben', () => {
    const state = clearAll(changed)
    expect(visibleKeys(state)).toEqual([])
    expect(state.analysis).toBeNull()
    expect(state.openSection).toBe('ebenen')
    expect(state.expandedGroups).toEqual(['gebiete'])
  })

  it('clearSection ebenen blendet alle Ebenen aus und lässt die Analyse in Ruhe', () => {
    const state = clearSection(changed, 'ebenen')
    expect(visibleKeys(state)).toEqual([])
    expect(state.analysis).toEqual(changed.analysis)
  })

  it('clearSection analyse leert nur die Analyse', () => {
    const state = clearSection(changed, 'analyse')
    expect(state.analysis).toBeNull()
    expect(state.layers).toEqual(changed.layers)
  })

  it('clearSection fahrzeit blendet nur Fahrzeitzonen und Versorgungslücken aus', () => {
    const state = clearSection(changed, 'fahrzeit')
    expect(state.layers).toEqual({ ...changed.layers, isochrones: false, coverageGaps: false })
    expect(state.analysis).toEqual(changed.analysis)
  })

  it('Empfehlungen haben nichts zum Ausblenden', () => {
    expect(isClearable('empfehlungen')).toBe(false)
    expect(isClearable('ebenen')).toBe(true)
    expect(clearSection(changed, 'empfehlungen')).toBe(changed)
  })
})

describe('countActive', () => {
  it('zählt die sichtbaren Ebenen des Standards', () => {
    const visible = LAYER_KEYS.filter((key) => defaultLayers()[key]).length
    expect(countActive(defaultState())).toEqual({ ebenen: visible, analyse: false, fahrzeit: true })
  })

  it('zeigt nach „Alle aus“ nichts mehr an', () => {
    expect(countActive(clearAll(changed))).toEqual({ ebenen: 0, analyse: false, fahrzeit: false })
  })

  it('zählt sichtbare Ebenen, Analyse und Fahrzeit', () => {
    const state = setAnalysis(clearAll(changed), { metric: 'x', crop: null, series: null })
    expect(countActive(setLayer(state, 'isochrones', true))).toEqual({ ebenen: 1, analyse: true, fahrzeit: true })
    expect(countActive(setLayer(state, 'customers', true))).toEqual({ ebenen: 1, analyse: true, fahrzeit: false })
  })

  it('Ebenen, die es in der Ansicht nicht gibt, zählen nicht', () => {
    const state = setLayer(clearAll(changed), 'coverageGaps', true)
    expect(countActive(state)).toEqual({ ebenen: 1, analyse: false, fahrzeit: true })
    expect(countActive(state, ['coverageGaps'])).toEqual({ ebenen: 0, analyse: false, fahrzeit: false })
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

  it('ein Zustand von vor dem Marktraster-Schalter lädt und zeigt das Raster', () => {
    const alt = { ...changed, layers: { ...changed.layers } } as Record<string, unknown>
    delete (alt.layers as Record<string, unknown>).marketGrid
    const state = parse(JSON.parse(JSON.stringify(alt)))
    expect(state.layers).toEqual({ ...changed.layers, marketGrid: true })
    expect(state.analysis).toEqual(changed.analysis)
  })

  it('clearAll schaltet auch das Marktraster aus', () => {
    expect(clearAll(defaultState()).layers.marketGrid).toBe(false)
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

describe('Eine Karte für beide Rollen (#194)', () => {
  it('startet je Rolle mit eigenen Ebenen, ohne Rolle wie bisher', () => {
    expect(activePreset(startState('sales'))).toBe('gebiet')
    expect(activePreset(startState('dealer'))).toBe('standard')
    expect(startState()).toEqual(defaultState())
  })

  it('bietet je Rolle die passenden Vorlagen, den Startzustand zuerst', () => {
    expect(presetsFuer('sales').map((p) => p.label)).toEqual([
      'Mein Gebiet', 'Wo sind Marktlücken?', 'Wie ist mein Gebiet abgedeckt?', 'Wo ist der Wettbewerb?', 'Standardansicht'
    ])
    expect(presetsFuer('dealer').map((p) => p.label)).toEqual([
      'Lagebild', 'Wo sind Marktlücken?', 'Wie ist mein Gebiet abgedeckt?', 'Wo ist der Wettbewerb?'
    ])
    expect(presetsFuer().map((p) => p.id)).not.toContain('gebiet')
  })

  it('Rollenwechsel: unveränderte Ebenen folgen der Rolle, eigene Einstellungen bleiben', () => {
    expect(activePreset(wechsleRolle(startState('sales'), 'sales', 'dealer'))).toBe('standard')
    expect(activePreset(wechsleRolle(startState('dealer'), 'dealer', 'sales'))).toBe('gebiet')
    const eigene = setLayer(startState('sales'), 'whiteSpots', true)
    expect(wechsleRolle(eigene, 'sales', 'dealer')).toBe(eigene)
  })

  it('Fahrzeit zeigen: Zonen und Lücken an, Bereich offen, alles andere unverändert', () => {
    const vorher = setLayer(setLayer(startState('dealer'), 'coverageGaps', false), 'leads', false)
    const nachher = zeigeFahrzeit(vorher)
    expect(nachher.openSection).toBe('fahrzeit')
    expect(nachher.layers).toEqual({ ...vorher.layers, isochrones: true, coverageGaps: true })
  })
})
