import './mitteilungen.css'
import type { KartenFokus } from '../kartenFokus'
import { darstellung } from './darstellung'
import type { Mitteilung, MitteilungStatus } from './mitteilungen'

type Props = {
  eintraege: Mitteilung[]
  /** Öffnet den Lead in der Leads-Ansicht, ist er inzwischen Kunde, den Kunden (#192); ohne Funktion kein Knopf */
  onOeffneLead?: (customerId: number) => void
  /** „Auf der Karte zeigen“ für Hinweise mit Koordinaten (#191); ohne Funktion kein Knopf */
  onZeigeAufKarte?: (ziel: Omit<KartenFokus, 'key'>) => void
  /** Status setzen (#193); ein Klick auf die Mitteilung markiert sie als gelesen */
  onMarkieren?: (ids: string[], status: MitteilungStatus) => void
  /** Knöpfe gelesen/ungelesen und archivieren/zurückholen, nur in der Ansicht „Mitteilungen“ */
  mitAktionen?: boolean
  /** Text, wenn die Liste leer ist (je Filter) */
  leerText?: string
}

// Liste der Mitteilungen für die Ansicht „Mitteilungen“ und das Lagebild; jede Zeile aus darstellung.tsx (#191).
// Ein Klick auf die Mitteilung selbst führt zum selben Ziel wie der Knopf (#192) und markiert sie als gelesen (#193).
export default function MitteilungsListe({
  eintraege,
  onOeffneLead,
  onZeigeAufKarte,
  onMarkieren,
  mitAktionen,
  leerText,
}: Props) {
  if (eintraege.length === 0) return <p className="empty">{leerText ?? 'Noch keine Mitteilungen.'}</p>

  return (
    <ul className="mitteilungen">
      {eintraege.map((m) => {
        // Inhalt und Ziel aus der gemeinsamen Darstellung, wie in der Glocke (#191)
        const d = darstellung(m)
        const ziel =
          d.ziel && (d.ziel.lead !== undefined ? onOeffneLead : onZeigeAufKarte) ? d.ziel : null
        const zielText = ziel?.text
        const oeffnen = () => {
          if (m.ungelesen) onMarkieren?.([m.id], { read: true })
          if (ziel?.lead !== undefined) onOeffneLead?.(ziel.lead)
          else if (ziel?.karte) onZeigeAufKarte?.(ziel.karte)
        }
        const inhalt = (
          <>
            <span>
              {m.ungelesen && <span className="badge">neu</span>} <span className="strong">{d.titel}</span>
            </span>
            {d.zeilen.map((zeile, index) => (
              <span key={index} className="xs muted">
                {zeile}
              </span>
            ))}
          </>
        )
        return (
          <li key={m.id} className={m.ungelesen ? 'mitteilung ungelesen' : 'mitteilung'}>
            {zielText ? (
              <button type="button" className="mitteilung-text mitteilung-link" title={zielText} onClick={oeffnen}>
                {inhalt}
              </button>
            ) : (
              <div className="mitteilung-text">{inhalt}</div>
            )}
            {zielText && (
              <button type="button" className="btn sm" onClick={oeffnen}>
                {zielText}
              </button>
            )}
            {mitAktionen && onMarkieren && (
              <span className="mitteilung-aktionen">
                <button type="button" className="btn sm" onClick={() => onMarkieren([m.id], { read: m.ungelesen })}>
                  {m.ungelesen ? 'Als gelesen' : 'Als ungelesen'}
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => onMarkieren([m.id], { archived: !m.archiviert })}
                >
                  {m.archiviert ? 'Zurückholen' : 'Archivieren'}
                </button>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
