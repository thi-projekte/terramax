import { useCallback, useEffect, useMemo, useState } from 'react'
import keycloak from '../keycloak'
import { ROLES, hasRole } from '../roles'
import type { KartenFokus } from '../kartenFokus'
import { loadDeliveryDay, saveDeliveryDay } from '../settings'
import NotificationBell from '../NotificationBell'
import MapAssistant from '../assistant/MapAssistant'
import { AssistantMarketMapContext } from '../assistant/assistantMarketMapContext'
import type { MarketSelection } from '../assistant/assistantMarketMap'
import { readMapDeepLink } from '../kartenmenue/mapDeepLink'
import SettingsMenu from '../SettingsMenu'
import Kartenbereich from '../karte/Kartenbereich'
import Schnellerfassung from '../lead/Schnellerfassung'
import { useMitteilungen } from '../mitteilungen/mitteilungen'
import { Modal } from '../ui/components'
import {
  KARTE,
  MODE_LABEL,
  START_VIEW,
  hashFor,
  liegtAufKarte,
  menueEintrag,
  navEntry,
  viewFromHash,
  type Mode,
  type ViewId,
} from './navigation'
import { ShellContext, type Fokus, type Shell } from './shellContext'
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
  const mode = navEntry(view).mode
  return mode === null ? modes.length > 0 : modes.includes(mode)
}

const HANDY = '(max-width: 640px)'
const NAV_COLLAPSED_KEY = 'terramax.nav.eingeklappt'

function useMedia(query: string): boolean {
  const [treffer, setTreffer] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setTreffer(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return treffer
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
    if (fromHash && allowed(fromHash, modes)) start[navEntry(fromHash).mode ?? mode] = fromHash
    return start
  })
  const view = lastView[mode]
  // Eine Karte für alle Ansichten (#194): einmal aufgebaut bleibt sie eingehängt, auf den übrigen Seiten ausgeblendet
  const aufKarte = modes.length > 0 && liegtAufKarte(view)
  const [karteNoetig, setKarteNoetig] = useState(aufKarte)
  if (aufKarte && !karteNoetig) setKarteNoetig(true)
  // „Karte“ in der Seitenleiste führt zu dem Bereich zurück, der dort zuletzt offen war
  const [letzteKarte, setLetzteKarte] = useState<Record<Mode, ViewId>>(START_VIEW)
  if (menueEintrag(view, mode) === KARTE[mode] && letzteKarte[mode] !== view) {
    setLetzteKarte({ ...letzteKarte, [mode]: view })
  }
  const [captureOpen, setCaptureOpen] = useState(false)
  const [leadsStand, setLeadsStand] = useState(0)
  const [mapRequest, setMapRequest] = useState(0)
  // Regionen des KI-Assistenten: bleiben beim Wechsel der Bereiche auf der Karte, auf den Seiten ohne Karte nicht
  const [marketSelection, setMarketSelection] = useState<MarketSelection | null>(null)
  if (!aufKarte && marketSelection) setMarketSelection(null)
  // Handy (≤ 640px): Seitenleiste als Schublade. Ab Tablet: ein- und ausklappbar (Icon-Leiste), Zustand gemerkt;
  // ohne gemerkten Wert startet sie auf Tablets (< 1200px) eingeklappt.
  const [navOpen, setNavOpen] = useState(false)
  const istHandy = useMedia(HANDY)
  const [collapsed, setCollapsed] = useState(() => {
    const gemerkt = localStorage.getItem(NAV_COLLAPSED_KEY)
    return gemerkt === null ? window.matchMedia('(max-width: 1199px)').matches : gemerkt === '1'
  })
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      localStorage.setItem(NAV_COLLAPSED_KEY, c ? '0' : '1')
      return !c
    })

  useEffect(() => {
    if (!navOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navOpen])

  const [deliveryDay, setDeliveryDay] = useState(() => loadDeliveryDay(username))
  // „Auf der Karte zeigen“ aus der Glocke (#131); beim Wechsel in eine andere Ansicht vergessen,
  // sonst flöge die Karte beim nächsten Öffnen wieder dorthin
  const [kartenFokus, setKartenFokus] = useState<KartenFokus | null>(null)
  // „Lead öffnen“ aus der Glocke; wie kartenFokus beim Wechsel in eine andere Ansicht vergessen
  const [leadFokus, setLeadFokus] = useState<{ customerId: number; key: number } | null>(null)
  // Kunde, Tour oder Protokoll aus einem Verweis (Tourdetails, Protokolle); wie leadFokus beim Wechsel vergessen
  const [fokus, setFokus] = useState<Fokus | null>(null)

  // Neue Leads aus dem Vertrieb für den Dealer Principal (notification-service)
  const mitteilungen = useMitteilungen(modes.includes('dealer'))

  // Hash immer auf die aktuelle Ansicht setzen
  useEffect(() => {
    if (window.location.hash !== hashFor(view)) window.history.replaceState(null, '', hashFor(view))
  }, [view])

  const goto = useCallback(
    (next: ViewId) => {
      if (!allowed(next, modes)) return
      const nextMode = navEntry(next).mode ?? mode
      setMode(nextMode)
      setLastView((prev) => ({ ...prev, [nextMode]: next }))
      setKartenFokus(null)
      setLeadFokus(null)
      setFokus(null)
      setNavOpen(false)
      if (window.location.hash !== hashFor(next)) window.history.pushState(null, '', hashFor(next))
      // Zwischen zwei Bereichen neben der Karte nicht springen, das regelt der Kartenbereich
      if (liegtAufKarte(view) && liegtAufKarte(next)) return
      document.querySelector('.viewscroll')?.scrollTo({ top: 0 })
      // Auf schmalen Bildschirmen scrollt die ganze Seite statt .viewscroll
      window.scrollTo({ top: 0 })
    },
    [modes, mode, view],
  )

  // Ziel für alles, was etwas auf der Karte zeigt: ist sie schon zu sehen, bleibt der Bereich daneben offen
  const kartenZiel = aufKarte ? view : letzteKarte[mode]

  // „Auf der Karte zeigen“: im aktuellen Bereich, wer beide Rollen hat, wechselt dafür nicht die Rolle
  const zeigeAufKarte = useCallback(
    (ziel: Omit<KartenFokus, 'key'>) => {
      goto(kartenZiel)
      setKartenFokus({ ...ziel, key: Date.now() })
    },
    [goto, kartenZiel],
  )

  // Leads gibt es nur für Sales Professionals; ohne die Rolle zeigt die Glocke keinen Knopf
  const oeffneLead = useMemo(
    () =>
      modes.includes('sales')
        ? (customerId: number) => {
            goto('leads')
            setLeadFokus({ customerId, key: Date.now() })
          }
        : undefined,
    [goto, modes],
  )

  // Verweise aus Tourdetails und Protokollen. Kunden und Protokolle gibt es nur im Vertrieb.
  const oeffneKunde = useMemo(
    () =>
      modes.includes('sales')
        ? (customerId: number) => {
            goto('leads')
            setFokus({ art: 'kunde', id: customerId, key: Date.now() })
          }
        : undefined,
    [goto, modes],
  )
  const oeffneProtokoll = useMemo(
    () =>
      modes.includes('sales')
        ? (protocolId: number) => {
            goto('protokolle')
            setFokus({ art: 'protokoll', id: protocolId, key: Date.now() })
          }
        : undefined,
    [goto, modes],
  )
  const oeffneTour = useCallback(
    (tourId: number) => {
      const dealerSicht = modes.includes('dealer') && (mode === 'dealer' || !modes.includes('sales'))
      goto(dealerSicht ? 'touren' : 'tour')
      setFokus({ art: 'tour', id: tourId, key: Date.now() })
    },
    [goto, modes, mode],
  )

  // Zurück-/Vorwärts-Taste und Links mit #/ansicht
  useEffect(() => {
    const onHash = () => {
      const next = viewFromHash(window.location.hash)
      if (next && allowed(next, modes)) {
        const nextMode = navEntry(next).mode ?? mode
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
    () => ({
      goto,
      openCapture: () => setCaptureOpen(true),
      kartenFokus,
      leadFokus,
      oeffneLead,
      fokus,
      oeffneKunde,
      oeffneTour,
      oeffneProtokoll,
      mitteilungen,
    }),
    [goto, kartenFokus, leadFokus, oeffneLead, fokus, oeffneKunde, oeffneTour, oeffneProtokoll, mitteilungen],
  )

  const applyAssistantMap = useCallback(
    (config: unknown, selection?: MarketSelection): boolean => {
      const encoded = JSON.stringify(config)
      if (!encoded) return false

      const params = new URLSearchParams()
      params.set('mapConfig', encoded)

      const parsed = readMapDeepLink('?' + params.toString())
      if (parsed.status !== 'valid') return false

      const target = kartenZiel
      if (!allowed(target, modes)) return false

      const url = new URL(window.location.href)
      url.searchParams.set('mapConfig', JSON.stringify(selection ? { ...parsed.config, kamera: null } : parsed.config))
      url.hash = hashFor(target)

      window.history.pushState(null, '', url.toString())

      goto(target)
      setMarketSelection(selection ?? null)
      setMapRequest((current) => current + 1)

      return true
    },
    [goto, kartenZiel, modes],
  )

  const showAssistantRegions = useCallback((selection: MarketSelection): boolean => {
    if (!allowed(kartenZiel, modes)) return false
    goto(kartenZiel)
    setMarketSelection(selection)
    return true
  }, [goto, kartenZiel, modes])

  const entry = navEntry(view)

  return (
    <ShellContext.Provider value={shell}>
      <div className={collapsed ? 'app nav-collapsed' : 'app'}>
        <Sidebar
          open={navOpen}
          collapsed={collapsed && !istHandy}
          onToggleCollapse={istHandy ? undefined : toggleCollapsed}
          modes={modes}
          mode={mode}
          view={view}
          displayName={displayName}
          onMode={(m) => {
            setMarketSelection(null)
            setMode(m)
            setNavOpen(false)
            window.history.pushState(null, '', hashFor(lastView[m]))
          }}
          onView={(next) => goto(next === KARTE[mode] ? letzteKarte[mode] : next)}
          onSignOut={() => keycloak.logout()}
          badges={{ mitteilungen: mitteilungen.ungelesen }}
        />
        {navOpen && <div className="nav-backdrop" aria-hidden="true" onClick={() => setNavOpen(false)} />}
        <div className="main">
          <header className="topbar">
            <button
              type="button"
              className="nav-toggle"
              aria-label={navOpen ? 'Menü schließen' : 'Menü öffnen'}
              aria-expanded={navOpen}
              aria-controls="app-sidebar"
              onClick={() => setNavOpen((o) => !o)}
            >
              <span aria-hidden="true">☰</span>
              {!!mitteilungen.ungelesen && <span className="nav-toggle-dot" aria-hidden="true" />}
            </button>
            <div className="grow">
              <h1>{modes.length > 0 ? entry.label : 'TerraMax'}</h1>
              {modes.length > 0 && (
                <div className="crumb">
                  {MODE_LABEL[mode]} · {displayName}
                </div>
              )}
            </div>
            {mode === 'sales' && modes.includes('sales') && (
              <button
                type="button"
                className="btn primary"
                aria-label="Interessent erfassen"
                onClick={() => setCaptureOpen(true)}
              >
                +<span className="hide-sm"> Interessent erfassen</span>
              </button>
            )}
            {mode === 'dealer' && (
              <button
                type="button"
                className="btn"
                disabled
                aria-label="Aufgabe zuweisen"
                title="Aufgaben gibt es noch nicht (Backlog)"
              >
                +<span className="hide-sm"> Aufgabe zuweisen</span>
              </button>
            )}
            {modes.length > 0 && (
              <MapAssistant
                onApply={applyAssistantMap}
                onShowRegions={showAssistantRegions}
                canManageTours={mode === 'sales'}
              />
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
          {karteNoetig && (
            <AssistantMarketMapContext.Provider value={marketSelection}>
              <Kartenbereich
                view={view}
                mode={mode}
                sichtbar={aufKarte}
                fokus={kartenFokus}
                onReiter={goto}
                linkKey={mapRequest}
                leadsStand={leadsStand}
                onRegionenAusblenden={marketSelection ? () => setMarketSelection(null) : undefined}
              />
            </AssistantMarketMapContext.Provider>
          )}
          {!aufKarte && (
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
          )}
        </div>
      </div>
      {captureOpen && (
        <Modal
          title="Interessent erfassen"
          onClose={() => {
            setCaptureOpen(false)
            // vielleicht wurde einer gespeichert: Pins auf der Karte aktualisieren
            setLeadsStand((n) => n + 1)
          }}
        >
          <Schnellerfassung />
        </Modal>
      )}
    </ShellContext.Provider>
  )
}
