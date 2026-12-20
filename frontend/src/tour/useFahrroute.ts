import { useEffect, useState } from 'react'
import { etappenNachLuftlinie, hatKoordinaten, type Etappe, type Punkt, type RouteHalt } from './route'

// Fahrroute über die Mapbox Directions API (gleicher Token wie die Karte): Straßenverlauf, Fahrzeit und Strecke je
// Etappe. Ohne Token, bei mehr als 25 Punkten oder wenn Mapbox nicht antwortet: Luftlinie mit geschätzter Fahrzeit.

const MAPBOX_TOKEN: string | undefined = import.meta.env.VITE_MAPBOX_TOKEN
/** Grenze der Directions API je Anfrage */
const MAX_PUNKTE = 25

export type Fahrroute = {
  etappen: Etappe[]
  /** Linie der Route als [lon, lat] */
  linie: [number, number][]
  /** true = Straßenroute von Mapbox, false = Luftlinie mit geschätzten Zeiten */
  strasse: boolean
}

type Wegpunkt = { punkt: Punkt; nach: number }

function wegpunkte(basis: Punkt | null, halte: RouteHalt[]): Wegpunkt[] {
  const punkte: Wegpunkt[] = []
  if (basis) punkte.push({ punkt: basis, nach: -1 })
  halte.forEach((h, index) => {
    if (hatKoordinaten(h)) punkte.push({ punkt: h, nach: index })
  })
  if (basis && punkte.length > 1) punkte.push({ punkt: basis, nach: -1 })
  return punkte
}

export function luftlinienRoute(basis: Punkt | null, halte: RouteHalt[]): Fahrroute {
  return {
    etappen: etappenNachLuftlinie(basis, halte),
    linie: wegpunkte(basis, halte).map(({ punkt }) => [punkt.longitude, punkt.latitude]),
    strasse: false,
  }
}

const cache = new Map<string, Promise<Fahrroute | null>>()

async function strassenRoute(punkte: Wegpunkt[]): Promise<Fahrroute | null> {
  const koordinaten = punkte.map(({ punkt }) => `${punkt.longitude.toFixed(5)},${punkt.latitude.toFixed(5)}`).join(';')
  const params = new URLSearchParams({ geometries: 'geojson', overview: 'full', access_token: MAPBOX_TOKEN ?? '' })
  const response = await fetch(`https://api.mapbox.com/directions/v5/mapbox/driving/${koordinaten}?${params}`)
  if (!response.ok) return null
  const data = await response.json()
  const route = data?.routes?.[0]
  if (!route?.geometry?.coordinates || !Array.isArray(route.legs)) return null
  const etappen: Etappe[] = (route.legs as { distance: number; duration: number }[]).map((leg, i) => ({
    nach: punkte[i + 1].nach,
    km: leg.distance / 1000,
    minuten: Math.round(leg.duration / 60),
  }))
  return { etappen, linie: route.geometry.coordinates, strasse: true }
}

/**
 * Route für Basis und Halte. Liefert sofort die Luftlinie und ersetzt sie durch die Straßenroute, sobald Mapbox
 * antwortet. Ergebnisse werden je Reihenfolge zwischengespeichert, damit Umsortieren hin und zurück nichts kostet.
 */
export function useFahrroute(basis: Punkt | null, halte: RouteHalt[]): Fahrroute {
  const punkte = wegpunkte(basis, halte)
  const schluessel = punkte.map(({ punkt, nach }) => `${nach}@${punkt.latitude},${punkt.longitude}`).join(';')
  const [strasse, setStrasse] = useState<{ schluessel: string; route: Fahrroute } | null>(null)

  useEffect(() => {
    if (!MAPBOX_TOKEN || punkte.length < 2 || punkte.length > MAX_PUNKTE) return
    let aktiv = true
    let anfrage = cache.get(schluessel)
    if (!anfrage) {
      anfrage = strassenRoute(punkte).catch(() => null)
      cache.set(schluessel, anfrage)
    }
    void anfrage.then((route) => {
      if (aktiv && route) setStrasse({ schluessel, route })
    })
    return () => {
      aktiv = false
    }
    // punkte ergibt sich aus schluessel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel])

  return strasse?.schluessel === schluessel ? strasse.route : luftlinienRoute(basis, halte)
}


/** Straßenroute für einen expliziten Routenvergleich ohne React-Hook. */
export async function ladeStrassenRoute(
  basis: Punkt,
  halte: RouteHalt[],
): Promise<Fahrroute | null> {
  if (!halte.every(hatKoordinaten)) return null

  const punkte = wegpunkte(basis, halte)

  if (!MAPBOX_TOKEN ||
      punkte.length < 2 ||
      punkte.length > MAX_PUNKTE) return null

  const schluessel = punkte
    .map(({ punkt, nach }) =>
      `${nach}@${punkt.latitude},${punkt.longitude}`)
    .join(';')

  let anfrage = cache.get(schluessel)

  if (!anfrage) {
    anfrage = strassenRoute(punkte).catch(() => null)
    cache.set(schluessel, anfrage)
  }

  const route = await anfrage

  if (!route ||
      route.etappen.length !== punkte.length - 1 ||
      route.etappen.some((e) =>
        !Number.isFinite(e.km) ||
        !Number.isFinite(e.minuten) ||
        e.km < 0 ||
        e.minuten < 0)) {
    if (cache.get(schluessel) === anfrage) {
      cache.delete(schluessel)
    }
    return null
  }

  return route
}
