import type { Bewertung } from './empfehlung/empfehlung'
import { terramaxGet } from './terramaxApi'

// Wöchentliche Hinweise für die Glocke (#24) mit Konfidenz (#131). Die Hinweise erzeugt der terramax-service aus den
// echten Daten des Händlers (GET /alerts/weekly), je Händler und Zustelltag einmal.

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

export type WeeklyAlerts = Readonly<{
    dealerId: string
    dealerName: string | null
    /** JJJJ-MM-TT */
    deliveredOn: string
    judged: boolean
    /** sichtbar, wichtigster zuerst (höchstens 5) */
    alerts: readonly Alert[]
    /** für „Mehr anzeigen“, beste Note zuerst */
    more: readonly Alert[]
    /** Anzahl ausgeblendeter Hinweise mit niedriger Konfidenz */
    hidden: number
}>

export function getLastDeliveryDate(deliveryDay: number, today = new Date()): Date {
    const date = new Date(today)
    date.setHours(0, 0, 0, 0)
    const daysSinceDelivery = (date.getDay() - deliveryDay + 7) % 7
    date.setDate(date.getDate() - daysSinceDelivery)
    return date
}

/** Datum als JJJJ-MM-TT in lokaler Zeit (toISOString würde nach UTC umrechnen). */
export function isoDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
}

export function fetchWeeklyAlerts(deliveredOn: string): Promise<WeeklyAlerts> {
    return terramaxGet<WeeklyAlerts>(`/alerts/weekly?deliveredOn=${encodeURIComponent(deliveredOn)}`)
}
