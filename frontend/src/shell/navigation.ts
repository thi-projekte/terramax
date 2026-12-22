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
  /** Liegt auf der gemeinsamen Karte (#194): Name des Reiters. Ohne Reiter ist die Ansicht eine eigene Seite */
  reiter?: string
  /** Kein eigener Eintrag in der Seitenleiste, dort ist dann „Karte“ markiert */
  nurReiter?: boolean
}

export const NAV: NavEntry[] = [
  { id: 'cockpit', icon: '⌂', label: 'Mein Gebiet', mode: 'sales', reiter: 'Mein Gebiet', nurReiter: true },
  { id: 'karte', icon: '⬡', label: 'Karte', mode: 'sales', reiter: 'Nur Karte' },
  { id: 'leads', icon: '◇', label: 'Leads', mode: 'sales', auch: ['dealer'], reiter: 'Leads & Kunden' },
  { id: 'tour', icon: '➜', label: 'Besuchstour', mode: 'sales' },
  { id: 'protokolle', icon: '🎙', label: 'Protokolle', mode: 'sales' },
  { id: 'aufgaben', icon: '✓', label: 'Aufgaben', mode: 'sales' },
  { id: 'lagebild', icon: '⌂', label: 'Lagebild', mode: 'dealer', reiter: 'Lagebild', nurReiter: true },
  { id: 'strategie', icon: '⬡', label: 'Karte', mode: 'dealer', reiter: 'Nur Karte' },
  {
    id: 'erreichbarkeit',
    icon: '◔',
    label: 'Erreichbarkeit & Standorte',
    mode: 'dealer',
    reiter: 'Erreichbarkeit & Standorte',
    nurReiter: true,
  },
  { id: 'steuerung', icon: '👥', label: 'Vertriebssteuerung', mode: 'dealer' },
  { id: 'touren', icon: '➜', label: 'Touren', mode: 'dealer' },
  { id: 'quellen', icon: '⬈', label: 'Lead-Quellen', mode: 'dealer' },
  // Für alle (#191): Hinweise der Woche fürs Team, neue Leads für den Dealer Principal. Eigene Seite ohne Karte,
  // „Auf der Karte zeigen“ führt von dort zur Karte
  { id: 'mitteilungen', icon: '✉', label: 'Alle Mitteilungen', mode: null },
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

/** Die Karte ohne Bereich daneben, je Rolle (#194). Eigene Adressen, weil die Links aus dem MCP-Server sie nutzen */
export const KARTE: Record<Mode, ViewId> = {
  sales: 'karte',
  dealer: 'strategie',
}

// Alte Hashes aus der Reiter-Navigation (#karte, #tour, #erfassung) weiter unterstützen. Die Standortsimulation ist
// seit #194 ein Werkzeug im Bereich „Erreichbarkeit & Standorte“.
const ALIAS: Record<string, ViewId> = { erfassung: 'leads', standort: 'erreichbarkeit' }

export function navEntry(id: ViewId): NavEntry {
  return NAV.find((n) => n.id === id)!
}

/** Darf die Ansicht im Bereich `mode` gezeigt werden? (eigener Bereich, „Gemeinsam“ oder `auch`) */
export function inMode(id: ViewId, mode: Mode): boolean {
  const entry = navEntry(id)
  return entry.mode === null || entry.mode === mode || (entry.auch?.includes(mode) ?? false)
}

/** Liegt die Ansicht auf der gemeinsamen Karte? */
export function liegtAufKarte(id: ViewId): boolean {
  return navEntry(id).reiter !== undefined
}

/** Karte ohne Bereich daneben */
export function istNurKarte(id: ViewId): boolean {
  return Object.values(KARTE).includes(id)
}

/** Gehört die Ansicht zur Rolle, oder ist sie dort nur über `auch` erreichbar? */
function eigene(entry: NavEntry, mode: Mode): boolean {
  return entry.mode === mode || entry.mode === null
}

/** Reiter über der Karte: Bereiche der Rolle, dann eine nur über `auch` offene Ansicht (`aktuell`), zuletzt „Nur Karte“ */
export function kartenReiter(mode: Mode, aktuell: ViewId): NavEntry[] {
  const reiter = NAV.filter((n) => n.reiter && eigene(n, mode))
  const gast = NAV.filter((n) => n.id === aktuell && !eigene(n, mode))
  return [...reiter.filter((n) => !istNurKarte(n.id)), ...gast, ...reiter.filter((n) => istNurKarte(n.id))]
}

/** Eintrag der Seitenleiste, zu dem die Ansicht gehört: „Karte“ für Bereiche ohne eigenen Eintrag bei dieser Rolle */
export function menueEintrag(id: ViewId, mode: Mode): ViewId {
  const entry = navEntry(id)
  return entry.nurReiter || (entry.reiter && !eigene(entry, mode)) ? KARTE[mode] : id
}

/** Steht die URL auf einer Ansicht mit Karte? Nur dann gelten Kartenlinks (?mapConfig=…) */
export function istKartenHash(hash: string): boolean {
  const id = viewFromHash(hash)
  return id !== null && liegtAufKarte(id)
}

export function viewFromHash(hash: string): ViewId | null {
  let id = hash.replace(/^#\/?/, '')
  id = ALIAS[id] ?? id
  return NAV.some((n) => n.id === id) ? (id as ViewId) : null
}

export function hashFor(id: ViewId): string {
  return `#/${id}`
}
