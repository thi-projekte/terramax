// Zustand des Kartenmenüs (#185) als reine Funktionen. Grundlage für benannte Ansichten (#188),
// den MCP-Zugriff (#189) und die zentrale Karte (#194): deshalb ohne React, Mapbox und localStorage.

import type { Mode } from '../shell/navigation'
import { GROUP_IDS, LAYER_CATALOG, LAYER_KEYS, type GroupId, type LayerKey } from './layerCatalog'

export const SECTION_IDS = ['ebenen', 'analyse', 'empfehlungen', 'fahrzeit'] as const
export type SectionId = (typeof SECTION_IDS)[number]

export type LayerVisibility = Readonly<Record<LayerKey, boolean>>

/** Auswahl im Bereich Analyse; null heißt: keine Kennzahl gewählt, Karte wie nach dem Laden */
export type AnalysisSelection = Readonly<{
  metric: string
  crop: string | null
  series: string | null
}>

export type KartenmenueState = Readonly<{
  version: 1
  layers: LayerVisibility
  analysis: AnalysisSelection | null
  openSection: SectionId | null
  expandedGroups: readonly GroupId[]
  /** Block „Ansichten“ im Bereich Ebenen aufgeklappt */
  viewsExpanded: boolean
}>

export type PresetId = 'gebiet' | 'marktluecken' | 'abdeckung' | 'wettbewerb' | 'standard'

export type Preset = Readonly<{
  id: PresetId
  label: string
  layers: LayerVisibility
  /** nur für diese Rolle; ohne Angabe für alle */
  rolle?: Mode
}>

export function defaultLayers(): LayerVisibility {
  return Object.fromEntries(LAYER_CATALOG.map((def) => [def.key, def.defaultVisible])) as Record<LayerKey, boolean>
}

export function defaultState(): KartenmenueState {
  return {
    version: 1,
    layers: defaultLayers(),
    analysis: null,
    openSection: null,
    expandedGroups: [...GROUP_IDS],
    viewsExpanded: true
  }
}

/** Nur die genannten Ebenen sind sichtbar. */
function only(...visible: LayerKey[]): LayerVisibility {
  return Object.fromEntries(LAYER_KEYS.map((key) => [key, visible.includes(key)])) as Record<LayerKey, boolean>
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'gebiet',
    label: 'Mein Gebiet',
    layers: only('territories', 'marketGrid', 'customers', 'leads', 'johnDeere', 'coverageGaps'),
    rolle: 'sales'
  },
  {
    id: 'marktluecken',
    label: 'Wo sind Marktlücken?',
    layers: only('whiteSpots', 'marketGrid', 'customers', 'johnDeere')
  },
  {
    id: 'abdeckung',
    label: 'Wie ist mein Gebiet abgedeckt?',
    layers: only('territories', 'customers', 'leads', 'johnDeere', 'isochrones', 'coverageGaps')
  },
  {
    id: 'wettbewerb',
    label: 'Wo ist der Wettbewerb?',
    layers: only('territories', 'competitor', 'mixedCompetitor', 'johnDeere')
  },
  {
    id: 'standard',
    label: 'Standardansicht',
    layers: defaultLayers()
  }
]

/** Womit die Karte je Rolle startet (#194): dieselbe Karte, andere Ebenen */
const START_PRESET: Readonly<Record<Mode, PresetId>> = { sales: 'gebiet', dealer: 'standard' }

function startLayers(rolle: Mode): LayerVisibility {
  return PRESETS.find((p) => p.id === START_PRESET[rolle])!.layers
}

/** Startzustand einer Rolle, wenn noch nichts gespeichert ist */
export function startState(rolle?: Mode): KartenmenueState {
  return rolle ? { ...defaultState(), layers: { ...startLayers(rolle) } } : defaultState()
}

/** Vorlagen einer Rolle, der Startzustand zuerst. Für den Dealer Principal heißt die Standardansicht „Lagebild“. */
export function presetsFuer(rolle?: Mode): readonly Preset[] {
  if (!rolle) return PRESETS.filter((p) => !p.rolle)
  const start = START_PRESET[rolle]
  return PRESETS.filter((p) => !p.rolle || p.rolle === rolle)
    .map((p) => (rolle === 'dealer' && p.id === 'standard' ? { ...p, label: 'Lagebild' } : p))
    .sort((a, b) => Number(b.id === start) - Number(a.id === start))
}

/**
 * Rollenwechsel auf derselben Karte: Wer nichts verstellt hat, bekommt den Startzustand der neuen Rolle.
 * Eigene Einstellungen bleiben, wie sie sind.
 */
export function wechsleRolle(state: KartenmenueState, alt: Mode, neu: Mode): KartenmenueState {
  return sameLayers(state.layers, startLayers(alt)) ? { ...state, layers: { ...startLayers(neu) } } : state
}

/** Fahrzeitzonen und Versorgungslücken einblenden und den Bereich dazu öffnen („Erreichbarkeit & Standorte“) */
export function zeigeFahrzeit(state: KartenmenueState): KartenmenueState {
  return { ...setLayer(setLayer(state, 'isochrones', true), 'coverageGaps', true), openSection: 'fahrzeit' }
}

export function applyPreset(state: KartenmenueState, id: PresetId): KartenmenueState {
  const preset = PRESETS.find((p) => p.id === id)
  return preset ? { ...state, layers: { ...preset.layers } } : state
}

export function sameLayers(a: LayerVisibility, b: LayerVisibility): boolean {
  return LAYER_KEYS.every((key) => a[key] === b[key])
}

/** Preset, dessen Ebenen genau dem Zustand entsprechen, sonst null. */
export function activePreset(state: KartenmenueState): PresetId | null {
  return PRESETS.find((p) => sameLayers(p.layers, state.layers))?.id ?? null
}

export function setLayer(state: KartenmenueState, key: LayerKey, visible: boolean): KartenmenueState {
  return { ...state, layers: { ...state.layers, [key]: visible } }
}

/**
 * Schaltet eine Ebene ein, ohne andere zu ändern (z. B. „Auf der Karte zeigen“ aus der Glocke).
 * changed ist false, wenn sie schon an war; dann ist state unverändert dasselbe Objekt.
 */
export function ensureLayerVisible(
  state: KartenmenueState,
  key: LayerKey
): Readonly<{ state: KartenmenueState; changed: boolean }> {
  if (state.layers[key]) return { state, changed: false }
  return { state: setLayer(state, key, true), changed: true }
}

export function setAnalysis(state: KartenmenueState, analysis: AnalysisSelection | null): KartenmenueState {
  return { ...state, analysis }
}

export function sameAnalysis(a: AnalysisSelection | null, b: AnalysisSelection | null): boolean {
  return a?.metric === b?.metric && a?.crop === b?.crop && a?.series === b?.series
}

/** Ebene, in der die Analyse ihre Kennzahl einfärbt */
export const ANALYSIS_LAYER: LayerKey = 'marketGrid'

/**
 * Übernimmt eine Auswahl aus dem Bereich Analyse. Ist es eine neue Auswahl, wird das Marktraster eingeblendet,
 * sonst sähe man die Einfärbung nicht (wie ensureLayerVisible bei „Auf der Karte zeigen“). Das Wiederherstellen
 * der gespeicherten Auswahl (gleiche Auswahl) lässt die Ebene, wie sie ist.
 */
export function chooseAnalysis(
  state: KartenmenueState,
  analysis: AnalysisSelection
): Readonly<{ state: KartenmenueState; layerShown: boolean }> {
  if (sameAnalysis(state.analysis, analysis)) return { state: setAnalysis(state, analysis), layerShown: false }
  const shown = ensureLayerVisible(setAnalysis(state, analysis), ANALYSIS_LAYER)
  return { state: shown.state, layerShown: shown.changed }
}

/** Öffnet einen Bereich; ist er schon offen, wird er geschlossen. */
export function toggleSection(state: KartenmenueState, section: SectionId): KartenmenueState {
  return { ...state, openSection: state.openSection === section ? null : section }
}

export function closeSection(state: KartenmenueState): KartenmenueState {
  return { ...state, openSection: null }
}

export function toggleGroup(state: KartenmenueState, group: GroupId): KartenmenueState {
  const expanded = state.expandedGroups.includes(group)
    ? state.expandedGroups.filter((g) => g !== group)
    : [...state.expandedGroups, group]
  return { ...state, expandedGroups: expanded }
}

/** Klappt den Block „Ansichten“ im Bereich Ebenen auf bzw. zu. */
export function toggleViews(state: KartenmenueState): KartenmenueState {
  return { ...state, viewsExpanded: !state.viewsExpanded }
}

/** Übernimmt Ebenen und Analyse einer gespeicherten Ansicht (#188); offener Bereich und Klappzustände bleiben. */
export function applyView(
  state: KartenmenueState,
  view: Readonly<{ layers: LayerVisibility; analysis: AnalysisSelection | null }>
): KartenmenueState {
  return { ...state, layers: { ...view.layers }, analysis: view.analysis }
}

/**
 * Sichtbarkeit, die auf der Karte gilt: Ebenen, die es in der Ansicht nicht gibt (z. B. Versorgungslücken ohne
 * Bereich Fahrzeit), bleiben aus. Der gemerkte Zustand selbst bleibt unverändert.
 */
export function effectiveLayers(layers: LayerVisibility, hidden: readonly LayerKey[]): LayerVisibility {
  if (hidden.length === 0) return layers
  const result: Record<LayerKey, boolean> = { ...layers }
  for (const key of hidden) result[key] = false
  return result
}

/** Alle Ebenen aus, keine Kennzahl („Alle aus“). Offener Bereich und Gruppen bleiben, den Standard gibt es als Preset. */
export function clearAll(state: KartenmenueState): KartenmenueState {
  return { ...state, layers: only(), analysis: null }
}

/** Bereiche, die etwas zum Ausblenden haben */
export function isClearable(section: SectionId): boolean {
  return section !== 'empfehlungen'
}

const FAHRZEIT_LAYERS: readonly LayerKey[] = ['isochrones', 'coverageGaps']

/** Blendet nur den Inhalt eines Bereichs aus. */
export function clearSection(state: KartenmenueState, section: SectionId): KartenmenueState {
  switch (section) {
    case 'ebenen':
      return { ...state, layers: only() }
    case 'analyse':
      return { ...state, analysis: null }
    case 'fahrzeit': {
      const layers: Record<LayerKey, boolean> = { ...state.layers }
      for (const key of FAHRZEIT_LAYERS) layers[key] = false
      return { ...state, layers }
    }
    default:
      return state
  }
}

export type ActiveCounts = Readonly<{
  /** Ebenen, die gerade sichtbar sind */
  ebenen: number
  /** true, wenn eine Kennzahl, Kultur oder Serie gewählt ist */
  analyse: boolean
  /** true, wenn Fahrzeitzonen oder Versorgungslücken sichtbar sind */
  fahrzeit: boolean
}>

/**
 * Grundlage der Badges an der Leiste: was gerade auf der Karte zu sehen ist. Nach „Alle aus“ also kein Badge.
 * Ebenen, die es in der Ansicht nicht gibt (hidden), zählen nicht mit.
 */
export function countActive(state: KartenmenueState, hidden: readonly LayerKey[] = []): ActiveCounts {
  const layers = effectiveLayers(state.layers, hidden)
  return {
    ebenen: LAYER_KEYS.filter((key) => layers[key]).length,
    analyse: state.analysis !== null,
    fahrzeit: FAHRZEIT_LAYERS.some((key) => layers[key])
  }
}

export function serialize(state: KartenmenueState): string {
  return JSON.stringify(state)
}

// ---------- Einlesen mit Prüfung ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return (list as readonly unknown[]).includes(value)
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

export function parseLayers(value: unknown): LayerVisibility {
  const layers: Record<LayerKey, boolean> = { ...defaultLayers() }
  if (!isRecord(value)) return layers
  for (const key of LAYER_KEYS) {
    const visible = value[key]
    if (typeof visible === 'boolean') layers[key] = visible
  }
  return layers
}

export function parseAnalysis(value: unknown): AnalysisSelection | null {
  if (!isRecord(value) || typeof value.metric !== 'string' || value.metric === '') return null
  return { metric: value.metric, crop: optionalString(value.crop), series: optionalString(value.series) }
}

function parseGroups(value: unknown): GroupId[] {
  if (!Array.isArray(value)) return [...GROUP_IDS]
  return GROUP_IDS.filter((group) => value.includes(group))
}

/**
 * Liest einen gespeicherten Zustand. Alles außer Version 1 ergibt den Standard. Unbekannte Keys werden ignoriert,
 * fehlende oder ungültige Werte mit dem Standard ergänzt. So laden auch Zustände von vor einer neuen Ebene
 * (z. B. ohne marketGrid), die Ebene hat dann ihren Standard.
 */
export function parse(value: unknown): KartenmenueState {
  if (!isRecord(value) || value.version !== 1) return defaultState()
  return {
    version: 1,
    layers: parseLayers(value.layers),
    analysis: parseAnalysis(value.analysis),
    openSection: includes(SECTION_IDS, value.openSection) ? value.openSection : null,
    expandedGroups: parseGroups(value.expandedGroups),
    viewsExpanded: typeof value.viewsExpanded === 'boolean' ? value.viewsExpanded : true
  }
}
