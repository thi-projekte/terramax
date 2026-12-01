import { createContext, useContext } from 'react'
import type { KartenFokus } from '../kartenFokus'
import type { ViewId } from './navigation'

export type Shell = {
  /** Zu einer Ansicht wechseln */
  goto: (view: ViewId) => void
  /** Schnellerfassung („+ Interessent erfassen“) als Dialog öffnen */
  openCapture: () => void
  /** Kunde, zu dem die Karte fliegen soll („Auf der Karte zeigen“ aus der Glocke, #131) */
  kartenFokus: KartenFokus | null
}

export const ShellContext = createContext<Shell>({ goto: () => {}, openCapture: () => {}, kartenFokus: null })

export const useShell = () => useContext(ShellContext)
