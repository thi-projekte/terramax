import type { Konfidenzstufe } from '../konfidenz/datenquellen'
import type { Kunde } from './engineApi'
import type { Punkt } from './route'
import { empfehlungFuer, type PlanEmpfehlungen } from './usePlanEmpfehlungen'

// Grafische Zusammenfassung oben im Besuchsplan (#176): Zahlen zur Tour, Verteilung der Konfidenz und die Stopps
// als Zeitleiste. Ändert sich der Plan (Umsortieren, Entfernen, Lead hinzufügen), rechnet die Übersicht mit.
// Strecke und Fahrzeit stehen bewusst nur unter „Tourroute“ (Straße statt Luftlinie), damit es keine zwei Zahlen gibt.

const STUFEN: { stufe: Konfidenzstufe; label: string }[] = [
  { stufe: 'hoch', label: 'hoch' },
  { stufe: 'mittel', label: 'mittel' },
  { stufe: 'niedrig', label: 'niedrig' },
  { stufe: 'unbekannt', label: 'ohne Bewertung' },
]

type Props = Readonly<{
  plan: Kunde[]
  basis: Punkt | null
  empfehlungen: PlanEmpfehlungen
}>

export function PlanUebersicht({ plan, basis, empfehlungen }: Props) {
  const leads = plan.filter((k) => k.lead).length
  const erstbesuche = plan.filter((k) => !k.letzterBesuch).length

  // Konfidenz je Besuch; von Hand hinzugefügte Leads haben keine Empfehlung und zählen als „ohne Bewertung“
  const zaehlung = new Map<Konfidenzstufe, number>()
  if (empfehlungen.status === 'da') {
    for (const kunde of plan) {
      const stufe = empfehlungFuer(empfehlungen, kunde)?.confidence.level ?? 'unbekannt'
      zaehlung.set(stufe, (zaehlung.get(stufe) ?? 0) + 1)
    }
  }

  return (
    <section className="tour-uebersicht" aria-label="Übersicht des Besuchsplans">
      <dl className="tour-zahlen">
        <div>
          <dt>Besuche</dt>
          <dd>{plan.length}</dd>
        </div>
        <div>
          <dt>Kunden</dt>
          <dd>{plan.length - leads}</dd>
        </div>
        <div>
          <dt>Leads</dt>
          <dd>{leads}</dd>
        </div>
        <div>
          <dt>Erstbesuche</dt>
          <dd>{erstbesuche}</dd>
        </div>
      </dl>

      {zaehlung.size > 0 && (
        <div className="tour-konfidenz">
          <span className="tour-uebersicht-label">Konfidenz der Vorschläge</span>
          <div className="tour-konfidenz-balken" role="img" aria-label={STUFEN.filter((s) => zaehlung.get(s.stufe)).map((s) => `${zaehlung.get(s.stufe)} ${s.label}`).join(', ')}>
            {STUFEN.filter((s) => zaehlung.get(s.stufe)).map((s) => (
              <span key={s.stufe} className={`stufe-${s.stufe}`} style={{ flexGrow: zaehlung.get(s.stufe) }} />
            ))}
          </div>
          <div className="tour-konfidenz-legende">
            {STUFEN.filter((s) => zaehlung.get(s.stufe)).map((s) => (
              <span key={s.stufe}>
                <i className={`stufe-${s.stufe}`} /> {zaehlung.get(s.stufe)} {s.label}
              </span>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="tour-uebersicht-label">Ablauf</span>
        <ol className="tour-zeitleiste">
          {basis && <li className="basis">⌂ Start</li>}
          {plan.map((kunde, index) => (
            <li key={kunde.kundeId} className={kunde.lead ? 'lead' : undefined} title={kunde.ort ? `${kunde.name} · ${kunde.ort}` : kunde.name}>
              <b>{index + 1}</b> {kunde.name}
            </li>
          ))}
          {basis && <li className="basis">⌂ Ende</li>}
        </ol>
      </div>

    </section>
  )
}
