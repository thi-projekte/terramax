import { useCallback, useEffect, useRef } from 'react'
import { vorheriger, type Ansicht } from './fortschritt'

// Browser-Zurück in der Besuchstour (#180)
//
// Die Tour legt eigene Einträge im Browserverlauf an. Alle haben dieselbe Adresse (#/tour), die AppShell sieht also
// immer dieselbe Ansicht; was ein Eintrag für die Tour bedeutet, steht in history.state:
//   "zurueck"  liegt direkt unter dem aktuellen Schritt. Browser-Zurück landet hier und zeigt den vorigen Schritt zum
//              Nachlesen, statt die Tour zu verlassen. Gibt es davor nichts (Übersicht, Plan, Abschluss), geht es wie
//              gewohnt aus der Tour heraus.
//   "aktuell"  der aktuelle Schritt
//   Ansicht    Übersicht, Abbrechen oder erledigter Schritt, vom Nutzer geöffnet; Browser-Zurück führt dorthin, wo er vorher war.

const SCHLUESSEL = 'terramaxTour'
const ZURUECK = 'zurueck'
const AKTUELL = 'aktuell'

type Eintrag = typeof ZURUECK | typeof AKTUELL | Ansicht

function eintrag(): Eintrag | null {
  const state: unknown = window.history.state
  if (state === null || typeof state !== 'object' || !(SCHLUESSEL in state)) return null
  return (state as Record<typeof SCHLUESSEL, Eintrag>)[SCHLUESSEL]
}

function neuerEintrag(e: Eintrag) {
  window.history.pushState({ [SCHLUESSEL]: e }, '')
}

/** Nach dem Neuladen: die zuletzt geöffnete Übersicht bzw. der erledigte Schritt, sonst null (aktueller Schritt). */
export function ansichtAusVerlauf(): Ansicht | null {
  const e = eintrag()
  return e === null || e === ZURUECK || e === AKTUELL ? null : e
}

/**
 * Verknüpft die Ansicht der Tour mit dem Browserverlauf.
 * @param bildschirm was die Tour gerade zeigt (Ansicht oder taskDefinitionKey), für "einen Schritt zurück"
 * @param zeigen setzt die Ansicht (null = aktueller Schritt)
 */
export function useTourVerlauf(bildschirm: string, zeigen: (ansicht: Ansicht | null) => void) {
  const bildschirmRef = useRef(bildschirm)
  useEffect(() => {
    bildschirmRef.current = bildschirm
  }, [bildschirm])

  // Beim Öffnen der Tour "zurueck" unter den aktuellen Schritt legen. Nach Neuladen steht der Eintrag schon da.
  useEffect(() => {
    const e = eintrag()
    if (e === null) window.history.replaceState({ [SCHLUESSEL]: ZURUECK }, '')
    if (e === null || e === ZURUECK) neuerEintrag(AKTUELL)
  }, [])

  useEffect(() => {
    const beiVerlauf = () => {
      const e = eintrag()
      if (e === null) return // Eintrag einer anderen Ansicht der App, den Wechsel macht die AppShell
      if (e === AKTUELL) {
        zeigen(null)
      } else if (e !== ZURUECK) {
        zeigen(e)
      } else {
        const ziel = vorheriger(bildschirmRef.current)
        if (ziel) zeigen(ziel)
        else window.history.back()
      }
    }
    window.addEventListener('popstate', beiVerlauf)
    return () => window.removeEventListener('popstate', beiVerlauf)
  }, [zeigen])

  const oeffnen = useCallback(
    (ansicht: Ansicht) => {
      neuerEintrag(ansicht)
      zeigen(ansicht)
    },
    [zeigen],
  )

  const schliessen = useCallback(() => {
    neuerEintrag(AKTUELL)
    zeigen(null)
  }, [zeigen])

  // Nach einer Aktion aus einer Ansicht heraus (z. B. Abbrechen bestätigt) gibt es sie nicht mehr: Der Eintrag wird
  // zum aktuellen Schritt, sonst käme sie nach dem Neuladen oder in der nächsten Tour wieder
  const erledigt = useCallback(() => {
    if (ansichtAusVerlauf() !== null) window.history.replaceState({ [SCHLUESSEL]: AKTUELL }, '')
  }, [])

  return { oeffnen, schliessen, erledigt }
}
