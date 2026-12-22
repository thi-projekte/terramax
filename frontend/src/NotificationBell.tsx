import { useEffect, useId, useRef, useState } from 'react'
import type { KartenFokus } from './kartenFokus'
import { ARTEN, REIHENFOLGE } from './mitteilungen/arten'
import { darstellung, untertitel, type Ziel } from './mitteilungen/darstellung'
import {
    istHinweis,
    type Mitteilung,
    type MitteilungenState,
} from './mitteilungen/mitteilungen'
import './NotificationBell.css'

type Props = {
    /** „Auf der Karte zeigen“: zeigt den Kunden auf der Karte (ohne: kein Knopf) */
    onZeigeAufKarte?: (ziel: Omit<KartenFokus, 'key'>) => void
    /** „Lead öffnen“: wechselt zu den Leads und öffnet das Detail (ohne: kein Knopf) */
    onOeffneLead?: (customerId: number) => void
    /** Mitteilungen aus dem notification-service: Hinweise der Woche (Team) und neue Leads (Dealer Principal), #191 */
    mitteilungen: MitteilungenState
    /** „Alle … anzeigen“: wechselt zur Ansicht „Alle Mitteilungen“ */
    onAlleMitteilungen?: () => void
}

type ZeileProps = Readonly<{
    mitteilung: Mitteilung
    nummer: number
    offen: boolean
    onUmschalten: () => void
    /** führt zum Ziel; ohne Funktion ist das Ziel hier nicht möglich */
    onZiel?: (ziel: Ziel) => void
}>

// Eine Zeile der Glocke, gefüllt aus der gemeinsamen Darstellung (mitteilungen/darstellung.tsx, #191). Ein Klick auf
// den Text führt zum Ziel (#192), einen eigenen Knopf dafür gibt es nur in den Details und in der Ansicht
// „Mitteilungen“. Mit Details klappt der Pfeil sie auf. Ohne Ziel klappt auch der Text auf.
function Zeile({ mitteilung, nummer, offen, onUmschalten, onZiel }: ZeileProps) {
    const detailsId = useId()
    const d = darstellung(mitteilung)
    const ziel = d.ziel && onZiel ? d.ziel : null
    return (
        <li className={offen ? 'bell-item bell-item-offen' : 'bell-item'}>
            <span className="bell-rank">{nummer}</span>
            <div className="bell-body">
                <div className="bell-zeile">
                    <button
                        type="button"
                        className="bell-toggle"
                        title={ziel?.text}
                        disabled={!ziel && !d.details}
                        onClick={ziel ? () => onZiel?.(ziel) : onUmschalten}
                    >
                        <span className="bell-reason">
                            {mitteilung.ungelesen && <span className="badge">neu</span>} {d.titel}
                        </span>
                        {d.zeilen.map((zeile, index) => (
                            <span key={index} className={index === d.zeilen.length - 1 && d.details ? 'bell-kurz' : 'bell-meta'}>
                                {zeile}
                            </span>
                        ))}
                    </button>
                    {d.details && (
                        <button
                            type="button"
                            className="bell-aufklappen"
                            aria-expanded={offen}
                            aria-controls={detailsId}
                            aria-label={offen ? 'Details zuklappen' : 'Details aufklappen'}
                            onClick={onUmschalten}
                        >
                            <span aria-hidden="true">{offen ? '▴' : '▾'}</span>
                        </button>
                    )}
                </div>
                {d.details && offen && (
                    <div id={detailsId} className="bell-details">
                        {d.details}
                        {ziel && (
                            <div className="bell-actions">
                                <button type="button" className="bell-action" onClick={() => onZiel?.(ziel)}>
                                    {ziel.text}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </li>
    )
}

// Weitere Hinweise („more“, z. B. mit mittlerer Konfidenz, #131) hinter die sichtbaren: Sie füllen nur freie Plätze
const nachrangig = (m: Mitteilung) => istHinweis(m) && m.placement === 'more'
const wichtigsteZuerst = (liste: Mitteilung[]) => [
    ...liste.filter((m) => !nachrangig(m)),
    ...liste.filter(nachrangig),
]

// Glocke (#24, #191): je Art ein Abschnitt aus der einen Liste des notification-service, in der Reihenfolge der
// Arten-Tabelle (mitteilungen/arten.ts): Hinweise der Woche fürs ganze Team, neue Leads für den Dealer Principal
// (#190). Ein Zähler über alle Arten. Ein Klick auf einen Eintrag markiert ihn als gelesen und führt zum Ziel (#192,
// #193); Aufklappen allein zählt nicht als gelesen.
function NotificationBell({ onZeigeAufKarte, onOeffneLead, mitteilungen, onAlleMitteilungen }: Props) {
    const [open, setOpen] = useState(false)
    const glocke = useRef<HTMLDivElement>(null)

    // Ein Klick außerhalb schließt die Glocke. Capture, weil die Karte Klicks selbst verarbeitet und abfangen kann
    useEffect(() => {
        if (!open) return
        const beiKlick = (e: PointerEvent) => {
            if (!glocke.current?.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('pointerdown', beiKlick, true)
        return () => document.removeEventListener('pointerdown', beiKlick, true)
    }, [open])

    // höchstens ein Hinweis aufgeklappt, damit die Liste kurz bleibt
    const [aufgeklappt, setAufgeklappt] = useState<string | null>(null)
    const { eintraege, ungelesen, error, speicherFehler, loading, markieren, alleGelesen } = mitteilungen

    const lesen = (m: Mitteilung) => {
        if (m.ungelesen) markieren([m.id], { read: true })
    }
    const umschalten = (id: string) => setAufgeklappt((vorher) => (vorher === id ? null : id))
    // Ziel nur, wenn die Shell es anbietet: Lead öffnen bzw. auf der Karte zeigen
    const zielMoeglich = (ziel: Ziel) => (ziel.lead !== undefined ? !!onOeffneLead : !!onZeigeAufKarte)
    const gehe = (m: Mitteilung, ziel: Ziel) => {
        lesen(m)
        setOpen(false)
        if (ziel.lead !== undefined) onOeffneLead?.(ziel.lead)
        else if (ziel.karte) onZeigeAufKarte?.(ziel.karte)
    }
    const alleAnzeigen = onAlleMitteilungen
        ? () => {
              setOpen(false)
              onAlleMitteilungen()
          }
        : undefined

    const zeile = (m: Mitteilung, nummer: number) => {
        const ziel = darstellung(m).ziel
        return (
            <Zeile
                key={m.id}
                mitteilung={m}
                nummer={nummer}
                offen={aufgeklappt === m.id}
                onUmschalten={() => umschalten(m.id)}
                onZiel={ziel && zielMoeglich(ziel) ? (z) => gehe(m, z) : undefined}
            />
        )
    }

    // Die Glocke zeigt einen Auszug; stehen nicht alle da, führt der Knopf zur vollständigen Liste
    const auszug = (gezeigt: Mitteilung[], gesamt: number) => (
        <>
            {gezeigt.length > 0 && <ol className="bell-list">{gezeigt.map((m, index) => zeile(m, index + 1))}</ol>}
            {gesamt > gezeigt.length && alleAnzeigen && (
                <button type="button" className="bell-alle" onClick={alleAnzeigen}>
                    Alle {gesamt} anzeigen <span aria-hidden="true">→</span>
                </button>
            )}
        </>
    )

    return (
        <div className="bell" ref={glocke}>
            <button className="bell-button" aria-label="Mitteilungen" aria-expanded={open} onClick={() => setOpen(!open)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                <span>Mitteilungen</span>
                {ungelesen > 0 && (
                    <span className="badge" aria-label={`${ungelesen} ungelesene Mitteilungen`}>
                        {ungelesen}
                    </span>
                )}
            </button>

            {open && (
                <div className="bell-panel">
                    {loading && !eintraege && <p className="bell-status">Mitteilungen werden geladen …</p>}
                    {error && (
                        <div className="bell-status" role="alert">
                            <p>Mitteilungen konnten nicht geladen werden: {error}</p>
                            <button type="button" className="bell-text-button" onClick={mitteilungen.reload}>
                                Erneut versuchen
                            </button>
                        </div>
                    )}
                    {speicherFehler && (
                        <p className="bell-status" role="alert">
                            Änderung nicht gespeichert: {speicherFehler}
                        </p>
                    )}
                    {eintraege &&
                        REIHENFOLGE.map((art) => {
                            const info = ARTEN[art]
                            const liste = eintraege.filter((m) => m.art === art)
                            if (liste.length === 0 && info.leerText === null) return null
                            const neu = liste.filter((m) => m.ungelesen).length
                            return (
                                <div key={art} className="bell-abschnitt">
                                    <div className="bell-header">
                                        <span>
                                            <span className="bell-heading">{info.abschnitt}</span>
                                            {untertitel(liste) && <span className="bell-subheading">{untertitel(liste)}</span>}
                                        </span>
                                        {neu > 0 && (
                                            <button type="button" className="bell-text-button" onClick={() => alleGelesen(art)}>
                                                Alle gelesen
                                            </button>
                                        )}
                                    </div>
                                    {liste.length === 0 ? (
                                        <p className="bell-status">{info.leerText}</p>
                                    ) : (
                                        auszug(wichtigsteZuerst(liste).slice(0, info.maxGlocke), liste.length)
                                    )}
                                </div>
                            )
                        })}
                </div>
            )}
        </div>
    )
}

export default NotificationBell
