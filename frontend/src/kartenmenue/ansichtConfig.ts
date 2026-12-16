// config einer gespeicherten Kartenansicht (#188), versioniert: { version: 1, layers, analysis, kamera }.
// layers und analysis wie im Menüzustand (menuState.ts), kamera wie in kamera.ts. Das Backend speichert das Objekt
// unverändert; geprüft wird beim Laden, mit derselben Ergänzungslogik wie der gemerkte Menüzustand.

import { parseKamera, type Kamera } from './kamera'
import {
  parseAnalysis,
  parseLayers,
  sameAnalysis,
  sameLayers,
  type AnalysisSelection,
  type KartenmenueState,
  type LayerVisibility
} from './menuState'

export const ANSICHT_CONFIG_VERSION = 1

export type AnsichtConfig = Readonly<{
  version: typeof ANSICHT_CONFIG_VERSION
  layers: LayerVisibility
  analysis: AnalysisSelection | null
  /** null, wenn beim Speichern kein Kartenausschnitt bekannt war; dann bleibt die Kamera beim Laden stehen */
  kamera: Kamera | null
}>

/** Aktueller Kartenstand als config zum Speichern. */
export function toConfig(state: KartenmenueState, kamera: Kamera | null): AnsichtConfig {
  return {
    version: ANSICHT_CONFIG_VERSION,
    layers: { ...state.layers },
    analysis: state.analysis,
    kamera
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Liest die config einer Ansicht. Unbekannte Ebenen werden ignoriert, fehlende mit dem Standard ergänzt,
 * eine ungültige Analyse oder Kamera fällt weg. Kein Objekt oder eine fremde Version ergibt null.
 */
export function parseConfig(value: unknown): AnsichtConfig | null {
  if (!isRecord(value) || value.version !== ANSICHT_CONFIG_VERSION || !isRecord(value.layers)) return null
  return {
    version: ANSICHT_CONFIG_VERSION,
    layers: parseLayers(value.layers),
    analysis: parseAnalysis(value.analysis),
    kamera: parseKamera(value.kamera)
  }
}

/**
 * true, wenn der Menüzustand der Ansicht entspricht (Ebenen und Analyse, analog activePreset).
 * Die Kamera zählt nicht: Wer nach dem Laden etwas verschiebt, schaut immer noch dieselbe Ansicht an.
 */
export function matchesConfig(state: KartenmenueState, config: AnsichtConfig | null): boolean {
  return config !== null && sameLayers(state.layers, config.layers) && sameAnalysis(state.analysis, config.analysis)
}
