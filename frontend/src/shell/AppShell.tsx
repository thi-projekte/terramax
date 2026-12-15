import { useCallback, useEffect, useMemo, useState } from 'react'
import keycloak from '../keycloak'
import { ROLES, hasRole } from '../roles'
import type { KartenFokus } from '../kartenFokus'
import { loadDeliveryDay, saveDeliveryDay } from '../settings'
import NotificationBell from '../NotificationBell'
import SettingsMenu from '../SettingsMenu'
import Schnellerfassung from '../lead/Schnellerfassung'
import { useMitteilungen } from '../mitteilungen/mitteilungen'
import { Modal } from '../ui/components'
import { MODE_LABEL, START_VIEW, hashFor, inMode, navEntry, viewFromHash, type Mode, type ViewId } from './navigation'
import { ShellContext, type Shell } from './shellContext'
import Sidebar from './Sidebar'
import ViewOutlet from './ViewOutlet'
import './shell.css'

// App-Rahmen nach docs/vision/TerraMax_Interactive.html: Seitenleiste links, Kopfzeile, scrollender Inhalt.
// Welche Bereiche sichtbar sind, entscheiden die Keycloak-Rollen. Wer beide Rollen hat, kann umschalten.

function availableModes(): Mode[] {
  const modes: Mode[] = []
  if (hasRole(ROLES.SALES_PROFESSIONAL)) modes.push('sales')
  if (hasRole(ROLES.DEALER_PRINCIPAL)) modes.push('dealer')
  return modes
}

function allowed(view: ViewId, modes: Mode[]): boolean {
  return modes.some((m) => inMode(view, m))
}

// Bereich, in dem eine Ansicht geöffnet wird: der aktuelle, wenn sie dort erlaubt ist, sonst ihr eigener (#192)
function zielMode(view: ViewId, current: Mode): Mode {
  return inMode(view, current) ? current : (navEntry(view).mode ?? current)
}

export default function AppShell() {
  const modes = useMemo(() => availableModes(), [])
  const username = keycloak.tokenParsed?.preferred_username ?? ''
  const displayName = (keycloak.tokenParsed?.name as string | undefined) ?? username

  const [mode, setMode] = useState<Mode>(() => {
    const fromHash = viewFromHash(window.location.hash)
    const hashMode = fromHash ? navEntry(fromHash).mode : null
    if (hashMode && modes.includes(hashMode)) return hashMode
    return modes[0] ?? 'sales'
  })
  // Zuletzt besuchte Ansicht je Rolle (wie UI.view im Prototyp)
  const [lastView, setLastView] = useState<Record<Mode, ViewId>>(() => {
    const fromHash = viewFromHash(window.location.hash)
    const start = { ...START_VIEW }
    if (fromHash && allowed(fromHash, modes)) start[zielMode(fromHash, mode)] = fromHash
    return start
  })
  const view = lastView[mode]
  const [captureOpen, setCaptureOpen] = useState(false)

  const [deliveryDay, setDeliveryDay] = useState(() => loadDeliveryDay(username))
  // „Auf der Karte zeigen“ aus der Glocke (#131); beim Wechsel in eine andere Ansicht vergessen,
  // sonst flöge die Karte beim nächsten Öffnen wieder dorthin
  const [kartenFokus, setKartenFokus] = useState<KartenFokus | null>(null)
  // „Lead öffnen“ aus der Glocke; wie kartenFokus beim Wechsel in eine andere Ansicht vergessen
  const [leadFokus, setLeadFokus] = useState<{ customerId: number; key: number } | null>(null)

  // Neue Leads aus dem Vertrieb für den Dealer Principal (notification-service)
  const mitteilungen = useMitteilungen(modes.includes('dealer'))

  // Hash immer auf die aktuelle Ansicht setzen
  useEffect(() => {
    if (window.location.hash !== hashFor(view)) window.history.replaceState(null, '', hashFor(view))
  }, [view])

  const goto = useCallback(
    (next: ViewId) => {
      if (!allowed(next, modes)) return
      const nextMode = zielMode(next, mode)
      setMode(nextMode)
      setLastView((prev) => ({ ...prev, [nextMode]: next }))
      setKartenFokus(null)
      setLeadFokus(null)
      if (window.location.hash !== hashFor(next)) window.history.pushState(null, '', hashFor(next))
      document.querySelector('.viewscroll')?.scrollTo({ top: 0 })
    },
    [modes, mode],
  )

  // Im Bereich Vertrieb auf die Marktkarte, im Bereich Marktentwicklung auf die strategische Karte. Nach dem
  // aktuellen Bereich, nicht nach den Rollen: Wer beide hat, soll nicht den Bereich wechseln (#192)
  const zeigeAufKarte = useCallback(
    (ziel: Omit<KartenFokus, 'key'>) => {
      goto(mode === 'sales' ? 'karte' : 'strategie')
      setKartenFokus({ ...ziel, key: Date.now() })
    },
    [goto, mode],
  )

  // „Lead öffnen“ aus Glocke und Mitteilungen: für Sales Professionals und Dealer Principals (#192)
  const oeffneLead = useCallback(
    (customerId: number) => {
      goto('leads')
      setLeadFokus({ customerId, key: Date.now() })
    },
    [goto],
  )

  // Zurück-/Vorwärts-Taste und Links mit #/ansicht
  useEffect(() => {
    const onHash = () => {
      const next = viewFromHash(window.location.hash)
      if (next && allowed(next, modes)) {
        const nextMode = zielMode(next, mode)
        setMode(nextMode)
        setLastView((prev) => ({ ...prev, [nextMode]: next }))
      }
    }
    window.addEventListener('popstate', onHash)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('popstate', onHash)
      window.removeEventListener('hashchange', onHash)
    }
  }, [modes, mode])

  const shell: Shell = useMemo(
    () => ({ goto, openCapture: () => setCaptureOpen(true), kartenFokus, leadFokus, oeffneLead, mitteilungen }),
    [goto, kartenFokus, leadFokus, oeffneLead, mitteilungen],
  )

  const entry = navEntry(view)

  return (
    <ShellContext.Provider value={shell}>
      <div className="app">
        <Sidebar
          modes={modes}
          mode={mode}
          view={view}
          displayName={displayName}
          onMode={(m) => {
            setMode(m)
            window.history.pushState(null, '', hashFor(lastView[m]))
          }}
          onView={goto}
          onSignOut={() => keycloak.logout()}
          badges={{ mitteilungen: mitteilungen.ungelesen }}
        />
        <div className="main">
          <header className="topbar">
            <div className="grow">
              <h1>{modes.length > 0 ? entry.label : 'TerraMax'}</h1>
              {modes.length > 0 && (
                <div className="crumb">
                  {MODE_LABEL[mode]} · {displayName}
                </div>
              )}
            </div>
            {mode === 'sales' && modes.includes('sales') && (
              <button type="button" className="btn primary" onClick={() => setCaptureOpen(true)}>
                + Interessent erfassen
              </button>
            )}
            {mode === 'dealer' && (
              <button type="button" className="btn" disabled title="Aufgaben gibt es noch nicht (Backlog)">
                + Aufgabe zuweisen
              </button>
            )}
            <NotificationBell
              deliveryDay={deliveryDay}
              onZeigeAufKarte={zeigeAufKarte}
              onOeffneLead={oeffneLead}
              mitteilungen={modes.includes('dealer') ? mitteilungen : undefined}
              onAlleMitteilungen={() => goto('mitteilungen')}
            />
            <SettingsMenu
              deliveryDay={deliveryDay}
              onDeliveryDayChange={(day) => {
                setDeliveryDay(day)
                saveDeliveryDay(username, day)
              }}
            />
          </header>
          <div className="viewscroll">
            <main className="view">
              {modes.length === 0 ? (
                <div className="notice">
                  <span className="ic">⚠</span>
                  <div>
                    <b>Kein Zugriff auf TerraMax-Funktionen.</b> Deinem Konto ist keine TerraMax-Rolle zugewiesen.
                    Bitte wende dich an deinen Administrator.
                  </div>
                </div>
              ) : (
                <ViewOutlet view={view} />
              )}
            </main>
          </div>
        </div>
      </div>
      {captureOpen && (
        <Modal title="Interessent erfassen" onClose={() => setCaptureOpen(false)}>
          <Schnellerfassung />
        </Modal>
      )}
    </ShellContext.Provider>
  )
}
