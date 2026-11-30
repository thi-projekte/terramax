import { useEffect, useRef, useState } from 'react'
import { fetchWeeklyAlerts, getLastDeliveryDate, isoDate, type Alert, type WeeklyAlerts } from './alerts'
import { EmpfehlungKonfidenz } from './empfehlung/EmpfehlungKonfidenz'
import { anzahl } from './empfehlung/empfehlung'
import { TerraMaxError } from './terramaxApi'
import './NotificationBell.css'

type Props = {
    deliveryDay: number
}

type Stand =
    | { key: string; status: 'laedt' }
    | { key: string; status: 'fehler'; meldung: string }
    | { key: string; status: 'da'; daten: WeeklyAlerts }

function fehlertext(e: unknown): string {
    if (e instanceof TerraMaxError && e.status === 403) {
        return 'Hinweise gibt es für Sales Professionals und Dealer Principals eines Händlers.'
    }
    return e instanceof Error ? `Hinweise konnten nicht geladen werden: ${e.message}` : 'Hinweise konnten nicht geladen werden.'
}

function Hinweis({ alert, nummer }: Readonly<{ alert: Alert; nummer: number }>) {
    return (
        <li className="bell-item">
            <span className="bell-rank">{nummer}</span>
            <div className="bell-body">
                <p className="bell-reason">{alert.reason}</p>
                <p className="bell-meta">
                    {alert.customerName ?? 'Unbekannter Kunde'}
                    {alert.region && ` · ${alert.region}`}
                    {alert.lead && ' · Lead'} · Quelle: {alert.source}
                </p>
                <EmpfehlungKonfidenz bewertung={alert.confidence} grundlage={alert.basedOn} />
            </div>
        </li>
    )
}

// Glocke mit den Hinweisen der Woche (#24). Geladen wird erst beim Öffnen: Der Service erzeugt die Liste beim ersten
// Abruf der Woche und lässt sie dabei bewerten (#131), das soll nicht schon beim Start der App passieren.
function NotificationBell({ deliveryDay }: Props) {
    const [open, setOpen] = useState(false)
    const [mehr, setMehr] = useState(false)
    const [stand, setStand] = useState<Stand | null>(null)
    const angefragt = useRef<string | null>(null)

    const deliveredOn = getLastDeliveryDate(deliveryDay)
    const key = isoDate(deliveredOn)

    const laden = (fuer: string) => {
        angefragt.current = fuer
        setStand({ key: fuer, status: 'laedt' })
        fetchWeeklyAlerts(fuer)
            .then((daten) => setStand((vorher) => (vorher?.key === fuer ? { key: fuer, status: 'da', daten } : vorher)))
            .catch((e: unknown) =>
                setStand((vorher) => (vorher?.key === fuer ? { key: fuer, status: 'fehler', meldung: fehlertext(e) } : vorher)),
            )
    }

    // Erst beim Öffnen laden, und neu, wenn sich der Zustelltag in den Einstellungen ändert
    useEffect(() => {
        if (open && angefragt.current !== key) {
            laden(key)
        }
    }, [open, key])

    const aktuell = stand?.key === key ? stand : null
    const daten = aktuell?.status === 'da' ? aktuell.daten : null
    const leer = daten !== null && daten.alerts.length === 0 && daten.more.length === 0

    return (
        <div className="bell">
            <button className="bell-button" aria-expanded={open} onClick={() => setOpen(!open)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                <span>Notifications</span>
            </button>

            {open && (
                <div className="bell-panel">
                    <div className="bell-header">
                        <span className="bell-heading">Hinweise der Woche</span>
                        <span className="bell-subheading">
                            {daten?.dealerName ?? 'Dein Händler'} · zugestellt am{' '}
                            {deliveredOn.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
                        </span>
                    </div>

                    {(aktuell === null || aktuell.status === 'laedt') && <p className="bell-status">Hinweise werden geladen …</p>}
                    {aktuell?.status === 'fehler' && (
                        <div className="bell-status" role="alert">
                            <p>{aktuell.meldung}</p>
                            <button type="button" className="bell-text-button" onClick={() => laden(key)}>
                                Erneut versuchen
                            </button>
                        </div>
                    )}
                    {leer && <p className="bell-status">Diese Woche gibt es keine Hinweise.</p>}

                    {daten && daten.alerts.length > 0 && (
                        <ol className="bell-list">
                            {daten.alerts.map((alert, index) => (
                                <Hinweis key={alert.id} alert={alert} nummer={index + 1} />
                            ))}
                        </ol>
                    )}

                    {daten && daten.more.length > 0 && (
                        <div className="bell-more">
                            <button type="button" className="bell-text-button" aria-expanded={mehr} onClick={() => setMehr(!mehr)}>
                                {/* nicht „mit mittlerer Konfidenz“: über fünf Hinweise hinaus landen hier auch hohe und unbewertete */}
                                {mehr ? 'Weniger anzeigen' : `Mehr anzeigen (${anzahl(daten.more.length, 'weiterer Hinweis', 'weitere Hinweise')})`}
                            </button>
                            {mehr && (
                                <ol className="bell-list">
                                    {daten.more.map((alert, index) => (
                                        <Hinweis key={alert.id} alert={alert} nummer={daten.alerts.length + index + 1} />
                                    ))}
                                </ol>
                            )}
                        </div>
                    )}

                    {daten && daten.hidden > 0 && (
                        <p className="bell-footnote">
                            {anzahl(daten.hidden, 'Hinweis', 'Hinweise')} mit niedriger Konfidenz ausgeblendet.
                        </p>
                    )}
                </div>
            )}
        </div>
    )
}

export default NotificationBell
