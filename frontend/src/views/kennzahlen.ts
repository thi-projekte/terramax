import type { Protocol, Tour } from '../api/terramaxApi'

// Kennzahlen, die sich schon heute aus den vorhandenen Endpunkten berechnen lassen.

const TAG_MS = 24 * 60 * 60 * 1000

function heute(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/** Follow-ups aus Protokollen: fällig in den nächsten 7 Tagen (inkl. überfällige). */
export function faelligeFollowUps(protocols: Protocol[]): { faellig: number; ueberfaellig: number } {
  const start = heute().getTime()
  let faellig = 0
  let ueberfaellig = 0
  for (const p of protocols) {
    if (!p.followUpDate) continue
    const t = new Date(p.followUpDate).getTime()
    if (t < start) ueberfaellig++
    if (t < start + 7 * TAG_MS) faellig++
  }
  return { faellig, ueberfaellig }
}

/** Offene Halte in geplanten oder laufenden Touren. */
export function offeneBesuche(tours: Tour[]): number {
  return tours
    .filter((t) => t.status === 'planned' || t.status === 'in_progress')
    .reduce((sum, t) => sum + t.customers.filter((s) => s.status === 'OFFEN').length, 0)
}
