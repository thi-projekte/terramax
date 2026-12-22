import { useEffect, useState } from 'react'
import { getTour, getTourProtocols, type Protocol, type Tour } from '../api/terramaxApi'

// Details erledigter Besuche (Protokolle, Gründe fürs Überspringen) aus TerraMax, für die Besuchsübersicht und den
// Tourabschluss (#180). Geladen wird erst auf Anforderung (laden) oder sofort, und dann einmal je Tour.

export type TourDetails =
  | { status: 'aus' }
  | { status: 'laedt' }
  | { status: 'fehler'; meldung: string }
  | { status: 'da'; tour: Tour; protokolle: Protocol[] }

export function useTourDetails(tourId: number | undefined, sofort = false) {
  const [angefordert, setAngefordert] = useState(sofort)
  // Zähler für "erneut versuchen" nach einem Fehler
  const [versuch, setVersuch] = useState(0)
  const [ergebnis, setErgebnis] = useState<{ tourId: number; stand: TourDetails } | null>(null)

  useEffect(() => {
    if (!angefordert || tourId == null) return
    let aktiv = true
    Promise.all([getTour(tourId), getTourProtocols(tourId)])
      .then(([tour, protokolle]) => {
        if (aktiv) setErgebnis({ tourId, stand: { status: 'da', tour, protokolle } })
      })
      .catch((e: unknown) => {
        if (aktiv) {
          setErgebnis({ tourId, stand: { status: 'fehler', meldung: e instanceof Error ? e.message : 'unbekannter Fehler' } })
        }
      })
    return () => {
      aktiv = false
    }
  }, [angefordert, tourId, versuch])

  const details: TourDetails =
    tourId == null ? { status: 'aus' } : ergebnis?.tourId === tourId ? ergebnis.stand : { status: 'laedt' }

  const laden = () => {
    setAngefordert(true)
    if (details.status === 'fehler') {
      setErgebnis(null)
      setVersuch((v) => v + 1)
    }
  }

  /** Nach dem Speichern: das geänderte Protokoll übernehmen, ohne alles neu zu laden. */
  const ersetzen = (protokoll: Protocol) =>
    setErgebnis((e) =>
      e && e.stand.status === 'da'
        ? { ...e, stand: { ...e.stand, protokolle: e.stand.protokolle.map((p) => (p.id === protokoll.id ? protokoll : p)) } }
        : e,
    )

  return { details, laden, ersetzen }
}
