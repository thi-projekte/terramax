import { useEffect, useState } from 'react'
import { tourEmpfehlungen, type Empfehlung, type TourEmpfehlungen } from '../empfehlung/empfehlung'
import type { Kunde } from './engineApi'

// Begründung und Konfidenz zum Besuchsplan (#131) aus dem terramax-service, passend zur Tour der Engine (tourId).

export type PlanEmpfehlungen =
  | { status: 'aus' }
  | { status: 'laedt' }
  | { status: 'fehler'; meldung: string }
  | { status: 'da'; daten: TourEmpfehlungen }

/** Lädt die Empfehlungen einmal je Tour. Ohne tourId (ältere Prozessinstanz) gibt es keine. */
export function usePlanEmpfehlungen(tourId: number | undefined): PlanEmpfehlungen {
  const [geladen, setGeladen] = useState<{ tourId: number; stand: PlanEmpfehlungen } | null>(null)

  useEffect(() => {
    if (tourId == null) return
    let aktiv = true
    tourEmpfehlungen(tourId)
      .then((daten) => {
        if (aktiv) setGeladen({ tourId, stand: { status: 'da', daten } })
      })
      .catch((e: unknown) => {
        if (aktiv) {
          setGeladen({ tourId, stand: { status: 'fehler', meldung: e instanceof Error ? e.message : 'unbekannter Fehler' } })
        }
      })
    return () => {
      aktiv = false
    }
  }, [tourId])

  if (tourId == null) return { status: 'aus' }
  return geladen?.tourId === tourId ? geladen.stand : { status: 'laedt' }
}

/** Empfehlung zu einem Kunden des Plans (kundeId kommt aus der Engine als Text). */
export function empfehlungFuer(stand: PlanEmpfehlungen, kunde: Kunde): Empfehlung | undefined {
  return stand.status === 'da' ? stand.daten.visits.find((e) => String(e.customerId) === kunde.kundeId) : undefined
}
