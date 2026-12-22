import type { Dealer, StopStatus, Tour } from '../api/terramaxApi'
import type { Kunde } from './engineApi'

// Tourroute: Basis (Händler) → Halte in Besuchsreihenfolge → Basis. Rechnet Etappen (Luftlinie und geschätzte
// Fahrzeit) und schlägt eine kürzere Reihenfolge vor. Echte Straßenwege holt useFahrroute bei Mapbox.

export type Punkt = { latitude: number; longitude: number }

/** Start und Ende der Route: der Standort des Händlers */
export type Basis = Punkt & { name: string }

export function basisVon(dealer: Dealer | null | undefined): Basis | null {
  if (dealer?.latitude == null || dealer.longitude == null) return null
  return { latitude: dealer.latitude, longitude: dealer.longitude, name: dealer.name }
}

export type RouteHalt = {
  kundeId: string
  name: string
  ort: string | null
  latitude: number | null
  longitude: number | null
  status: StopStatus
  lead?: boolean
  resultNote?: string
}

/** Was die Karte zeigt: ein Entwurf in "Besuchsplan prüfen", die laufende Tour oder eine Tour aus der Historie. */
export type RouteAnsicht = {
  art: 'entwurf' | 'laufend' | 'historie'
  titel: string
  halte: RouteHalt[]
  /** Halt, bei dem der Sales Professional gerade ist */
  aktuellKundeId?: string
}

export type Etappe = {
  /** Index des Ziel-Halts, -1 = zurück zur Basis */
  nach: number
  km: number
  minuten: number
}

/** Straßen sind länger als die Luftlinie; Faktor und Tempo für Landstraßen (nur ohne Mapbox-Route). */
const UMWEGFAKTOR = 1.3
const KMH = 60
const ERDRADIUS_KM = 6371

export const hatKoordinaten = (h: { latitude: number | null; longitude: number | null }): h is RouteHalt & Punkt =>
  h.latitude != null && h.longitude != null

export function luftlinieKm(a: Punkt, b: Punkt): number {
  const dLat = rad(b.latitude - a.latitude)
  const dLon = rad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2
  return 2 * ERDRADIUS_KM * Math.asin(Math.sqrt(h))
}

const rad = (grad: number) => (grad * Math.PI) / 180

/** Geschätzte Fahrzeit aus der Luftlinie. */
export const geschaetzteMinuten = (km: number) => Math.round(((km * UMWEGFAKTOR) / KMH) * 60)

/**
 * Etappen der Route nach Luftlinie: von der Basis (falls bekannt) über alle Halte mit Koordinaten und zurück. Halte
 * ohne Koordinaten fehlen in der Route.
 */
export function etappenNachLuftlinie(basis: Punkt | null, halte: RouteHalt[]): Etappe[] {
  const etappen: Etappe[] = []
  let vorher: Punkt | null = basis
  halte.forEach((halt, index) => {
    if (!hatKoordinaten(halt)) return
    if (vorher) etappen.push(etappe(index, vorher, halt))
    vorher = halt
  })
  if (basis && vorher && vorher !== basis) etappen.push(etappe(-1, vorher, basis))
  return etappen
}

function etappe(nach: number, von: Punkt, zu: Punkt): Etappe {
  const km = luftlinieKm(von, zu)
  return { nach, km: km * UMWEGFAKTOR, minuten: geschaetzteMinuten(km) }
}

export function summe(etappen: Etappe[]): { km: number; minuten: number } {
  return etappen.reduce((s, e) => ({ km: s.km + e.km, minuten: s.minuten + e.minuten }), { km: 0, minuten: 0 })
}

/** Gesamtlänge einer Reihenfolge nach Luftlinie (mit Rückweg zur Basis, wenn bekannt). */
export function laengeKm(basis: Punkt | null, halte: Punkt[]): number {
  let km = 0
  for (let i = 1; i < halte.length; i++) km += luftlinieKm(halte[i - 1], halte[i])
  if (basis && halte.length > 0) km += luftlinieKm(basis, halte[0]) + luftlinieKm(halte[halte.length - 1], basis)
  return km
}

/**
 * Vorschlag für eine kürzere Reihenfolge: Nearest Neighbour ab der Basis, danach 2-opt (dreht Teilstücke um, solange
 * die Route kürzer wird). Halte ohne Koordinaten bleiben in ihrer Reihenfolge am Ende. Bei bis zu ~25 Halten
 * (Tourgröße) läuft das sofort.
 */
export function optimieren<T extends { latitude: number | null; longitude: number | null }>(
  basis: Punkt | null,
  halte: T[],
): T[] {
  const mit = halte.filter(hatKoordinaten) as (T & Punkt)[]
  const ohne = halte.filter((h) => !hatKoordinaten(h))
  if (mit.length < 3 && !basis) return [...mit, ...ohne]

  // Nearest Neighbour
  const offen = [...mit]
  const route: (T & Punkt)[] = []
  let hier: Punkt | null = basis
  while (offen.length > 0) {
    let beste = 0
    if (hier) {
      const von: Punkt = hier
      offen.forEach((h, i) => {
        if (luftlinieKm(von, h) < luftlinieKm(von, offen[beste])) beste = i
      })
    }
    const [naechster] = offen.splice(beste, 1)
    route.push(naechster)
    hier = naechster
  }

  // 2-opt
  let verbessert = true
  let runden = 0
  while (verbessert && runden++ < 100) {
    verbessert = false
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const kandidat = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)]
        if (laengeKm(basis, kandidat) + 1e-9 < laengeKm(basis, route)) {
          route.splice(0, route.length, ...kandidat)
          verbessert = true
        }
      }
    }
  }
  return [...route, ...ohne]
}

/** Ob zwei Reihenfolgen gleich sind (nach kundeId). */
export const gleicheReihenfolge = (a: { kundeId: string }[], b: { kundeId: string }[]) =>
  a.length === b.length && a.every((k, i) => k.kundeId === b[i].kundeId)

// --- Umwandeln ---

export function halteAusPlan(plan: Kunde[]): RouteHalt[] {
  return plan.map((k) => ({
    kundeId: k.kundeId,
    name: k.name,
    ort: k.ort || null,
    latitude: k.latitude,
    longitude: k.longitude,
    status: k.status ?? 'OFFEN',
    lead: k.lead != null,
  }))
}

export function halteAusTour(tour: Tour): RouteHalt[] {
  return [...tour.customers]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({
      kundeId: String(s.customerId),
      name: s.name,
      ort: s.region ?? s.city,
      latitude: s.latitude,
      longitude: s.longitude,
      status: s.status,
      lead: s.customerStatus !== 'CUSTOMER',
    }))
}

// --- Anzeige ---

export const formatKm = (km: number) => `${km.toLocaleString('de-AT', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`

export function formatMinuten(minuten: number): string {
  if (minuten < 60) return `${minuten} min`
  const h = Math.floor(minuten / 60)
  const m = minuten % 60
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}
