import { useEffect, useState } from 'react'
import { getLeads, type Lead } from '../api/terramaxApi'
import { STATUS_LABEL } from '../ui/format'
import type { Kunde, KundeLead } from './engineApi'

// "Besuchsplan prüfen": offene Leads (LEAD, QUALIFIED) von Hand zur Tour hinzufügen. Der Planer schlägt nur
// Bestandskunden vor; ausgewählte Leads hängt die Engine beim Bestätigen per POST /tours/{id}/stops an.

type Laden = { status: 'laedt' } | { status: 'da'; leads: Lead[] } | { status: 'fehler'; meldung: string }

export function LeadTag({ lead }: Readonly<{ lead: KundeLead | null | undefined }>) {
  if (!lead) return null
  return <span className={`tag ${lead}`}>{STATUS_LABEL[lead] ?? lead}</span>
}

function istOffen(lead: Lead): lead is Lead & { status: KundeLead } {
  return lead.status === 'LEAD' || lead.status === 'QUALIFIED'
}

/** Lead als Eintrag im Besuchsplan; Position und Entfernung setzt TerraMax nach dem Bestätigen. */
function alsKunde(lead: Lead & { status: KundeLead }): Kunde {
  return {
    position: 0,
    kundeId: String(lead.customerId),
    name: lead.name,
    ort: lead.city ?? '',
    latitude: lead.latitude,
    longitude: lead.longitude,
    letzterBesuch: null,
    entfernungKm: null,
    lead: lead.status,
  }
}

export function LeadHinzufuegen({
  imPlan,
  onHinzufuegen,
  busy,
}: Readonly<{ imPlan: ReadonlySet<string>; onHinzufuegen: (kunde: Kunde) => void; busy: boolean }>) {
  const [offen, setOffen] = useState(false)
  const [laden, setLaden] = useState<Laden>({ status: 'laedt' })
  const [suche, setSuche] = useState('')

  useEffect(() => {
    if (!offen) return
    let aktiv = true
    getLeads()
      .then((leads) => aktiv && setLaden({ status: 'da', leads }))
      .catch((e: unknown) => aktiv && setLaden({ status: 'fehler', meldung: e instanceof Error ? e.message : String(e) }))
    return () => {
      aktiv = false
    }
  }, [offen])

  if (!offen) {
    return (
      <div className="tour-actions tour-lead-add">
        <button type="button" disabled={busy} onClick={() => setOffen(true)}>
          + Lead hinzufügen
        </button>
      </div>
    )
  }

  const begriff = suche.trim().toLowerCase()
  const auswahl =
    laden.status === 'da'
      ? laden.leads
          .filter(istOffen)
          .filter((l) => !imPlan.has(String(l.customerId)))
          .filter((l) => begriff === '' || `${l.name} ${l.city ?? ''}`.toLowerCase().includes(begriff))
      : []

  return (
    <div className="tour-lead-picker">
      <div className="tour-lead-picker-head">
        <input
          type="search"
          placeholder="Lead suchen (Name oder Ort)"
          aria-label="Lead suchen"
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
        />
        <button type="button" onClick={() => setOffen(false)}>
          Schließen
        </button>
      </div>
      {laden.status === 'laedt' && <p>Leads werden geladen …</p>}
      {laden.status === 'fehler' && <p className="tour-error">Leads konnten nicht geladen werden: {laden.meldung}</p>}
      {laden.status === 'da' && auswahl.length === 0 && <p className="tour-hint">Keine offenen Leads zum Hinzufügen.</p>}
      {auswahl.length > 0 && (
        <ul className="tour-plan tour-lead-list">
          {auswahl.map((lead) => (
            <li key={lead.customerId}>
              <span className="tour-plan-name">
                <span>
                  <strong>{lead.name}</strong>
                  {lead.city && <> · {lead.city}</>} <LeadTag lead={lead.status} />
                </span>
                {lead.latitude == null && <small>ohne Koordinaten, keine Entfernung</small>}
              </span>
              <span className="tour-plan-buttons">
                <button
                  type="button"
                  aria-label={`${lead.name} hinzufügen`}
                  disabled={busy}
                  onClick={() => onHinzufuegen(alsKunde(lead))}
                >
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
