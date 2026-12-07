import type { Feature, Point } from 'geojson'
import type { CustomerStatus, Lead } from './api/terramaxApi'
import { QUELLE_LABEL, STATUS_LABEL, datum, ort } from './ui/format'

// Reine Funktionen für die Lead-Ebene der Karte (#126), ohne Mapbox und DOM, damit sie testbar sind.

/** Status, die auf der Lead-Ebene erscheinen; CUSTOMER sind umgewandelte Kunden und gehören nicht dazu. */
export type LeadMapStatus = Exclude<CustomerStatus, 'CUSTOMER'>

export const LEAD_STATUS_COLORS: Readonly<Record<LeadMapStatus, string>> = {
  LEAD: '#f97316',
  QUALIFIED: '#16a34a',
  LOST: '#9ca3af',
}

export function isLeadMapStatus(status: CustomerStatus): status is LeadMapStatus {
  return status in LEAD_STATUS_COLORS
}

export function leadStatusColor(status: LeadMapStatus): string {
  return LEAD_STATUS_COLORS[status]
}

export type LeadFeatureProperties = {
  customerId: number
  name: string
  status: LeadMapStatus
  source: string
  city: string
  followUpOn: string
  statusChangedAt: string
  createdByName: string
  eventName: string
}

export type LeadFeatures = {
  features: Feature<Point, LeadFeatureProperties>[]
  /** Leads der Ebene ohne Koordinaten, die deshalb keinen Pin bekommen */
  ohneKoordinaten: number
}

function toFeature(lead: Lead, status: LeadMapStatus, lng: number, lat: number): Feature<Point, LeadFeatureProperties> {
  return {
    type: 'Feature',
    properties: {
      customerId: lead.customerId,
      name: lead.name,
      status,
      source: lead.source ?? '',
      city: lead.city ?? '',
      followUpOn: lead.followUpOn ?? '',
      statusChangedAt: lead.statusChangedAt ?? '',
      createdByName: lead.note?.createdByName ?? '',
      eventName: lead.note?.eventName ?? '',
    },
    geometry: { type: 'Point', coordinates: [lng, lat] },
  }
}

/** Ein Point-Feature je Lead (Betrieb); Kunden werden ausgelassen, Leads ohne Koordinaten gezählt. */
export function leadsToFeatures(leads: readonly Lead[]): LeadFeatures {
  const features: Feature<Point, LeadFeatureProperties>[] = []
  let ohneKoordinaten = 0
  for (const lead of leads) {
    const { status, latitude, longitude } = lead
    if (!isLeadMapStatus(status)) continue
    if (latitude == null || longitude == null) {
      ohneKoordinaten++
      continue
    }
    features.push(toFeature(lead, status, longitude, latitude))
  }
  return { features, ohneKoordinaten }
}

export type PopupField = Readonly<{ label: string; value: string }>

function quelleText(lead: Lead): string {
  const source = lead.source ?? lead.note?.source
  const label = source ? (QUELLE_LABEL[source] ?? source) : '–'
  const eventName = lead.note?.eventName
  return eventName ? `${label} (${eventName})` : label
}

/** Formatierte Zeilen für das Lead-Popup (Name steht als Titel darüber). */
export function leadPopupFields(lead: Lead): PopupField[] {
  return [
    { label: 'Status', value: STATUS_LABEL[lead.status] ?? lead.status },
    { label: 'Quelle', value: quelleText(lead) },
    { label: 'Ort', value: ort(lead.postalCode, lead.city) },
    { label: 'Nächstes Follow-up', value: datum(lead.followUpOn) },
    { label: 'Letzter Statuswechsel', value: datum(lead.statusChangedAt) },
    { label: 'Erfasst von', value: lead.note?.createdByName ?? '–' },
  ]
}
