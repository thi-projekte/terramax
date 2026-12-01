import { createContext, useContext } from 'react'
import type { ViewId } from './navigation'

export type Shell = {
  /** Zu einer Ansicht wechseln */
  goto: (view: ViewId) => void
  /** Schnellerfassung („+ Interessent erfassen“) als Dialog öffnen */
  openCapture: () => void
}

export const ShellContext = createContext<Shell>({ goto: () => {}, openCapture: () => {} })

export const useShell = () => useContext(ShellContext)
