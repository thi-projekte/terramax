// Ansichten und Seitenleiste nach dem Vision-Prototyp (docs/vision/TerraMax_Interactive.html, NAV).
// Die gewählte Ansicht steht im URL-Hash (#/leads), damit Neuladen, Zurück-Taste und Links funktionieren.

export type Mode = 'sales' | 'dealer'

export type ViewId =
  | 'cockpit'
  | 'karte'
  | 'leads'
  | 'tour'
  | 'protokolle'
  | 'aufgaben'
  | 'lagebild'
  | 'strategie'
  | 'erreichbarkeit'
  | 'standort'
  | 'steuerung'
  | 'touren'
  | 'quellen'
  | 'mitteilungen'
  | 'modell'

export type NavEntry = {
  id: ViewId
  icon: string
  label: string
  /** null = für beide Rollen ("Gemeinsam") */
  mode: Mode | null
  /** Auch in diesem Bereich erreichbar, ohne eigenen Menüeintrag (#192) */
  auch?: Mode[]
}

export const NAV: NavEntry[] = [
  { id: 'cockpit', icon: '⌂', label: 'Cockpit', mode: 'sales' },
  { id: 'karte', icon: '⬡', label: 'Marktkarte', mode: 'sales' },
  { id: 'leads', icon: '◇', label: 'Leads', mode: 'sales', auch: ['dealer'] },
  { id: 'tour', icon: '➜', label: 'Besuchstour', mode: 'sales' },
  { id: 'protokolle', icon: '🎙', label: 'Protokolle', mode: 'sales' },
  { id: 'aufgaben', icon: '✓', label: 'Aufgaben', mode: 'sales' },
  { id: 'lagebild', icon: '⌂', label: 'Lagebild', mode: 'dealer' },
  { id: 'strategie', icon: '⬡', label: 'Strategische Karte', mode: 'dealer' },
  { id: 'erreichbarkeit', icon: '◔', label: 'Erreichbarkeit & Händler', mode: 'dealer' },
  { id: 'standort', icon: '■', label: 'Standortsimulation', mode: 'dealer' },
  { id: 'steuerung', icon: '👥', label: 'Vertriebssteuerung', mode: 'dealer' },
  { id: 'touren', icon: '➜', label: 'Touren', mode: 'dealer' },
  { id: 'quellen', icon: '⬈', label: 'Lead-Quellen', mode: 'dealer' },
  // Für alle (#191): Hinweise der Woche fürs Team, neue Leads für den Dealer Principal
  { id: 'mitteilungen', icon: '✉', label: 'Mitteilungen', mode: null },
  { id: 'modell', icon: 'ƒ', label: 'Bewertungsmodell', mode: null },
]

export const SECTION_LABEL: Record<Mode, string> = {
  sales: 'Vertrieb',
  dealer: 'Marktentwicklung',
}

export const START_VIEW: Record<Mode, ViewId> = {
  sales: 'cockpit',
  dealer: 'lagebild',
}

export const MODE_LABEL: Record<Mode, string> = {
  sales: 'Sales Professional',
  dealer: 'Dealer Principal',
}

// Alte Hashes aus der Reiter-Navigation (#karte, #tour, #erfassung) weiter unterstützen
const ALIAS: Record<string, ViewId> = { erfassung: 'leads' }

export function navEntry(id: ViewId): NavEntry {
  return NAV.find((n) => n.id === id)!
}

/** Darf die Ansicht im Bereich `mode` gezeigt werden? (eigener Bereich, „Gemeinsam“ oder `auch`) */
export function inMode(id: ViewId, mode: Mode): boolean {
  const entry = navEntry(id)
  return entry.mode === null || entry.mode === mode || (entry.auch?.includes(mode) ?? false)
}

export function viewFromHash(hash: string): ViewId | null {
  let id = hash.replace(/^#\/?/, '')
  id = ALIAS[id] ?? id
  return NAV.some((n) => n.id === id) ? (id as ViewId) : null
}

export function hashFor(id: ViewId): string {
  return `#/${id}`
}
