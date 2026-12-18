// KI-Einschätzung einer Region aus dem terramax-service (POST /regions/assessment, #186).
import { terramaxFetch } from '../api/terramaxApi'
import type { RegionFacts } from './regionFacts'

export type Stufe = 'hoch' | 'mittel' | 'niedrig'

/** RegionAssessmentDto */
export type RegionAssessment = {
  h3Index: string
  potentialLevel: Stufe
  potential: string
  hypothesis: string
  action: string
  limitation: string
  /** Fakten als „Bezeichnung: Wert“ */
  basedOn: string[]
  confidence: { level: Stufe; reason: string }
  generatedAt: string
  cached: boolean
  /** 2–3 passende John-Deere-Baureihen, beste zuerst; leer ohne Produktdaten */
  products: ProduktVorschlag[]
}

export type ProduktVorschlag = {
  series: string
  occasion: 'Ersatz' | 'Upsell' | 'Neukunden'
  reason: string
  /** was der Händler zuerst prüfen sollte */
  check: string
}

// Je Sitzung: gleiche Daten, gleiche Antwort; laufende Anfragen werden geteilt. Fehlschläge werden nicht
// gemerkt, damit ein erneutes Öffnen es noch einmal versucht. Der Service cacht zusätzlich serverseitig.
const anfragen = new Map<string, Promise<RegionAssessment>>()

export function fetchRegionAssessment(facts: RegionFacts): Promise<RegionAssessment> {
  const key = JSON.stringify(facts)
  let anfrage = anfragen.get(key)
  if (!anfrage) {
    anfrage = terramaxFetch<RegionAssessment>('/regions/assessment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: key
    })
    anfragen.set(key, anfrage)
    anfrage.catch(() => anfragen.delete(key))
  }
  return anfrage
}

/** Nur für Tests */
export function resetRegionAssessmentCache() {
  anfragen.clear()
}
