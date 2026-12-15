import { useEffect, useId, useRef, useState } from 'react'
import { fetchWeeklyAlerts, getLastDeliveryDate, isoDate, type Alert, type WeeklyAlerts } from './alerts'
import { EmpfehlungKonfidenz } from './empfehlung/EmpfehlungKonfidenz'
import { anzahl } from './empfehlung/empfehlung'
import { crmLink, type KartenFokus } from './kartenFokus'
import { ebeneFuerBetrieb } from './kartenmenue/fokusEbene'
import { KonfidenzBalken } from './konfidenz/Konfidenz'
import { balkenFuer } from './konfidenz/datenquellen'
import { TerraMaxError } from './terramaxApi'
import './NotificationBell.css'

type Props = {
    deliveryDay: number
    /** „Auf der Karte zeigen“: wechselt zur Marktkarte und zeigt den Kunden (ohne: kein Knopf) */
    onZeigeAufKarte?: (ziel: Omit<KartenFokus, 'key'>) => void
    /** „Lead öffnen“: wechselt zu den Leads und öffnet das Detail (ohne: kein Knopf) */
    onOeffneLead?: (customerId: number) => void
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

type HinweisProps = Readonly<{
    alert: Alert
    nummer: number
    offen: boolean
    onUmschalten: () => void
    onZeigeAufKarte?: (alert: Alert) => void
    onOeffneLead?: (alert: Alert) => void
}>

// Ein Hinweis: kompakt mit Anlass, Kunde und Konfidenz; ein Klick klappt Grundlage, Bewertung und Aktionen auf.
function Hinweis({ alert, nummer, offen, onUmschalten, onZeigeAufKarte, onOeffneLead }: HinweisProps) {
    const detailsId = useId()
    const crm = crmLink(alert.crmUrl)
    const aufKarte = onZeigeAufKarte && alert.latitude !== null && alert.longitude !== null
    const leadOeffnen = onOeffneLead && alert.lead
    return (
        <li className={offen ? 'bell-item bell-item-offen' : 'bell-item'}>
            <span className="bell-rank">{nummer}</span>
            <div className="bell-body">
                <button type="button" className="bell-toggle" aria-expanded={offen} aria-controls={detailsId} onClick={onUmschalten}>
                    <span className="bell-reason">{alert.reason}</span>
                    <span className="bell-meta">
                        {alert.customerName ?? 'Unbekannter Kunde'}
                        {alert.region && ` · ${alert.region}`}
                        {alert.lead && ' · Lead'}
                    </span>
                    <span className="bell-kurz">
                        <KonfidenzBalken anzahl={balkenFuer(alert.confidence.level)} /> Konfidenz {alert.confidence.level}
                        <span className="bell-chevron" aria-hidden="true">{offen ? '▴' : '▾'}</span>
                    </span>
                </button>
                {offen && (
                    <div id={detailsId} className="bell-details">
                        <p className="bell-meta">Quelle: {alert.source}</p>
                        <EmpfehlungKonfidenz bewertung={alert.confidence} grundlage={alert.basedOn} />
                        {(aufKarte || crm || leadOeffnen) && (
                            <div className="bell-actions">
                                {leadOeffnen && (
                                    <button type="button" className="bell-action" onClick={() => onOeffneLead(alert)}>
                                        Lead öffnen
                                    </button>
                                )}
                                {aufKarte && (
                                    <button type="button" className="bell-action" onClick={() => onZeigeAufKarte(alert)}>
                                        Auf der Karte zeigen
                                    </button>
                                )}
                                {crm && (
                                    <a className="bell-action" href={crm} target="_blank" rel="noopener noreferrer">
                                        Im CRM öffnen
                                    </a>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </li>
    )
}

// Glocke mit den Hinweisen der Woche (#24). Geladen wird erst beim Öffnen: Der Service erzeugt die Liste beim ersten
// Abruf der Woche und lässt sie dabei bewerten (#131), das soll nicht schon beim Start der App passieren.
function NotificationBell({ deliveryDay, onZeigeAufKarte, onOeffneLead }: Props) {
    const [open, setOpen] = useState(false)
    const [mehr, setMehr] = useState(false)
    // höchstens ein Hinweis aufgeklappt, damit die Liste kurz bleibt
    const [aufgeklappt, setAufgeklappt] = useState<string | null>(null)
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

    const umschalten = (id: string) => setAufgeklappt((vorher) => (vorher === id ? null : id))
    const zeigen = onZeigeAufKarte
        ? (alert: Alert) => {
              if (alert.latitude === null || alert.longitude === null) return
              setOpen(false)
              onZeigeAufKarte({
                  name: alert.customerName ?? 'Unbekannter Kunde',
                  region: alert.region,
                  anlass: alert.reason,
                  latitude: alert.latitude,
                  longitude: alert.longitude,
                  crmUrl: alert.crmUrl,
                  // Kunden stehen nicht sicher in der Kunden-Ebene (CRM-Export, andere IDs), dann keine Ebene
                  ebene: ebeneFuerBetrieb({ lead: alert.lead }),
              })
          }
        : undefined
    const oeffnen = onOeffneLead
        ? (alert: Alert) => {
              setOpen(false)
              onOeffneLead(alert.customerId)
          }
        : undefined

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
                                <Hinweis
                                    key={alert.id}
                                    alert={alert}
                                    nummer={index + 1}
                                    offen={aufgeklappt === alert.id}
                                    onUmschalten={() => umschalten(alert.id)}
                                    onZeigeAufKarte={zeigen}
                                    onOeffneLead={oeffnen}
                                />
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
                                        <Hinweis
                                            key={alert.id}
                                            alert={alert}
                                            nummer={daten.alerts.length + index + 1}
                                            offen={aufgeklappt === alert.id}
                                            onUmschalten={() => umschalten(alert.id)}
                                            onZeigeAufKarte={zeigen}
                                            onOeffneLead={oeffnen}
                                        />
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
