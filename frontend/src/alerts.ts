import type { Bewertung } from './empfehlung/empfehlung'
import type { KartenFokus } from './kartenFokus'
import { ebeneFuerBetrieb } from './kartenmenue/fokusEbene'

// Wöchentliche Hinweise (#24) mit Konfidenz (#131). Die Hinweise erzeugt der terramax-service jeden Montag aus den
// echten Daten des Händlers und schickt sie über Kafka an den notification-service (#191).

export type AlertKind = 'follow_up' | 'skipped_visit' | 'new_lead' | 'long_unvisited'

export type Alert = Readonly<{
    /** stabil innerhalb der Woche */
    id: string
    kind: AlertKind
    /** z. B. „Folgetermin“ */
    label: string
    customerId: number
    customerName: string | null
    region: string | null
    /** Lead aus der Schnellerfassung */
    lead: boolean
    /** was zu tun ist und warum */
    reason: string
    basedOn: readonly string[]
    /** Datenquelle, z. B. „Besuchsprotokoll“ */
    source: string
    confidence: Bewertung
    /** für „Auf der Karte zeigen“, null ohne Koordinaten */
    latitude: number | null
    longitude: number | null
    /** Link ins CRM, null ohne Link */
    crmUrl: string | null
}>

/** Datum als JJJJ-MM-TT in lokaler Zeit (toISOString würde nach UTC umrechnen). */
export function isoDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
}

/** Ziel für „Auf der Karte zeigen“ (Glocke und Mitteilungen), null ohne Koordinaten */
export function kartenZiel(alert: Alert): Omit<KartenFokus, 'key'> | null {
    if (alert.latitude === null || alert.longitude === null) return null
    return {
        name: alert.customerName ?? 'Unbekannter Kunde',
        region: alert.region,
        anlass: alert.reason,
        latitude: alert.latitude,
        longitude: alert.longitude,
        crmUrl: alert.crmUrl,
        // Kunden stehen nicht sicher in der Kunden-Ebene (CRM-Export, andere IDs), dann keine Ebene
        ebene: ebeneFuerBetrieb({ lead: alert.lead }),
    }
}
