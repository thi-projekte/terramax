import type { Konfidenzstufe } from '../konfidenz/datenquellen'
import { terramaxGet } from '../terramaxApi'

// Empfehlungen mit Konfidenz aus der unabhängigen Bewertung (#131). Formate wie im terramax-service.

/** Bewertung durch das zweite Modell (LLM as a Judge). Ohne Bewertung: Stufe „unbekannt“, Note und Grund null. */
export type Bewertung = Readonly<{
  level: Konfidenzstufe
  /** Note 1 bis 10 */
  score: number | null
  reason: string | null
}>

/** Eine Empfehlung zum Besuchsplan (GET /tours/{id}/recommendations). */
export type Empfehlung = Readonly<{
  customerId: number
  name: string | null
  region: string | null
  rank: number
  reason: string | null
  basedOn: readonly string[]
  confidence: Bewertung
}>

export type TourEmpfehlungen = Readonly<{
  tourId: number
  planId: string | null
  /** false: es gab keine Bewertung, überall „unbekannt“ */
  judged: boolean
  /** Kunden der Tour */
  visits: readonly Empfehlung[]
  /** Für „Mehr anzeigen“, beste Note zuerst */
  alternatives: readonly Empfehlung[]
  /** Anzahl ausgeblendeter, zu schwach bewerteter Empfehlungen */
  hidden: number
}>

export function tourEmpfehlungen(tourId: number): Promise<TourEmpfehlungen> {
  return terramaxGet<TourEmpfehlungen>(`/tours/${encodeURIComponent(tourId)}/recommendations`)
}

/** „1 Hinweis“ / „2 Hinweise“ */
export function anzahl(n: number, einzahl: string, mehrzahl: string): string {
  return `${n} ${n === 1 ? einzahl : mehrzahl}`
}
