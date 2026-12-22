import { useEffect, useMemo, useState } from 'react'
import { getCustomers, getLeads, type Customer, type Lead } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useKartenAktionen } from '../karte/kartenWerkzeug'
import { useShell } from '../shell/shellContext'
import { ComingSoon, Loading } from '../ui/components'
import { QUELLE_LABEL, STATUS_LABEL, datum, ort } from '../ui/format'
import CustomerDrawer from './CustomerDrawer'
import LeadDetail from './LeadDetail'
import { leadFollowUpFaellig, leadFollowUpUeberfaellig, offenerLead } from './kennzahlen'

// Leads & Kunden (Prototyp: viewLeads / viewCustomers)

type Tab = 'leads' | 'kunden'

export default function Leads() {
  const [tab, setTab] = useState<Tab>('leads')
  const { leadFokus, fokus } = useShell()
  // „Lead öffnen“ aus der Glocke landet immer bei den Interessenten, „Kunden öffnen“ aus Tour oder Protokoll bei den
  // Kunden (je Klick einmal, beim Rendern angepasst)
  const [fokusTab, setFokusTab] = useState<number | null>(null)
  if (leadFokus && leadFokus.key !== fokusTab) {
    setFokusTab(leadFokus.key)
    setTab('leads')
  }
  // Kunde, den der Reiter „Kunden“ öffnen soll: aus Tour oder Protokoll (#181–#183) oder ein Lead aus einer Mitteilung,
  // der inzwischen Kunde ist (#192)
  const [kundenFokus, setKundenFokus] = useState<Fokus | null>(null)
  if (fokus?.art === 'kunde' && fokus.key !== fokusTab) {
    setFokusTab(fokus.key)
    setKundenFokus({ customerId: fokus.id, key: fokus.key })
    setTab('kunden')
  }
  const nichtAlsLead = (ziel: Fokus) => {
    if (kundenFokus?.key === ziel.key) return
    setKundenFokus(ziel)
    setTab('kunden')
  }
  return (
    <section className="card">
      <div className="tabs seg-sm" role="tablist">
        <button type="button" role="tab" className={tab === 'leads' ? 'on' : ''} onClick={() => setTab('leads')}>
          Interessenten
        </button>
        <button type="button" role="tab" className={tab === 'kunden' ? 'on' : ''} onClick={() => setTab('kunden')}>
          Kunden
        </button>
      </div>
      {tab === 'leads' ? <LeadTable onNichtGefunden={nichtAlsLead} /> : <CustomerTable fokus={kundenFokus} />}
    </section>
  )
}

/** Ein Klick auf „Lead öffnen“ bzw. „Kunde öffnen“: welcher Kunde, und je Klick ein eigener Schlüssel */
type Fokus = { customerId: number; key: number }

function matches(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase()
  return !q || fields.some((f) => f?.toLowerCase().includes(q))
}

type StatusFilter = 'OFFEN' | 'LEAD' | 'QUALIFIED' | 'FOLLOWUP' | 'LOST' | 'ALLE'

const FILTER: { id: StatusFilter; label: string; title?: string }[] = [
  { id: 'OFFEN', label: 'Offen', title: 'Lead oder qualifiziert' },
  { id: 'LEAD', label: 'Neu' },
  { id: 'QUALIFIED', label: 'Qualifiziert' },
  { id: 'FOLLOWUP', label: 'Follow-up fällig', title: 'Follow-up in den nächsten 7 Tagen oder überfällig' },
  { id: 'LOST', label: 'Verloren' },
  { id: 'ALLE', label: 'Alle' },
]

function passt(filter: StatusFilter, lead: Lead): boolean {
  switch (filter) {
    case 'OFFEN':
      return offenerLead(lead)
    case 'FOLLOWUP':
      return leadFollowUpFaellig(lead)
    case 'ALLE':
      return true
    default:
      return lead.status === filter
  }
}

function LeadTable({ onNichtGefunden }: { onNichtGefunden?: (fokus: Fokus) => void }) {
  const { data, error, loading, reload } = useApi(getLeads)
  const { leadFokus } = useShell()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('OFFEN')
  const [quelle, setQuelle] = useState('')
  // Der Lead im Drawer, so wie ihn die letzte Antwort geliefert hat. Bleibt auch, wenn er die Liste verlässt
  // (zum Kunden gemacht), damit man die Bestätigung sieht.
  const [selected, setSelected] = useState<Lead | null>(null)

  // „Lead öffnen“ aus der Glocke: Detail öffnen und Filter so setzen, dass er in der Liste sichtbar ist. Je Klick
  // nur einmal (beim Rendern angepasst), sonst holte jedes Neuladen der Liste den Lead wieder nach vorn.
  const [fokusErledigt, setFokusErledigt] = useState<number | null>(null)
  const [nichtGefunden, setNichtGefunden] = useState<Fokus | null>(null)
  // Fehlt der Lead, ist die Liste vielleicht nur veraltet (Ansicht war offen, als er erfasst wurde): einmal neu laden
  // und erst nach der neuen Antwort (`alt` ist die bisherige) zu den Kunden wechseln
  const [nachgeladen, setNachgeladen] = useState<{ key: number; alt: Lead[] } | null>(null)
  if (leadFokus && data && leadFokus.key !== fokusErledigt) {
    const lead = data.find((l) => l.customerId === leadFokus.customerId)
    if (lead) {
      setFokusErledigt(leadFokus.key)
      setSelected(lead)
      if (!passt(status, lead)) setStatus('ALLE')
    } else if (nachgeladen?.key !== leadFokus.key) {
      setNachgeladen({ key: leadFokus.key, alt: data })
      reload()
    } else if (data !== nachgeladen.alt) {
      setFokusErledigt(leadFokus.key)
      setNichtGefunden(leadFokus)
    }
  }
  // Nicht mehr in der Leadliste (zum Kunden gemacht): Leads() wechselt zu den Kunden (#192). Im Effekt, weil sich
  // dabei die übergeordnete Komponente ändert
  useEffect(() => {
    if (nichtGefunden) onNichtGefunden?.(nichtGefunden)
  }, [nichtGefunden, onNichtGefunden])

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (l) =>
          passt(status, l) &&
          (!quelle || l.source === quelle) &&
          matches(query, l.name, l.city, l.postalCode, l.contact?.name, l.note?.eventName, l.note?.comment, l.note?.createdByName),
      ),
    [data, query, status, quelle],
  )

  const { leadsGeaendert } = useKartenAktionen()
  const geaendert = (lead: Lead) => {
    setSelected(lead)
    reload()
    leadsGeaendert()
  }

  return (
    <>
      <header className="card-h">
        <div>
          <h2>Interessenten (Leads)</h2>
          <div className="sub">
            {data ? `${rows.length} von ${data.length}` : '…'} <span className="hide-sm"> · Status Lead → Qualifiziert → Kunde (oder Verloren)</span>
          </div>
        </div>
      </header>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Suche: Betrieb, Person, Ort, Messe, Erfasser …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ minWidth: 260 }}
        />
        <div className="chips scroll-sm">
          {FILTER.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip ${status === f.id ? 'on' : ''}`}
              title={f.title}
              onClick={() => setStatus(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select value={quelle} onChange={(e) => setQuelle(e.target.value)} aria-label="Quelle">
          <option value="">Alle Quellen</option>
          {Object.entries(QUELLE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="card-b">
        <Loading error={error} loading={loading && !data} />
        {data && (
          <div className="tbl-wrap">
            <table className="tbl cards-sm">
              <thead>
                <tr>
                  <th>Betrieb / Ort</th>
                  <th>Status</th>
                  <th>Ansprechpartner</th>
                  <th>Quelle</th>
                  <th>Erfasst</th>
                  <th>Follow-up</th>
                  <th>Kommentar</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr
                    key={l.customerId}
                    className={`click ${selected?.customerId === l.customerId ? 'sel' : ''}`}
                    onClick={() => setSelected(l)}
                  >
                    <td className="card-title">
                      <div className="strong">{l.name}</div>
                      <div className="xs muted">{ort(l.postalCode, l.city)}</div>
                    </td>
                    <td className="card-status">
                      <span className={`tag ${l.status}`}>{STATUS_LABEL[l.status] ?? l.status}</span>
                    </td>
                    <td data-label="Ansprechpartner">{l.contact?.name ?? '–'}</td>
                    <td data-label="Quelle">
                      {l.source ? QUELLE_LABEL[l.source] : '–'}
                      {l.note?.eventName && <div className="xs muted">{l.note.eventName}</div>}
                    </td>
                    <td data-label="Erfasst">
                      {datum(l.note?.createdAt)}
                      {l.note?.createdByName && <div className="xs muted">von {l.note.createdByName}</div>}
                    </td>
                    <td data-label="Follow-up">
                      {offenerLead(l) && l.followUpOn ? (
                        <span className={`tag ${leadFollowUpUeberfaellig(l) ? 'crit' : leadFollowUpFaellig(l) ? 'warn' : ''}`}>
                          {datum(l.followUpOn)}
                        </span>
                      ) : (
                        '–'
                      )}
                    </td>
                    <td className="small card-wide" data-label="Kommentar" style={{ maxWidth: 320 }}>
                      {l.note?.comment ?? '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="empty">Keine Interessenten für diese Filter.</p>}
          </div>
        )}
      </div>

      <CustomerDrawer
        customerId={selected?.customerId ?? null}
        kind={selected?.status === 'CUSTOMER' ? 'Kunde' : 'Interessent'}
        title={selected?.name}
        onClose={() => setSelected(null)}
      >
        {selected && <LeadDetail key={selected.customerId} lead={selected} onChanged={geaendert} />}
      </CustomerDrawer>
    </>
  )
}

function CustomerTable({ fokus }: { fokus?: Fokus | null }) {
  const { data, error, loading } = useApi(getCustomers)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Customer | null>(null)

  // Kunde aus Mitteilung (#192), Tour oder Protokoll öffnen; je Klick nur einmal, beim Rendern angepasst
  const [fokusErledigt, setFokusErledigt] = useState<number | null>(null)
  if (fokus && data && fokus.key !== fokusErledigt) {
    setFokusErledigt(fokus.key)
    setSelected(data.find((c) => c.id === fokus.customerId) ?? null)
  }
  const fehlt = fokus != null && data != null && !data.some((c) => c.id === fokus.customerId)

  const rows = useMemo(
    () => (data ?? []).filter((c) => matches(query, c.name, c.city, c.region, c.externalId, c.segment)),
    [data, query],
  )

  return (
    <>
      <header className="card-h">
        <div>
          <h2>Kunden</h2>
          <div className="sub">{data ? `${rows.length} von ${data.length}` : '…'}</div>
        </div>
      </header>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Suche: Kunde, Ort, Region …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ minWidth: 260 }}
        />
      </div>
      <div className="card-b">
        {fehlt && <p className="notice">Dieser Kunde ist nicht mehr vorhanden.</p>}
        <Loading error={error} loading={loading} />
        {data && (
          <div className="tbl-wrap">
            <table className="tbl cards-sm">
              <thead>
                <tr>
                  <th>Kunde / Ort</th>
                  <th>Status</th>
                  <th>Segment</th>
                  <th>Region</th>
                  <th>CRM</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr
                    key={c.id}
                    className={`click ${selected?.id === c.id ? 'sel' : ''}`}
                    onClick={() => setSelected(c)}
                  >
                    <td className="card-title">
                      <div className="strong">{c.name}</div>
                      <div className="xs muted">
                        {c.externalId ?? ''} · {ort(c.postalCode, c.city)}
                      </div>
                    </td>
                    <td className="card-status">
                      <span className={`tag ${c.status}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
                    </td>
                    <td data-label="Segment">{c.segment ?? '–'}</td>
                    <td data-label="Region">{c.region ?? '–'}</td>
                    <td data-label="CRM">
                      {c.crmUrl ? (
                        <a href={c.crmUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                          öffnen
                        </a>
                      ) : (
                        '–'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="empty">Keine Kunden gefunden.</p>}
          </div>
        )}
        <div style={{ marginTop: 12 }}>
          <ComingSoon title="Flotte, letzter Besuch, zuständiger Händler/Verkäufer, Umsatz 12 Monate" />
        </div>
      </div>

      <CustomerDrawer
        customerId={selected?.id ?? null}
        kind="Kunde"
        title={selected?.name}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <dl className="kv">
            <dt>Kundennummer</dt>
            <dd>{selected.externalId ?? '–'}</dd>
            <dt>Adresse</dt>
            <dd>
              {selected.street ?? ''} {ort(selected.postalCode, selected.city)}
            </dd>
            <dt>Region</dt>
            <dd>{selected.region ?? '–'}</dd>
            <dt>Segment</dt>
            <dd>{selected.segment ?? '–'}</dd>
          </dl>
        )}
      </CustomerDrawer>
    </>
  )
}
