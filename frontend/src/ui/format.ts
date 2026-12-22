import type { Protocol, StopStatus } from '../api/terramaxApi'

// Kleine Formatierer für Datum und Status, gemeinsam für alle Ansichten.

export function datum(iso: string | null | undefined): string {
  if (!iso) return '–'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('de-AT')
}

export function ort(postalCode: string | null, city: string | null): string {
  return [postalCode, city].filter(Boolean).join(' ') || '–'
}

export const STATUS_LABEL: Record<string, string> = {
  LEAD: 'Lead',
  QUALIFIED: 'Qualifiziert',
  LOST: 'Verloren',
  CUSTOMER: 'Kunde',
}

export const QUELLE_LABEL: Record<string, string> = {
  MESSE: 'Messe',
  BESUCH: 'Besuch',
  MANUELL: 'Manuell',
}

export const TOUR_STATUS_LABEL: Record<string, string> = {
  planned: 'geplant',
  in_progress: 'läuft',
  completed: 'abgeschlossen',
  discarded: 'verworfen',
  aborted: 'abgebrochen',
}

/** Farbe des Tour-Status (Klasse von .tag) */
export const TOUR_STATUS_TAG: Record<string, string> = {
  planned: 'info',
  in_progress: 'info',
  completed: 'good',
  discarded: '',
  aborted: 'crit',
}

/** Status eines Halts, dieselben Begriffe wie in der Besuchstour */
export const HALT_STATUS_LABEL: Record<StopStatus, string> = {
  DOKUMENTIERT: 'dokumentiert',
  UEBERSPRUNGEN: 'übersprungen',
  OFFEN: 'offen',
}

export const HALT_STATUS_TAG: Record<StopStatus, string> = {
  DOKUMENTIERT: 'good',
  UEBERSPRUNGEN: 'warn',
  OFFEN: 'info',
}

export function uhrzeit(iso: string | null | undefined): string {
  if (!iso) return '–'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })
}

/** Besuchszeit eines Halts: „09:10–09:45“, nur ein Ende oder „–“ */
export function besuchszeit(startedAt: string | null, finishedAt: string | null): string {
  if (startedAt && finishedAt) return `${uhrzeit(startedAt)}–${uhrzeit(finishedAt)}`
  if (startedAt) return `seit ${uhrzeit(startedAt)}`
  if (finishedAt) return `bis ${uhrzeit(finishedAt)}`
  return '–'
}

/** Heutiges Datum als JJJJ-MM-TT in Ortszeit (toISOString wäre UTC und nach Mitternacht noch der Vortag) */
export function heuteLokal(jetzt = new Date()): string {
  return new Date(jetzt.getTime() - jetzt.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export type FollowUpStatus = 'offen' | 'ueberfaellig' | 'erledigt'

/** Follow-up eines Protokolls: null ohne Follow-up; heute als JJJJ-MM-TT */
export function followUpStatus(p: Protocol, heute: string): FollowUpStatus | null {
  if (!p.followUpDate) return null
  if (p.followUpDoneAt) return 'erledigt'
  return p.followUpDate < heute ? 'ueberfaellig' : 'offen'
}

export const FOLLOW_UP_LABEL: Record<FollowUpStatus, string> = {
  offen: 'offen',
  ueberfaellig: 'überfällig',
  erledigt: 'erledigt',
}

export const FOLLOW_UP_TAG: Record<FollowUpStatus, string> = {
  offen: 'warn',
  ueberfaellig: 'crit',
  erledigt: 'good',
}
