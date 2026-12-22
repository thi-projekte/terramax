import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import './kartenmenue.css'
import { applyLayers, bindLayers, type LayerMap } from './applyLayers'
import type { MapView } from '../api/mapViewApi'
import { istKartenHash, type Mode } from '../shell/navigation'
import type { EigeneAnsichten } from './AnsichtenBlock'
import { parseConfig, toConfig, type AnsichtConfig } from './ansichtConfig'
import { MAP_CONFIG_PARAM, readMapDeepLink } from './mapDeepLink'
import EbenenBereich, { type LayerHints } from './EbenenBereich'
import type { Kamera } from './kamera'
import { useMeineAnsichten } from './meineAnsichten'
import { layerDef, type LayerKey } from './layerCatalog'
import {
  applyPreset,
  applyView,
  clearAll,
  clearSection,
  closeSection,
  countActive,
  ensureLayerVisible,
  isClearable,
  chooseAnalysis,
  sameAnalysis,
  setLayer,
  toggleGroup,
  toggleSection,
  toggleViews,
  wechsleRolle,
  zeigeFahrzeit,
  type AnalysisSelection,
  effectiveLayers,
  type KartenmenueState,
  type LayerVisibility,
  type SectionId
} from './menuState'
import { useKartenmenueState } from './menuStorage'

/** Was der Bereich Analyse braucht; resetKey als key setzen, damit „Alle aus“ und Rückgängig neu einhängen. */
export type AnalysisBinding = Readonly<{
  resetKey: number
  initialAnalysis: AnalysisSelection | null
  onAnalysisChange: (analysis: AnalysisSelection) => void
}>

export type FahrzeitBinding = Readonly<{
  zonesVisible: boolean
  setZonesVisible: (visible: boolean) => void
  gapsVisible: boolean
  setGapsVisible: (visible: boolean) => void
}>

type Props = Readonly<{
  /** Karte, sobald sie erzeugt ist */
  map: LayerMap | null
  /** Zusatz hinter dem Namen einer Ebene, z. B. Anzahl oder „3 ohne Adresse“ */
  hints?: LayerHints
  analyse: (binding: AnalysisBinding) => ReactNode
  empfehlungen: ReactNode
  /** Nur in Ansichten mit Fahrzeitabdeckung; ohne Fahrzeit gibt es auch keine Versorgungslücken */
  fahrzeit?: (binding: FahrzeitBinding) => ReactNode
  /** Versorgungslücken erst zusammen mit den Fahrzeitzonen zeigen, damit sie die Karte nicht schon beim Öffnen einfärben */
  gapsOnlyWithZones?: boolean
  /** Bringt die Analyse-Layer der Karte in den Ausgangszustand */
  onResetAnalysis?: () => void
  /** „Auf der Karte zeigen“ aus der Glocke: je neuem key wird die Ebene des Betriebs eingeblendet, falls sie aus ist */
  fokus?: Readonly<{ key: number; ebene?: LayerKey }> | null
  /** true nur für den Dealer Principal: „Meine Ansichten“ mit Speichern (#188); sonst kein Request an /map-views */
  eigeneAnsichten?: boolean
  /** Kartenausschnitt lesen und anfliegen, für gespeicherte Ansichten */
  kamera?: KameraSteuerung
  /** Rolle, in der die Karte gerade gezeigt wird: Startzustand und Vorlagen (#194) */
  rolle?: Mode
  /** Karte gerade zu sehen; auf den Seiten ohne Karte bleibt sie eingehängt und reagiert nicht auf Esc */
  sichtbar?: boolean
  /** Neuer Wert: Kartenlink aus der URL noch einmal lesen, z. B. nach einer Antwort des KI-Assistenten */
  linkKey?: number
  /** Neuer Wert: Bereich „Fahrzeit“ mit Zonen und Lücken öffnen */
  fahrzeitKey?: number
}>

export type KameraSteuerung = Readonly<{
  /** aktueller Ausschnitt, null solange die Karte nicht bereit ist */
  get: () => Kamera | null
  fly: (kamera: Kamera) => void
}>

type SectionDef = Readonly<{ id: SectionId; icon: string; label: string }>

const SECTIONS: readonly SectionDef[] = [
  { id: 'ebenen', icon: '◫', label: 'Ebenen' },
  { id: 'analyse', icon: '▤', label: 'Analyse' },
  { id: 'empfehlungen', icon: '★', label: 'Empfehlungen' },
  { id: 'fahrzeit', icon: '◔', label: 'Fahrzeit' }
]

const UNDO_MS = 6000
const HINT_MS = 5000
const SWIPE_PX = 60
const MOBILE_QUERY = '(max-width: 640px)'

type Update = (fn: (state: KartenmenueState) => KartenmenueState) => void

function isMobile(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_QUERY).matches
}

const CLEAR_ALL_LABEL = 'Alle Ebenen ausblenden'

type BadgeProps = Readonly<{ section: SectionId; state: KartenmenueState; hidden: readonly LayerKey[] }>

function badgeText({ section, state, hidden }: BadgeProps): string {
  const active = countActive(state, hidden)
  if (section === 'ebenen') return active.ebenen > 0 ? `, ${active.ebenen} sichtbar` : ''
  if (section === 'analyse') return active.analyse ? ', Kennzahl gewählt' : ''
  if (section === 'fahrzeit') return active.fahrzeit ? ', eingeblendet' : ''
  return ''
}

function Badge({ section, state, hidden }: BadgeProps) {
  const active = countActive(state, hidden)
  if (section === 'ebenen' && active.ebenen > 0) return <span className="badge km-badge">{active.ebenen}</span>
  const dot = (section === 'analyse' && active.analyse) || (section === 'fahrzeit' && active.fahrzeit)
  return dot ? <span className="km-dot" /> : null
}

/** Liegt gerade ein Dialog oder Detailpanel über der Karte? Dann gilt Esc nur ihm. */
function dialogOffen(): boolean {
  return document.querySelector('.drawer.open, .modal-back, dialog[open]') !== null
}

/** Esc schließt; auf dem Handy schließt auch ein Tipp auf die Karte. */
function useCloseHandlers(map: LayerMap | null, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !dialogOffen()) close()
    }
    const onMapClick = () => {
      if (isMobile()) close()
    }
    document.addEventListener('keydown', onKey)
    map?.on('click', onMapClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      map?.off('click', onMapClick)
    }
  }, [map, open, close])
}

/** Hält die Karte im Takt mit dem Menü, auch für Ebenen, die erst später geladen werden. */
function useLayerBinding(map: LayerMap | null, layers: LayerVisibility) {
  const layersRef = useRef(layers)
  useEffect(() => {
    layersRef.current = layers
  }, [layers])
  useEffect(() => {
    if (!map) return
    return bindLayers(map, () => layersRef.current)
  }, [map])
  // Änderungen im Menü sofort anwenden, nicht erst beim nächsten styledata
  useEffect(() => {
    if (map) applyLayers(map, layers)
  }, [map, layers])
}

type Previous = Readonly<{
  state: KartenmenueState
  /** Text im Hinweis, z. B. „Alle Ebenen ausgeblendet“ */
  message: string
  /** Kartenausschnitt davor, falls die Aktion die Kamera bewegt hat */
  kamera: Kamera | null
}>

/** „Alle Ebenen ausgeblendet · Rückgängig“ bzw. „Ansicht … geladen · Rückgängig“ für einige Sekunden */
function useUndo(update: Update, onRestore: (kamera: Kamera | null) => void) {
  const [previous, setPrevious] = useState<Previous | null>(null)
  useEffect(() => {
    if (!previous) return
    const timer = window.setTimeout(() => setPrevious(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [previous])
  const undo = () => {
    if (!previous) return
    update((current) => ({ ...previous.state, openSection: current.openSection }))
    setPrevious(null)
    onRestore(previous.kamera)
  }
  const remember = useCallback((state: KartenmenueState, message: string, kamera: Kamera | null = null) =>
    setPrevious({ state, message, kamera }), [])
  return { previous, remember, undo }
}

/**
 * Blendet die Ebene eines Fokus ein, damit der Pin des Betriebs zu sehen ist, und meldet das kurz.
 * Nur ergänzen, nichts ausschalten; war die Ebene schon an, gibt es keinen Hinweis.
 */
function useFokusEbene(fokus: Props['fokus'], state: KartenmenueState, update: Update) {
  const [hint, setHint] = useState<string | null>(null)
  // Je Klick (key) genau einmal, beim Rendern statt im Effekt (React: „Zustand aus vorherigem Rendern anpassen“)
  const [handledKey, setHandledKey] = useState<number | null>(null)
  if (fokus?.ebene && fokus.key !== handledKey) {
    const ebene = fokus.ebene
    setHandledKey(fokus.key)
    if (ensureLayerVisible(state, ebene).changed) {
      update((current) => ensureLayerVisible(current, ebene).state)
      setHint(`Ebene „${layerDef(ebene).label}“ eingeblendet`)
    }
  }
  useEffect(() => {
    if (!hint) return
    const timer = window.setTimeout(() => setHint(null), HINT_MS)
    return () => window.clearTimeout(timer)
  }, [hint])
  return hint
}

/** Passt den Zustand an, wenn auf derselben Karte die Rolle wechselt oder der Bereich „Fahrzeit“ verlangt wird. */
function useKartenwechsel(rolle: Mode | undefined, fahrzeitKey: number, update: Update) {
  // Beim Rendern statt im Effekt, wie in useFokusEbene
  const [letzteRolle, setLetzteRolle] = useState(rolle)
  if (rolle !== letzteRolle) {
    setLetzteRolle(rolle)
    if (rolle && letzteRolle) update((state) => wechsleRolle(state, letzteRolle, rolle))
  }
  const [letzteFahrzeit, setLetzteFahrzeit] = useState(fahrzeitKey)
  if (fahrzeitKey !== letzteFahrzeit) {
    setLetzteFahrzeit(fahrzeitKey)
    update(zeigeFahrzeit)
  }
}

type SheetSize = 'half' | 'full'

/** Griff des Bottom Sheets: Ziehen nach oben vergrößert, nach unten verkleinert bzw. schließt; Tipp schaltet um. */
function SheetGrip({ size, onSize, onClose, onDrag }: Readonly<{
  size: SheetSize
  onSize: (size: SheetSize) => void
  onClose: () => void
  onDrag: (offset: number) => void
}>) {
  const start = useRef<number | null>(null)
  const moved = useRef(false)

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    start.current = event.clientY
    moved.current = false
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (start.current === null) return
    const offset = event.clientY - start.current
    if (Math.abs(offset) > 5) moved.current = true
    onDrag(Math.max(offset, -200))
  }
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    if (start.current === null) return
    const offset = event.clientY - start.current
    start.current = null
    onDrag(0)
    if (offset > SWIPE_PX) {
      if (size === 'full') onSize('half')
      else onClose()
    } else if (offset < -SWIPE_PX) {
      onSize('full')
    }
  }
  const click = () => {
    if (!moved.current) onSize(size === 'full' ? 'half' : 'full')
    moved.current = false
  }

  return (
    <button
      type="button"
      className="km-grip"
      aria-label={size === 'full' ? 'Bereich verkleinern' : 'Bereich vergrößern'}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={click}
    >
      <span aria-hidden="true" />
    </button>
  )
}

export default function Kartenmenue({
  map,
  hints,
  analyse,
  empfehlungen,
  fahrzeit,
  gapsOnlyWithZones = false,
  onResetAnalysis,
  fokus,
  eigeneAnsichten = false,
  kamera,
  rolle,
  sichtbar = true,
  linkKey = 0,
  fahrzeitKey = 0
}: Props) {
  const [state, update] = useKartenmenueState(rolle)
  useKartenwechsel(rolle, fahrzeitKey, update)
  const fokusHint = useFokusEbene(fokus, state, update)
  const [resetKey, setResetKey] = useState(0)
  const [sheetSize, setSheetSize] = useState<SheetSize>('half')
  const [drag, setDrag] = useState(0)

  const sections = SECTIONS.filter((s) => s.id !== 'fahrzeit' || fahrzeit)
  const open = sections.find((s) => s.id === state.openSection) ?? null

  const close = useCallback(() => update(closeSection), [update])
  useCloseHandlers(map, open !== null && sichtbar, close)
  const gapsHidden = !fahrzeit || (gapsOnlyWithZones && !state.layers.isochrones)
  const hiddenLayers = useMemo<LayerKey[]>(() => (gapsHidden ? ['coverageGaps'] : []), [gapsHidden])
  const visibleOnMap = useMemo(() => effectiveLayers(state.layers, hiddenLayers), [state.layers, hiddenLayers])
  useLayerBinding(map, visibleOnMap)

  const remount = useCallback(() => setResetKey((key) => key + 1), [])
  const { previous, remember, undo } = useUndo(update, (vorher) => {
    // Analyse-Einfärbung zurücksetzen und mit der wiederhergestellten Auswahl neu einhängen
    onResetAnalysis?.()
    remount()
    if (vorher) kamera?.fly(vorher)
  })
  const canUndo = previous !== null
  const ansichten = useMeineAnsichten(eigeneAnsichten, open?.id === 'ebenen')

  /** Lädt eine gespeicherte Ansicht wie ein Preset, rückgängig machbar; false bei unlesbarer config. */
  const loadConfig = useCallback((config: AnsichtConfig, message: string): void => {
    remember(state, message, config.kamera ? kamera?.get() ?? null : null)
    update((s) => applyView(s, config))
    if (!sameAnalysis(state.analysis, config.analysis)) {
      onResetAnalysis?.()
      remount()
    }
    if (config.kamera) kamera?.fly(config.kamera)
  }, [remember, state, kamera, update, onResetAnalysis, remount])

  const loadView = (view: MapView): boolean => {
    const config = parseConfig(view.config)
    if (!config) return false
    loadConfig(config, `Ansicht „${view.name}“ geladen`)
    return true
  }

  const [deepLinkError, setDeepLinkError] = useState(false)

  useEffect(() => {
    if (!map) return
    let active = true
    let retry: number | undefined

    const applyDeepLink = () => {
      if (!active) return
      window.clearTimeout(retry)
      if (!istKartenHash(window.location.hash)) return

      const result = readMapDeepLink(window.location.search)
      if (result.status === 'absent') return

      // Warten, bis der Kartenausschnitt tatsächlich gelesen werden kann.
      // Bei einem neuen Render bzw. einer Navigation wird der Versuch neu geplant.
      if (result.status === 'valid' && result.config.kamera && !kamera?.get()) {
        if (kamera) retry = window.setTimeout(applyDeepLink, 100)
        return
      }

      const url = new URL(window.location.href)
      url.searchParams.delete(MAP_CONFIG_PARAM)
      window.history.replaceState(window.history.state, '', url.href)

      if (result.status === 'invalid') {
        setDeepLinkError(true)
        return
      }

      setDeepLinkError(false)
      loadConfig(result.config, 'Kartenansicht aus Link geladen')
    }

    // Initialer URL-Abgleich nach dem Commit; spätere Navigationen sind Ereignisse.
    queueMicrotask(applyDeepLink)
    window.addEventListener('hashchange', applyDeepLink)
    window.addEventListener('popstate', applyDeepLink)
    return () => {
      active = false
      window.clearTimeout(retry)
      window.removeEventListener('hashchange', applyDeepLink)
      window.removeEventListener('popstate', applyDeepLink)
    }
  }, [map, kamera, loadConfig, linkKey])

  const eigene: EigeneAnsichten | null = eigeneAnsichten
    ? { ansichten, onLoad: loadView, currentConfig: () => toConfig(state, kamera?.get() ?? null) }
    : null

  const clearEverything = () => {
    remember(state, 'Alle Ebenen ausgeblendet')
    update(clearAll)
    onResetAnalysis?.()
    remount()
  }
  const clearOne = (section: SectionId) => {
    update((s) => clearSection(s, section))
    if (section === 'analyse') {
      onResetAnalysis?.()
      remount()
    }
  }
  const select = (section: SectionId) => {
    if (state.openSection !== section) setSheetSize('half')
    update((s) => toggleSection(s, section))
  }

  const setLayerVisible = (key: LayerKey, visible: boolean) => update((s) => setLayer(s, key, visible))
  const binding: AnalysisBinding = {
    resetKey,
    initialAnalysis: state.analysis,
    // neue Kennzahl blendet das Marktraster ein, sonst sähe man die Einfärbung nicht
    onAnalysisChange: (analysis) => update((s) => chooseAnalysis(s, analysis).state)
  }

  const content: Record<SectionId, ReactNode> = {
    ebenen: (
      <EbenenBereich
        state={state}
        rolle={rolle}
        hints={hints}
        hiddenLayers={hiddenLayers}
        onToggleLayer={setLayerVisible}
        onPreset={(id) => update((s) => applyPreset(s, id))}
        onToggleGroup={(group) => update((s) => toggleGroup(s, group))}
        onToggleViews={() => update(toggleViews)}
        eigeneAnsichten={eigene}
      />
    ),
    analyse: analyse(binding),
    empfehlungen,
    fahrzeit: fahrzeit?.({
      zonesVisible: state.layers.isochrones,
      setZonesVisible: (visible) => setLayerVisible('isochrones', visible),
      gapsVisible: visibleOnMap.coverageGaps,
      setGapsVisible: (visible) => {
        // Wer die Lücken einschaltet, soll sie auch sehen: dann die Zonen gleich mit
        if (visible && gapsHidden) setLayerVisible('isochrones', true)
        setLayerVisible('coverageGaps', visible)
      }
    })
  }

  return (
    <div className="km">
      <nav className="km-rail" aria-label="Kartenmenü">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            className="km-tab"
            aria-pressed={open?.id === s.id}
            aria-controls={`km-panel-${s.id}`}
            aria-label={`${s.label}${badgeText({ section: s.id, state, hidden: hiddenLayers })}`}
            title={s.label}
            onClick={() => select(s.id)}
          >
            <span className="km-icon" aria-hidden="true">{s.icon}</span>
            <span className="km-tab-label" aria-hidden="true">{s.label}</span>
            <Badge section={s.id} state={state} hidden={hiddenLayers} />
          </button>
        ))}
        <button
          type="button"
          className="km-tab km-reset-rail"
          aria-label={CLEAR_ALL_LABEL}
          title={CLEAR_ALL_LABEL}
          onClick={clearEverything}
        >
          <span className="km-icon" aria-hidden="true">↺</span>
        </button>
      </nav>

      {/* Alle Bereiche bleiben eingehängt, damit z. B. die Analyse ihre gespeicherte Auswahl auch zugeklappt anwendet */}
      {sections.map((s) => (
        <section
          key={s.id}
          id={`km-panel-${s.id}`}
          className="km-panel"
          data-size={sheetSize}
          aria-label={s.label}
          hidden={open?.id !== s.id}
          style={drag && open?.id === s.id ? { transform: `translateY(${drag}px)` } : undefined}
        >
          <SheetGrip size={sheetSize} onSize={setSheetSize} onClose={close} onDrag={setDrag} />
          <header className="km-panel-h">
            <h2>{s.label}</h2>
            {isClearable(s.id) && (
              <button type="button" className="km-link km-clear-section" onClick={() => clearOne(s.id)}>
                Alle aus
              </button>
            )}
            <button type="button" className="km-close" aria-label={`${s.label} schließen`} onClick={close}>
              ✕
            </button>
          </header>
          <div className="km-panel-b">{content[s.id]}</div>
          {/* Nur auf dem Handy: globales „Alle aus“, abgesetzt vom „Alle aus“ des Bereichs in der Kopfzeile */}
          <footer className="km-panel-f">
            <button type="button" className="btn km-clear-all" onClick={clearEverything}>
              <span aria-hidden="true">↺</span> {CLEAR_ALL_LABEL}
            </button>
          </footer>
        </section>
      ))}

      {deepLinkError && (
        <div className="km-toast">
          <output>Ungültiger Kartenlink ·</output>{' '}
          <button type="button" className="km-link" onClick={() => setDeepLinkError(false)}>
            Schließen
          </button>
        </div>
      )}
      {previous && (
        <div className="km-toast" role="status">
          {previous.message} ·{' '}
          <button type="button" className="km-link" onClick={undo}>
            Rückgängig
          </button>
        </div>
      )}
      {/* Ohne Rückgängig: Wer „Auf der Karte zeigen“ wählt, will den Betrieb sehen; ausblenden geht mit einem Haken */}
      {!canUndo && fokusHint && (
        <div className="km-toast" role="status">
          {fokusHint}
        </div>
      )}
    </div>
  )
}
