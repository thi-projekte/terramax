import { useState } from 'react'
import { EmpfehlungKonfidenz } from '../empfehlung/EmpfehlungKonfidenz'
import { anzahl, type Empfehlung, type TourEmpfehlungen } from '../empfehlung/empfehlung'

// Bausteine für „Besuchsplan prüfen“ (#131): Begründung mit Konfidenz je Kunde, Alternativen unter „Mehr anzeigen“.

/** Begründung, Grundlage und Konfidenz zu einem Kunden. */
export function PlanBegruendung({ empfehlung }: Readonly<{ empfehlung: Empfehlung | undefined }>) {
  if (!empfehlung) return null
  return (
    <div className="tour-plan-empfehlung">
      {empfehlung.reason && <p className="tour-plan-grund">{empfehlung.reason}</p>}
      <EmpfehlungKonfidenz bewertung={empfehlung.confidence} grundlage={empfehlung.basedOn} />
    </div>
  )
}

/**
 * Weitere Vorschläge mit mittlerer Konfidenz (oder ohne Platz im Plan) zum Aufklappen, dazu die Zahl der
 * ausgeblendeten. Die Alternativen sind nicht auf der Tour; sie zeigen, wen die Planung noch in Betracht gezogen hat.
 */
export function PlanAlternativen({ daten }: Readonly<{ daten: TourEmpfehlungen }>) {
  const [offen, setOffen] = useState(false)
  const alternativen = daten.alternatives
  if (alternativen.length === 0 && daten.hidden === 0) return null

  return (
    <section className="tour-plan-mehr" aria-label="Alternativen, nicht auf der Tour">
      <div className="tour-plan-mehr-kopf">
        <span className="tour-uebersicht-label">Alternativen · nicht auf der Tour</span>
        {alternativen.length > 0 && (
          <button type="button" className="empfehlung-mehr" aria-expanded={offen} onClick={() => setOffen(!offen)}>
            {offen ? 'Weniger anzeigen' : `Mehr anzeigen (${anzahl(alternativen.length, 'weiterer Vorschlag', 'weitere Vorschläge')})`}
          </button>
        )}
      </div>
      {offen && (
        <>
          <p className="empfehlung-ausgeblendet">Zur Einordnung: Diese Kunden hat die Planung noch in Betracht gezogen.</p>
          <ul className="tour-plan-alternativen">
            {alternativen.map((e) => (
              <li key={e.customerId}>
                <span className="tour-plan-name">
                  <strong>{e.name ?? `Kunde ${e.customerId}`}</strong>
                  {e.region && <small>{e.region}</small>}
                </span>
                <PlanBegruendung empfehlung={e} />
              </li>
            ))}
          </ul>
        </>
      )}
      {daten.hidden > 0 && (
        <p className="empfehlung-ausgeblendet">
          {anzahl(daten.hidden, 'Vorschlag', 'Vorschläge')} mit niedriger Konfidenz ausgeblendet.
        </p>
      )}
    </section>
  )
}
