import { useEffect, useMemo, useRef, useState } from 'react'
import AustriaMap from '../AustriaMap'
import type { KartenFokus } from '../kartenFokus'
import { istNurKarte, kartenReiter, navEntry, type Mode, type ViewId } from '../shell/navigation'
import ViewOutlet from '../shell/ViewOutlet'
import { KartenAktionenContext, type KartenAktionen, type KartenWerkzeug } from './kartenWerkzeug'
import './kartenbereich.css'

// Die eine Karte der App (#194). Sie wird einmal aufgebaut und bleibt danach eingehängt: Beim Wechsel der Bereiche
// daneben, der Rolle oder auf eine Seite ohne Karte bleiben Ausschnitt, Ebenen, Auswahl und Teststandort erhalten.
// Die früheren Kartenansichten (Cockpit, Lagebild, Erreichbarkeit …) sind Bereiche neben dieser Karte.

/** wie der Umbruch in kartenbereich.css: Karte oben, Bereich darunter */
const GESTAPELT = '(max-width: 1000px)'

type Props = Readonly<{
  view: ViewId
  mode: Mode
  /** false auf den Seiten ohne Karte (Besuchstour, Protokolle …): nur ausgeblendet, nicht abgebaut */
  sichtbar: boolean
  fokus: KartenFokus | null
  onReiter: (view: ViewId) => void
  linkKey: number
  /** ändert sich, wenn außerhalb der Karte ein Lead erfasst wurde */
  leadsStand: number
  /** Regionen des KI-Assistenten ausblenden; nur gesetzt, solange welche auf der Karte sind */
  onRegionenAusblenden?: () => void
}>

export default function Kartenbereich({
  view,
  mode,
  sichtbar,
  fokus,
  onReiter,
  linkKey,
  leadsStand,
  onRegionenAusblenden,
}: Props) {
  // Auf einer Seite ohne Karte den letzten Bereich behalten, damit sich an der Karte nichts ändert
  const [bereich, setBereich] = useState(view)
  if (sichtbar && view !== bereich) setBereich(view)

  const [breit, setBreit] = useState(false)
  const [werkzeug, setWerkzeug] = useState<KartenWerkzeug | null>(null)
  const [geaendert, setGeaendert] = useState(0)
  const aktionen = useMemo<KartenAktionen>(
    () => ({
      starteWerkzeug: (art) => setWerkzeug((vorher) => ({ art, key: (vorher?.key ?? 0) + 1 })),
      leadsGeaendert: () => setGeaendert((n) => n + 1),
    }),
    [],
  )

  // Schmale Bildschirme: Der Bereich liegt unter der Karte. Wer ihn auswählt, soll ihn auch sehen; Bereiche mit
  // eigenem Menüeintrag (z. B. Leads) auch beim Klick in der Seitenleiste.
  const reiterRef = useRef<HTMLElement>(null)
  const ausReiter = useRef(false)
  const ersterAufruf = useRef(true)
  useEffect(() => {
    if (!sichtbar) return
    const zumBereich = ausReiter.current || (!navEntry(bereich).nurReiter && !istNurKarte(bereich))
    ausReiter.current = false
    if (ersterAufruf.current) {
      ersterAufruf.current = false
      if (navEntry(bereich).nurReiter) return
    }
    if (zumBereich && window.matchMedia(GESTAPELT).matches) reiterRef.current?.scrollIntoView({ block: 'start' })
  }, [bereich, sichtbar])

  // Handy: Die Reiter sind breiter als der Bildschirm. Den offenen in die Mitte rücken, sonst liegt er im Aus
  useEffect(() => {
    const leiste = reiterRef.current
    const offen = leiste?.querySelector<HTMLElement>('.on')
    if (!sichtbar || !leiste || !offen) return
    leiste.scrollLeft = offen.offsetLeft - leiste.offsetLeft - (leiste.clientWidth - offen.offsetWidth) / 2
  }, [bereich, mode, sichtbar])

  const nurKarte = istNurKarte(bereich)
  const klassen = ['karten-bereich', nurKarte && 'nur-karte', breit && !nurKarte && 'breit'].filter(Boolean).join(' ')

  return (
    <main className={klassen} hidden={!sichtbar}>
      <nav className="karten-reiter" aria-label="Bereiche neben der Karte" ref={reiterRef}>
        {kartenReiter(mode, bereich).map((n) => (
          <button
            key={n.id}
            type="button"
            className={n.id === bereich ? 'on' : ''}
            aria-current={n.id === bereich ? 'true' : undefined}
            onClick={() => {
              if (n.id === bereich) return
              ausReiter.current = !istNurKarte(n.id)
              onReiter(n.id)
            }}
          >
            {n.reiter}
          </button>
        ))}
        {!nurKarte && (
          <button type="button" className="karten-breite" aria-pressed={breit} onClick={() => setBreit(!breit)}>
            {breit ? 'Bereich schmaler' : 'Bereich breiter'}
          </button>
        )}
      </nav>

      <div className="karten-flaeche">
        <AustriaMap
          height="var(--karten-hoehe)"
          rolle={mode}
          showCoverage={mode === 'dealer'}
          gapsOnlyWithZones
          sichtbar={sichtbar}
          bereich={bereich}
          fokus={fokus}
          linkKey={linkKey}
          leadsStand={leadsStand + geaendert}
          werkzeug={werkzeug}
        />
        {onRegionenAusblenden && (
          <button type="button" className="btn sm karten-regionen" onClick={onRegionenAusblenden}>
            ✕ Regionen des Assistenten ausblenden
          </button>
        )}
      </div>

      {sichtbar && !nurKarte && (
        <section className="karten-panel" key={bereich} aria-label={navEntry(bereich).label}>
          <KartenAktionenContext.Provider value={aktionen}>
            <ViewOutlet view={bereich} />
          </KartenAktionenContext.Provider>
        </section>
      )}
    </main>
  )
}
