import keycloak from '../keycloak'

// Client für den terramax-service (Kunden, Leads, Touren, Protokolle, Händler).
// Gleiche Basis-URL wie die Standorte der Marktkarte (locationLayer.ts), Muster wie speechFetch (speech/speechApi.ts).
const TERRAMAX_API_URL: string = ohneSchraegstrichAmEnde(
  import.meta.env.VITE_TERRAMAX_URL || 'http://localhost:8088',
)

/** Entfernt abschließende Schrägstriche (ohne Regex, wie in locationLayer.ts). */
function ohneSchraegstrichAmEnde(url: string): string {
  let end = url.length
  while (end > 0 && url[end - 1] === '/') end--
  return url.slice(0, end)
}

/** Fehlerantwort des terramax-service; status erlaubt z. B. 409 gezielt zu behandeln. */
export class TerramaxApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'TerramaxApiError'
    this.status = status
  }
}

export async function terramaxFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    await keycloak.updateToken(30)
  } catch {
    // Sitzung abgelaufen -> neu anmelden
    await keycloak.login()
  }

  const response = await fetch(`${TERRAMAX_API_URL}${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...init.headers, Authorization: `Bearer ${keycloak.token}` },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new TerramaxApiError(
      error?.message ?? `Anfrage an ${path} fehlgeschlagen (Status ${response.status})`,
      response.status,
    )
  }
  // 204 No Content (z. B. DELETE) hat keinen Body
  if (response.status === 204) return undefined as T
  return response.json()
}

// ---------- Typen (Spiegel der DTOs im terramax-service) ----------

/** customer.status: Bestandskunde oder Lead (offen, qualifiziert, verloren). */
export type CustomerStatus = 'CUSTOMER' | 'LEAD' | 'QUALIFIED' | 'LOST'
export type CustomerSource = 'MESSE' | 'BESUCH' | 'MANUELL'

/** CustomerDto */
export type Customer = {
  id: number
  externalId: string | null
  name: string
  region: string | null
  segment: string | null
  latitude: number | null
  longitude: number | null
  crmUrl: string | null
  status: CustomerStatus
  street: string | null
  postalCode: string | null
  city: string | null
}

/** LeadDto */
export type Lead = {
  customerId: number
  newCustomer: boolean
  status: CustomerStatus
  name: string
  source: CustomerSource | null
  street: string | null
  postalCode: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  /** JJJJ-MM-TT, null ohne Follow-up */
  followUpOn: string | null
  followUpNote: string | null
  /** nur bei LOST */
  lostReason: string | null
  statusChangedAt: string | null
  contact: { id: number; name: string | null; role: string | null; phone: string | null; email: string | null } | null
  note: {
    id: number
    comment: string | null
    transcript: string | null
    eventName: string | null
    source: CustomerSource | null
    createdBy: string | null
    /** Name des Erstellers (dealer_employee), null, wenn er nicht als Mitarbeiter bekannt ist */
    createdByName: string | null
    createdAt: string | null
  } | null
}

export type TourStatus = 'planned' | 'in_progress' | 'completed' | 'discarded' | 'aborted'
export type StopStatus = 'OFFEN' | 'DOKUMENTIERT' | 'UEBERSPRUNGEN'

/** TourDto.Stop */
export type TourStop = {
  customerId: number
  externalId: string | null
  name: string
  position: number
  status: StopStatus
  skipReason: string | null
  startedAt: string | null
  finishedAt: string | null
  latitude: number | null
  longitude: number | null
  region: string | null
  lastVisit: string | null
  /** CUSTOMER, bei von Hand eingeplanten Leads LEAD oder QUALIFIED */
  customerStatus: CustomerStatus
  city: string | null
}

/** TourDto */
export type Tour = {
  id: number
  dealerId: string
  tourDate: string
  status: TourStatus
  processInstanceId: string | null
  createdAt: string | null
  abortReason: string | null
  abortedAt: string | null
  employeeIds: number[]
  /** Namen der Mitarbeiter, gleiche Reihenfolge wie employeeIds */
  employeeNames: string[]
  customers: TourStop[]
}

/** TourSummaryDto (GET /tours) */
export type TourSummary = {
  id: number
  tourDate: string
  status: TourStatus
  processInstanceId: string | null
  customerCount: number
}

/** ProtocolDto */
export type Protocol = {
  id: number
  tourId: number
  customerId: number
  contactPerson: string | null
  topics: string[]
  outcome: string | null
  nextSteps: string[]
  followUpDate: string | null
  /** Follow-up erledigt (Zeitpunkt), null solange offen */
  followUpDoneAt?: string | null
  transcript: string | null
  createdBy: string | null
  createdAt: string | null
}

/** DealerDto */
export type Dealer = {
  id: string
  name: string
  street: string | null
  postcode: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  locationId: string | null
}

/** UpdateLeadRequest (PUT /leads/{id}): ersetzt alle Felder, leere werden gelöscht. */
export type LeadUpdate = {
  name: string
  street: string | null
  postalCode: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  /** ohne Angabe bleibt der Ansprechpartner unverändert */
  contact?: { name: string; role: string | null; phone: string | null; email: string | null }
  followUpOn: string | null
  followUpNote: string | null
}

// ---------- Endpunkte ----------

export const getLeads = () => terramaxFetch<Lead[]>('/leads')

function putJson<T>(path: string, body: unknown): Promise<T> {
  return terramaxFetch<T>(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export const updateLead = (customerId: number, update: LeadUpdate) => putJson<Lead>(`/leads/${customerId}`, update)
/** Qualifizieren, verlieren (mit Grund), wieder öffnen oder zum Kunden machen. */
export const changeLeadStatus = (customerId: number, status: CustomerStatus, lostReason: string | null = null) =>
  putJson<Lead>(`/leads/${customerId}/status`, { status, lostReason })
export const getCustomers = () => terramaxFetch<Customer[]>('/customers')
export const getCustomerProtocols = (customerId: number) =>
  terramaxFetch<Protocol[]>(`/customers/${customerId}/protocols`)
/** GET /tours liefert nur Zusammenfassungen ohne Halte. */
export const getTourSummaries = () => terramaxFetch<TourSummary[]>('/tours')
export const getTour = (tourId: number) => terramaxFetch<Tour>(`/tours/${tourId}`)
/** Alle sichtbaren Touren mit Halten: Liste plus je Tour GET /tours/{id}. */
export async function getTours(): Promise<Tour[]> {
  const summaries = await getTourSummaries()
  return Promise.all(summaries.map((t) => getTour(t.id)))
}
export const getTourProtocols = (tourId: number) => terramaxFetch<Protocol[]>(`/tours/${tourId}/protocols`)
/** Inhalt eines Protokolls für PUT /protocols/{id}; Tour, Kunde, Ersteller und Zeitpunkt bleiben. */
export type ProtocolUpdate = Pick<Protocol, 'contactPerson' | 'topics' | 'outcome' | 'nextSteps' | 'followUpDate' | 'transcript'>
/** Ersetzt den Inhalt eines Protokolls (nur der Ersteller darf das). Fehlende Felder würden leer, daher alle mitschicken. */
export const updateProtocol = (id: number, update: ProtocolUpdate) => putJson<Protocol>(`/protocols/${id}`, update)
export const getMyDealer = () => terramaxFetch<Dealer>('/dealers/me')
/** Follow-up erledigen (done), wieder öffnen (done: false) oder verschieben (followUpDate); nur der Ersteller. */
export const setProtocolFollowUp = (protocolId: number, change: { done?: boolean; followUpDate?: string }) =>
  putJson<Protocol>(`/protocols/${protocolId}/follow-up`, change)

/**
 * Alle Protokolle über die Touren zusammengesucht – einen Sammel-Endpunkt GET /protocols gibt es noch nicht
 * (siehe docs/vision/BACKLOG-UI.md). Neueste zuerst.
 */
export async function getAllProtocols(): Promise<Protocol[]> {
  const tours = await getTourSummaries()
  const perTour = await Promise.all(tours.map((t) => getTourProtocols(t.id)))
  return perTour.flat().sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}
