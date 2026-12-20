import { createContext, useContext } from 'react'
import type { KartenFokus } from '../kartenFokus'
import type { MitteilungenState } from '../mitteilungen/mitteilungen'
import type { ViewId } from './navigation'

export type Shell = {
  /** Zu einer Ansicht wechseln */
  goto: (view: ViewId) => void
  /** Schnellerfassung („+ Interessent erfassen“) als Dialog öffnen */
  openCapture: () => void
  /** Kunde, zu dem die Karte fliegen soll („Auf der Karte zeigen“ aus der Glocke, #131) */
  kartenFokus: KartenFokus | null
  /** Lead, dessen Detail die Leads-Ansicht öffnen soll („Lead öffnen“ aus der Glocke); key wie bei kartenFokus */
  leadFokus: { customerId: number; key: number } | null
  /** „Auf der Karte zeigen“ aus Glocke und Mitteilungen (#191) */
  zeigeAufKarte?: (ziel: Omit<KartenFokus, 'key'>) => void
  /** Lead in der Leads-Ansicht öffnen; nur mit Rolle Sales Professional */
  oeffneLead?: (customerId: number) => void
  /** Mitteilungen (Hinweise der Woche, neue Leads), einmal in der Shell geladen */
  mitteilungen: MitteilungenState
}

export const ShellContext = createContext<Shell>({
  goto: () => {},
  openCapture: () => {},
  kartenFokus: null,
  leadFokus: null,
  mitteilungen: {
    eintraege: null,
    archiviert: [],
    ungelesen: 0,
    error: null,
    loading: false,
    reload: () => {},
    markieren: () => {},
    alleGelesen: () => {},
  },
})

export const useShell = () => useContext(ShellContext)
