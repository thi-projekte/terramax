import './mitteilungen.css'
import { QUELLE_LABEL, STATUS_LABEL } from '../ui/format'
import { zeitpunkt, type Mitteilung, type MitteilungStatus } from './mitteilungen'

type Props = {
  eintraege: Mitteilung[]
  /** Öffnet den Lead in der Leads-Ansicht, ist er inzwischen Kunde, den Kunden (#192); ohne Funktion kein Knopf */
  onOeffneLead?: (customerId: number) => void
  /** Status setzen (#193); ein Klick auf die Mitteilung markiert sie als gelesen */
  onMarkieren?: (ids: string[], status: MitteilungStatus) => void
  /** Knöpfe gelesen/ungelesen und archivieren/zurückholen, nur in der Ansicht „Mitteilungen“ */
  mitAktionen?: boolean
  /** Text, wenn die Liste leer ist (je Filter) */
  leerText?: string
}

// Liste der Mitteilungen, gemeinsam für die Ansicht „Mitteilungen“ und das Lagebild.
// Ein Klick auf die Mitteilung selbst führt zum selben Ziel wie der Knopf (#192).
export default function MitteilungsListe({ eintraege, onOeffneLead, onMarkieren, mitAktionen, leerText }: Props) {
  if (eintraege.length === 0) return <p className="empty">{leerText ?? 'Noch keine Mitteilungen.'}</p>

  // Klick auf die Mitteilung: als gelesen markieren und zum Ziel (#193, #192)
  const oeffnen = (m: Mitteilung) => {
    if (m.ungelesen) onMarkieren?.([m.id], { read: true })
    onOeffneLead?.(m.customerId)
  }

  return (
    <ul className="mitteilungen">
      {eintraege.map((m) => {
        const ziel = m.lead ? 'Lead öffnen' : 'Kunde öffnen'
        const inhalt = (
          <>
            <span>
              {m.ungelesen && <span className="badge">neu</span>} Neuer Lead
              {m.lead?.note?.createdByName && (
                <>
                  {' '}
                  von <b>{m.lead.note.createdByName}</b>
                </>
              )}
              : <span className="strong">{m.lead?.name ?? `Kunde ${m.customerId}`}</span>
              {m.lead?.city && `, ${m.lead.city}`}
            </span>
            <span className="xs muted">
              {zeitpunkt(m.time)}
              {m.lead?.source && ` · ${QUELLE_LABEL[m.lead.source]}`}
              {m.lead?.note?.eventName && ` · ${m.lead.note.eventName}`}
              {m.lead && ` · ${STATUS_LABEL[m.lead.status] ?? m.lead.status}`}
              {!m.lead && ' · nicht mehr in der Leadliste'}
            </span>
          </>
        )
        return (
          <li key={m.id} className={m.ungelesen ? 'mitteilung ungelesen' : 'mitteilung'}>
            {onOeffneLead ? (
              <button
                type="button"
                className="mitteilung-text mitteilung-link"
                title={ziel}
                onClick={() => oeffnen(m)}
              >
                {inhalt}
              </button>
            ) : (
              <div className="mitteilung-text">{inhalt}</div>
            )}
            {onOeffneLead && (
              <button type="button" className="btn sm" onClick={() => oeffnen(m)}>
                {ziel}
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
