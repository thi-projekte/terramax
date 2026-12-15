import './mitteilungen.css'
import { QUELLE_LABEL, STATUS_LABEL } from '../ui/format'
import { zeitpunkt, type Mitteilung } from './mitteilungen'

type Props = {
  eintraege: Mitteilung[]
  /** Öffnet den Lead in der Leads-Ansicht, ist er inzwischen Kunde, den Kunden (#192); ohne Funktion kein Knopf */
  onOeffneLead?: (customerId: number) => void
}

// Liste der Mitteilungen, gemeinsam für die Ansicht „Mitteilungen“ und das Lagebild.
// Ein Klick auf die Mitteilung selbst führt zum selben Ziel wie der Knopf (#192).
export default function MitteilungsListe({ eintraege, onOeffneLead }: Props) {
  if (eintraege.length === 0) return <p className="empty">Noch keine Mitteilungen.</p>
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
                onClick={() => onOeffneLead(m.customerId)}
              >
                {inhalt}
              </button>
            ) : (
              <div className="mitteilung-text">{inhalt}</div>
            )}
            {onOeffneLead && (
              <button type="button" className="btn sm" onClick={() => onOeffneLead(m.customerId)}>
                {ziel}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
