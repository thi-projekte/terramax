import { ALERT_WEEKLY, LEAD_CAPTURED } from '../api/notificationApi'

// Arten von Mitteilungen (#191): eine Liste aus dem notification-service, in Glocke und Ansicht „Mitteilungen“ je Art
// ein Abschnitt. Eine neue Art braucht einen Eintrag hier und einen Fall in darstellung.tsx; Glocke und Seite folgen
// von selbst, ohne Änderungen an zwei Stellen.
export type Art = 'hinweis' | 'lead'

export type ArtInfo = Readonly<{
  /** Event-Typ aus Kafka */
  typ: string
  /** Überschrift des Abschnitts */
  abschnitt: string
  /** höchstens so viele zeigt die Glocke, der Rest steht in der Ansicht „Mitteilungen“ */
  maxGlocke: number
  /** Text im leeren Abschnitt; null: leeren Abschnitt nicht zeigen (z. B. „Leads“ für Sales) */
  leerText: string | null
}>

export const ARTEN: Record<Art, ArtInfo> = {
  hinweis: { typ: ALERT_WEEKLY, abschnitt: 'Hinweise der Woche', maxGlocke: 3, leerText: 'Diese Woche gibt es keine Hinweise.' },
  lead: { typ: LEAD_CAPTURED, abschnitt: 'Leads', maxGlocke: 3, leerText: null },
}

/** Reihenfolge der Abschnitte */
export const REIHENFOLGE: readonly Art[] = ['lead', 'hinweis']
