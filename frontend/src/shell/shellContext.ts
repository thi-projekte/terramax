import { createContext, useContext } from 'react'
import type { KartenFokus } from '../kartenFokus'
import type { MitteilungenState } from '../mitteilungen/mitteilungen'
import type { ViewId } from './navigation'

/** Ziel eines Verweises aus Tourdetails oder Protokollen (#181–#183) */
export type Fokus = { art: 'kunde' | 'tour' | 'protokoll'; id: number; key: number }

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
  /** Kunde, Tour oder Protokoll, das die Zielansicht öffnen soll; key wie bei kartenFokus */
  fokus: Fokus | null
  /** Kunden in „Leads & Kunden“ öffnen; nur mit Rolle Sales Professional */
  oeffneKunde?: (customerId: number) => void
  /** Tour öffnen: im Vertrieb in der Besuchstour, als Dealer Principal in „Touren“ */
  oeffneTour: (tourId: number) => void
  /** Protokoll in „Protokolle“ öffnen; nur mit Rolle Sales Professional */
  oeffneProtokoll?: (protocolId: number) => void
  /** Mitteilungen (Hinweise der Woche, neue Leads), einmal in der Shell geladen */
  mitteilungen: MitteilungenState
}

export const ShellContext = createContext<Shell>({
  goto: () => {},
  openCapture: () => {},
  kartenFokus: null,
  leadFokus: null,
  fokus: null,
  oeffneTour: () => {},
  mitteilungen: {
    eintraege: null,
    archiviert: [],
    ungelesen: 0,
    error: null,
    speicherFehler: null,
    loading: false,
    reload: () => {},
    markieren: () => {},
    alleGelesen: () => {},
  },
})

export const useShell = () => useContext(ShellContext)
