import type { Protocol } from '../api/terramaxApi'
import type { Kunde } from './engineApi'

// Fortschritt der Besuchstour (#180): Schritte eines Besuchs, Stand der Besuche und "einen Schritt zurück".
// Reine Funktionen ohne React und ohne Browser, damit sie sich mit "npm test" prüfen lassen (fortschritt.test.ts).

/** User Tasks eines Besuchs in der Reihenfolge des BPMN-Modells, mit kurzem Namen für die Schritt-Navigation. */
export const BESUCHS_SCHRITTE = [
  { key: 'Task_BesuchVorbereiten', label: 'Vorbereiten' },
  { key: 'Task_BesuchDurchfuehren', label: 'Besuch' },
  { key: 'Task_SprachnotizAufnehmen', label: 'Sprachnotiz' },
  { key: 'Task_ProtokollPruefen', label: 'Protokoll' },
] as const

export type BesuchsSchritt = (typeof BESUCHS_SCHRITTE)[number]['key']

/**
 * Was die Tour außer dem aktuellen Schritt zeigen kann: die Übersicht aller Besuche, die Rückfrage vor dem Abbrechen
 * oder einen erledigten Schritt.
 */
export type Ansicht = 'uebersicht' | 'abbrechen' | BesuchsSchritt

export type SchrittStand = 'erledigt' | 'aktuell' | 'offen'

export type BesuchStand = 'dokumentiert' | 'uebersprungen' | 'aktuell' | 'offen'

const index = (key: string) => BESUCHS_SCHRITTE.findIndex((s) => s.key === key)

export function istBesuchsSchritt(key: string): key is BesuchsSchritt {
  return index(key) >= 0
}

export function schrittName(key: string): string | undefined {
  return BESUCHS_SCHRITTE.find((s) => s.key === key)?.label
}

/** Stand jedes Schritts des laufenden Besuchs; leer, wenn gerade kein Besuch läuft (Plan prüfen, Abschluss). */
export function schrittStaende(aktuell: string): { key: BesuchsSchritt; label: string; stand: SchrittStand }[] {
  const aktuellerIndex = index(aktuell)
  if (aktuellerIndex < 0) return []
  return BESUCHS_SCHRITTE.map((s, i) => ({
    ...s,
    stand: i < aktuellerIndex ? 'erledigt' : i === aktuellerIndex ? 'aktuell' : 'offen',
  }))
}

/**
 * Lässt sich die Ansicht gerade zeigen? Übersicht und Abbrechen während eines Besuchs, Schritte nur, wenn sie im
 * laufenden Besuch schon erledigt sind (Nachlesen).
 */
export function zeigbar(ansicht: Ansicht, aktuell: string): boolean {
  if (!istBesuchsSchritt(aktuell)) return false
  return ansicht === 'uebersicht' || ansicht === 'abbrechen' || index(ansicht) < index(aktuell)
}

/**
 * Ein Bildschirm zurück: Protokoll → Sprachnotiz → Besuch → Vorbereiten → Übersicht. null, wenn es in der Tour davor
 * nichts gibt (Übersicht, Plan prüfen, Abschluss).
 */
export function vorheriger(bildschirm: string): Ansicht | null {
  const i = index(bildschirm)
  if (i < 0) return null
  return i === 0 ? 'uebersicht' : BESUCHS_SCHRITTE[i - 1].key
}

/** Stand eines Besuchs für die Übersicht. Den Halt in TerraMax gibt es nur als offen/dokumentiert/übersprungen. */
export function besuchStand(kunde: Kunde, aktuelleKundeId: string | undefined): BesuchStand {
  if (kunde.status === 'DOKUMENTIERT') return 'dokumentiert'
  if (kunde.status === 'UEBERSPRUNGEN') return 'uebersprungen'
  return kunde.kundeId === aktuelleKundeId ? 'aktuell' : 'offen'
}

export function zaehlen(plan: Kunde[]): { dokumentiert: number; uebersprungen: number; erledigt: number; gesamt: number } {
  const dokumentiert = plan.filter((k) => k.status === 'DOKUMENTIERT').length
  const uebersprungen = plan.filter((k) => k.status === 'UEBERSPRUNGEN').length
  return { dokumentiert, uebersprungen, erledigt: dokumentiert + uebersprungen, gesamt: plan.length }
}

// --- Reihenfolge während der Tour ---

/** Umsortieren geht nur, solange der aktuelle Besuch noch nicht begonnen hat (Gateway im BPMN-Modell). */
export function umsortierbar(aktuell: string): boolean {
  return aktuell === 'Task_BesuchVorbereiten'
}

/** Offene Besuche in Besuchsreihenfolge, der aktuelle zuerst. */
export function offeneBesuche(plan: Kunde[], aktuelleKundeId: string | undefined): string[] {
  const start = plan.findIndex((k) => k.kundeId === aktuelleKundeId)
  return start < 0 ? [] : plan.slice(start).map((k) => k.kundeId)
}

/** Neue Reihenfolge der offenen Besuche: dieser zuerst, die anderen wie bisher danach. */
export function vorziehen(offene: string[], kundeId: string): string[] {
  return [kundeId, ...offene.filter((id) => id !== kundeId)]
}

/** Neue Reihenfolge der offenen Besuche: der aktuelle ans Ende. */
export function nachHinten(offene: string[]): string[] {
  return [...offene.slice(1), ...offene.slice(0, 1)]
}

/**
 * Protokoll eines Besuchs aus den Protokollen der Tour: bevorzugt über die IDs aus der Tourübersicht der Engine, sonst
 * über den Kunden. Gibt es mehrere, das zuletzt gespeicherte.
 */
export function protokollFuer(protokolle: Protocol[], kundeId: string, protokollIds: number[] = []): Protocol | undefined {
  const perId = protokolle.filter((p) => protokollIds.includes(p.id))
  const passend = perId.length > 0 ? perId : protokolle.filter((p) => String(p.customerId) === kundeId)
  return passend.at(-1)
}
