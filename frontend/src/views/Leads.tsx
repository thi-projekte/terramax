import { useMemo, useState } from 'react'
import { getCustomers, getLeads, type Customer, type Lead } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { ComingSoon, Loading } from '../ui/components'
import { QUELLE_LABEL, STATUS_LABEL, datum, ort } from '../ui/format'
import CustomerDrawer from './CustomerDrawer'

// Leads & Kunden (Prototyp: viewLeads / viewCustomers)

type Tab = 'leads' | 'kunden'

export default function Leads() {
  const [tab, setTab] = useState<Tab>('leads')
  return (
    <section className="card">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" className={tab === 'leads' ? 'on' : ''} onClick={() => setTab('leads')}>
          Interessenten
        </button>
        <button type="button" role="tab" className={tab === 'kunden' ? 'on' : ''} onClick={() => setTab('kunden')}>
          Kunden
        </button>
      </div>
      {tab === 'leads' ? <LeadTable /> : <CustomerTable />}
    </section>
  )
}

function matches(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase()
  return !q || fields.some((f) => f?.toLowerCase().includes(q))
}

type StatusFilter = 'LEAD' | 'CUSTOMER' | 'ALLE'

function LeadTable() {
  const { data, error, loading } = useApi(getLeads)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('LEAD')
  const [quelle, setQuelle] = useState('')
  const [selected, setSelected] = useState<Lead | null>(null)

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (l) =>
          (status === 'ALLE' || l.status === status) &&
          (!quelle || l.source === quelle) &&
          matches(query, l.name, l.city, l.postalCode, l.contact?.name, l.note?.eventName, l.note?.comment),
      ),
    [data, query, status, quelle],
  )

  return (
    <>
      <header className="card-h">
        <div>
          <h2>Interessenten (Leads)</h2>
          <div className="sub">
            {data ? `${rows.length} von ${data.length}` : '…'} · Status Lead → Qualifiziert → Kunde (oder Verloren)
          </div>
        </div>
      </header>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Suche: Betrieb, Person, Ort, Messe …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ minWidth: 260 }}
        />
        <div className="chips">
          {(['LEAD', 'CUSTOMER', 'ALLE'] as const).map((s) => (
            <button key={s} type="button" className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>
              {s === 'ALLE' ? 'Alle' : STATUS_LABEL[s]}
            </button>
          ))}
          {['Qualifiziert', 'Follow-up fällig', 'Mit Angebot', 'Verloren'].map((s) => (
            <button key={s} type="button" className="chip" disabled title="Noch nicht verfügbar (Backlog)">
              {s}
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
        <Loading error={error} loading={loading} />
        {data && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Betrieb / Ort</th>
                  <th>Status</th>
                  <th>Ansprechpartner</th>
                  <th>Quelle</th>
                  <th>Erfasst</th>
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
                    <td>
                      <div className="strong">{l.name}</div>
                      <div className="xs muted">{ort(l.postalCode, l.city)}</div>
                    </td>
                    <td>
                      <span className={`tag ${l.status}`}>{STATUS_LABEL[l.status] ?? l.status}</span>
                    </td>
                    <td>{l.contact?.name ?? '–'}</td>
                    <td>
                      {l.source ? QUELLE_LABEL[l.source] : '–'}
                      {l.note?.eventName && <div className="xs muted">{l.note.eventName}</div>}
                    </td>
                    <td>{datum(l.note?.createdAt)}</td>
                    <td className="small" style={{ maxWidth: 320 }}>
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
        kind="Interessent"
        title={selected?.name}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <>
            <div className="row">
              <span className={`tag ${selected.status}`}>{STATUS_LABEL[selected.status]}</span>
              {selected.newCustomer && <span className="tag brand">neu angelegt</span>}
            </div>
            <dl className="kv">
              <dt>Adresse</dt>
              <dd>
                {selected.street ?? ''} {ort(selected.postalCode, selected.city)}
              </dd>
              <dt>Ansprechpartner</dt>
              <dd>
                {selected.contact?.name ?? '–'}
                {selected.contact?.role && ` (${selected.contact.role})`}
              </dd>
              <dt>Telefon</dt>
              <dd>{selected.contact?.phone ?? '–'}</dd>
              <dt>E-Mail</dt>
              <dd>{selected.contact?.email ?? '–'}</dd>
              <dt>Quelle</dt>
              <dd>
                {selected.source ? QUELLE_LABEL[selected.source] : '–'}
                {selected.note?.eventName && ` · ${selected.note.eventName}`}
              </dd>
              <dt>Erfasst</dt>
              <dd>{datum(selected.note?.createdAt)}</dd>
              <dt>Kommentar</dt>
              <dd>{selected.note?.comment ?? '–'}</dd>
            </dl>
            {selected.note?.transcript && (
              <div className="stack-s">
                <div className="cap">Diktat (speech-service)</div>
                <div className="transcript">{selected.note.transcript}</div>
              </div>
            )}
            <ComingSoon title="Qualifizieren, Verkauf bestätigen, zum Kunden konvertieren, Besuchspriorität" />
          </>
        )}
      </CustomerDrawer>
    </>
  )
}

function CustomerTable() {
  const { data, error, loading } = useApi(getCustomers)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Customer | null>(null)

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
        <Loading error={error} loading={loading} />
        {data && (
          <div className="tbl-wrap">
            <table className="tbl">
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
                    <td>
                      <div className="strong">{c.name}</div>
                      <div className="xs muted">
                        {c.externalId ?? ''} · {ort(c.postalCode, c.city)}
                      </div>
                    </td>
                    <td>
                      <span className={`tag ${c.status}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
                    </td>
                    <td>{c.segment ?? '–'}</td>
                    <td>{c.region ?? '–'}</td>
                    <td>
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
