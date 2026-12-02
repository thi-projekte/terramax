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
