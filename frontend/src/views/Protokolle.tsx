import { useMemo, useRef, useState } from 'react'
import keycloak from '../keycloak'
import {
  getCustomers,
  getLeads,
  getTourProtocols,
  getTours,
  setProtocolFollowUp,
  type Customer,
  type Lead,
  type Protocol,
  type Tour,
} from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { KundeVerweis, TourVerweis } from '../shell/Verweise'
import { useShell } from '../shell/shellContext'
import { Card, Loading } from '../ui/components'
import { FOLLOW_UP_LABEL, FOLLOW_UP_TAG, STATUS_LABEL, besuchszeit, datum, followUpStatus, heuteLokal, ort } from '../ui/format'

// Besuchsprotokolle (Prototyp: viewProtocols). Die Detailansicht zeigt den Betrieb, den Tourkontext, frühere Protokolle
// desselben Betriebs und den Stand des Follow-ups (#183).

type Daten = {
  protocols: Protocol[]
  tours: Map<number, Tour>
  kunden: Map<number, Customer>
  leads: Map<number, Lead>
}

/** Protokolle aller Touren plus Touren, Kunden und Leads für den Kontext (GET /protocols gibt es noch nicht). */
async function ladeProtokolle(): Promise<Daten> {
  // Kunden und Leads sind nur Kontext: fehlen sie, bleiben die Protokolle trotzdem lesbar
  const [tours, customers, leads] = await Promise.all([
    getTours(),
    getCustomers().catch(() => [] as Customer[]),
    getLeads().catch(() => [] as Lead[]),
  ])
  const perTour = await Promise.all(tours.map((t) => getTourProtocols(t.id)))
  const protocols = perTour.flat().sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  return {
    protocols,
    tours: new Map(tours.map((t) => [t.id, t])),
    kunden: new Map(customers.map((c) => [c.id, c])),
    leads: new Map(leads.map((l) => [l.customerId, l])),
  }
}

export default function Protokolle() {
  const { data, error, loading } = useApi(ladeProtokolle)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [heute] = useState(heuteLokal)
  const detailRef = useRef<HTMLDivElement>(null)
  // Am Handy steht das Protokoll unter Liste und Follow-ups: nach der Wahl dorthin scrollen, sonst passiert scheinbar
  // nichts. Am Desktop steht es daneben und ist schon zu sehen, dann bleibt die Seite stehen.
  const waehle = (id: number) => {
    setSelectedId(id)
    requestAnimationFrame(() => {
      const el = detailRef.current
      if (!el) return
      const oben = el.getBoundingClientRect().top
      if (oben < 0 || oben > window.innerHeight * 0.6) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
  // Nach „erledigt“ oder „verschieben“ die Antwort des Backends statt der geladenen Fassung zeigen
  const [geaendert, setGeaendert] = useState<Map<number, Protocol>>(() => new Map())

  // „Protokoll öffnen“ aus den Tourdetails: dieses Protokoll wählen und die Suche leeren (je Klick einmal)
  const { fokus } = useShell()
  const [fokusErledigt, setFokusErledigt] = useState<number | null>(null)
  if (fokus?.art === 'protokoll' && fokus.key !== fokusErledigt) {
    setFokusErledigt(fokus.key)
    setSelectedId(fokus.id)
    setQuery('')
  }

  const protocols = useMemo(() => (data?.protocols ?? []).map((p) => geaendert.get(p.id) ?? p), [data, geaendert])

  const name = (customerId: number) => {
    for (const t of data?.tours.values() ?? []) {
      const halt = t.customers.find((s) => s.customerId === customerId)
      if (halt) return halt.name
    }
    return data?.kunden.get(customerId)?.name ?? data?.leads.get(customerId)?.name ?? `Kunde ${customerId}`
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const tourName = (p: Protocol) =>
      data?.tours.get(p.tourId)?.customers.find((s) => s.customerId === p.customerId)?.name
    return protocols.filter(
      (p) => !q || [tourName(p), p.contactPerson, p.outcome, ...p.topics].some((f) => f?.toLowerCase().includes(q)),
    )
  }, [data, protocols, query])

  const selected =
    rows.find((p) => p.id === selectedId) ?? protocols.find((p) => p.id === selectedId) ?? rows[0] ?? null

  // Offene Follow-ups (erledigte nicht), überfällige zuerst
  const followUps = protocols
    .filter((p) => p.followUpDate && !p.followUpDoneAt)
    .sort((a, b) => a.followUpDate!.localeCompare(b.followUpDate!))

  return (
    <div className="grid-main">
      <div className="stack">
        <Card title="Besuchsprotokolle" sub={data ? `${rows.length} von ${protocols.length}` : undefined}>
          <div className="stack">
            <input
              type="search"
              placeholder="Suche: Betrieb, Gesprächspartner, Thema …"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Loading error={error} loading={loading} />
            {data && (
              <div className="tbl-wrap">
                <table className="tbl cards-sm">
                  <thead>
                    <tr>
                      <th>Protokoll</th>
                      <th>Datum</th>
                      <th>Betrieb</th>
                      <th>Ergebnis</th>
                      <th>Follow-up</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => {
                      const fu = followUpStatus(p, heute)
                      return (
                        <tr
                          key={p.id}
                          className={`click ${selected?.id === p.id ? 'sel' : ''}`}
                          onClick={() => waehle(p.id)}
                        >
                          <td className="strong card-title">P-{p.id}</td>
                          <td className="card-status muted">{datum(p.createdAt)}</td>
                          <td data-label="Betrieb">{name(p.customerId)}</td>
                          <td className="small card-wide" data-label="Ergebnis">
                            {p.outcome ?? '–'}
                          </td>
                          <td data-label="Follow-up">
                            {fu ? (
                              <span className={`tag ${FOLLOW_UP_TAG[fu]}`} title={FOLLOW_UP_LABEL[fu]}>
                                {datum(p.followUpDate)}
                                {fu === 'erledigt' ? ' ✓' : ''}
                              </span>
                            ) : (
                              '–'
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {rows.length === 0 && <p className="empty">Keine Protokolle gefunden.</p>}
              </div>
            )}
          </div>
        </Card>

        <Card title="Meine offenen Follow-ups">
          {data && followUps.length === 0 && <p className="empty">Keine offenen Follow-ups.</p>}
          <div className="stack-s">
            {followUps.map((p) => (
              <button
                key={p.id}
                type="button"
                className="btn ghost between"
                style={{ width: '100%' }}
                onClick={() => waehle(p.id)}
              >
                <span>{name(p.customerId)}</span>
                <span className={`tag ${p.followUpDate! < heute ? 'crit' : 'warn'}`}>{datum(p.followUpDate)}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div ref={detailRef} className="scroll-ziel">
        <Card
          title={selected ? `Protokoll P-${selected.id}` : 'Protokoll'}
          sub={selected ? `${name(selected.customerId)} · ${datum(selected.createdAt)}` : undefined}
        >
          {!selected && <p className="empty">Protokoll in der Liste auswählen.</p>}
          {selected && data && (
            <ProtokollDetail
              key={selected.id}
              protokoll={selected}
              daten={data}
              alle={protocols}
              name={name}
              heute={heute}
              onWaehle={waehle}
              onGeaendert={(p) => setGeaendert((m) => new Map(m).set(p.id, p))}
            />
          )}
        </Card>
      </div>
    </div>
  )
}

type DetailProps = {
  protokoll: Protocol
  daten: Daten
  alle: Protocol[]
  name: (customerId: number) => string
  heute: string
  onWaehle: (protocolId: number) => void
  onGeaendert: (p: Protocol) => void
}

function ProtokollDetail({ protokoll: p, daten, alle, name, heute, onWaehle, onGeaendert }: DetailProps) {
  const tour = daten.tours.get(p.tourId)
  const halt = tour?.customers.find((s) => s.customerId === p.customerId)
  const kunde = daten.kunden.get(p.customerId)
  const lead = daten.leads.get(p.customerId)
  const status = halt?.customerStatus ?? lead?.status ?? kunde?.status ?? null
  const adresse = lead
    ? [lead.street, ort(lead.postalCode, lead.city)].filter((x) => x && x !== '–').join(', ')
    : kunde
      ? [kunde.street, ort(kunde.postalCode, kunde.city)].filter((x) => x && x !== '–').join(', ')
      : (halt?.city ?? '')
  const kontakt = lead?.contact
  const einstufung = [status ? STATUS_LABEL[status] : null, kunde?.segment, kunde?.region ?? halt?.region]
    .filter(Boolean)
    .join(' · ')

  const frueher = alle
    .filter((q) => q.customerId === p.customerId && q.id !== p.id)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))

  return (
    <div className="stack">
      <div className="stack-s">
        <div className="cap">Betrieb</div>
        <dl className="kv">
          <dt>Name</dt>
          <dd>
            <KundeVerweis customerId={p.customerId} status={status}>
              {name(p.customerId)}
            </KundeVerweis>{' '}
            {status && <span className={`tag ${status}`}>{STATUS_LABEL[status] ?? status}</span>}
          </dd>
          <dt>Adresse</dt>
          <dd>{adresse || '–'}</dd>
          <dt>Ansprechpartner</dt>
          <dd>
            {kontakt?.name
              ? [kontakt.name, kontakt.role, kontakt.phone, kontakt.email].filter(Boolean).join(' · ')
              : (p.contactPerson ?? '–')}
          </dd>
          <dt>Einstufung</dt>
          <dd>{einstufung || '–'}</dd>
        </dl>
      </div>

      <div className="stack-s">
        <div className="cap">Tour</div>
        <dl className="kv">
          <dt>Tour</dt>
          <dd>
            <TourVerweis tourId={p.tourId} />
            {tour ? ` am ${datum(tour.tourDate)}` : ''}
          </dd>
          <dt>Halt</dt>
          <dd>{halt && tour ? `${halt.position} von ${tour.customers.length}` : '–'}</dd>
          <dt>Besuchszeit</dt>
          <dd>{halt ? besuchszeit(halt.startedAt, halt.finishedAt) : '–'}</dd>
          <dt>Verkäufer</dt>
          <dd>{tour?.employeeNames?.length ? tour.employeeNames.join(', ') : '–'}</dd>
        </dl>
      </div>

      <div className="stack-s">
        <div className="cap">Gespräch</div>
        <dl className="kv">
          <dt>Gesprächspartner</dt>
          <dd>{p.contactPerson ?? '–'}</dd>
          <dt>Themen</dt>
          <dd>{p.topics.length ? p.topics.join(', ') : '–'}</dd>
          <dt>Ergebnis</dt>
          <dd>{p.outcome ?? '–'}</dd>
          <dt>Nächste Schritte</dt>
          <dd>
            {p.nextSteps.length ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {p.nextSteps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            ) : (
              '–'
            )}
          </dd>
        </dl>
      </div>

      <FollowUp protokoll={p} heute={heute} onGeaendert={onGeaendert} />

      <div className="stack-s">
        <div className="cap">CRM</div>
        <p className="small muted" style={{ margin: 0 }}>
          Sync-Status: noch nicht angebunden (#135).
          {kunde?.crmUrl && (
            <>
              {' '}
              <a href={kunde.crmUrl} target="_blank" rel="noreferrer">
                Betrieb im CRM öffnen
              </a>
            </>
          )}
        </p>
      </div>

      {p.transcript && (
        <details className="aufklapp">
          <summary>Transkript anzeigen ({p.transcript.length.toLocaleString('de-AT')} Zeichen)</summary>
          <div className="transcript">{p.transcript}</div>
        </details>
      )}

      <div className="stack-s">
        <div className="cap">Frühere Protokolle dieses Betriebs</div>
        {frueher.length === 0 && <p className="empty">Keine weiteren Protokolle.</p>}
        {frueher.map((q) => (
          <button
            key={q.id}
            type="button"
            className="btn ghost between"
            style={{ width: '100%' }}
            onClick={() => onWaehle(q.id)}
          >
            <span className="strong">P-{q.id}</span>
            <span className="small grow" style={{ textAlign: 'left' }}>
              {q.outcome ?? '–'}
            </span>
            <span className="small muted">{datum(q.createdAt)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Follow-up: Status (offen, überfällig, erledigt), erledigen, wieder öffnen oder verschieben. Nur der Ersteller. */
function FollowUp({
  protokoll: p,
  heute,
  onGeaendert,
}: {
  protokoll: Protocol
  heute: string
  onGeaendert: (p: Protocol) => void
}) {
  const status = followUpStatus(p, heute)
  const darfAendern = !!p.createdBy && p.createdBy === keycloak.tokenParsed?.sub
  const [neuesDatum, setNeuesDatum] = useState(p.followUpDate ?? '')
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  const aendern = async (change: { done?: boolean; followUpDate?: string }) => {
    setBusy(true)
    setFehler(null)
    try {
      onGeaendert(await setProtocolFollowUp(p.id, change))
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack-s">
      <div className="cap">Follow-up</div>
      {!status && (
        <p className="small muted" style={{ margin: 0 }}>
          Kein Follow-up vereinbart.
        </p>
      )}
      {status && (
        <div className="row">
          <span className={`tag ${FOLLOW_UP_TAG[status]}`}>{FOLLOW_UP_LABEL[status]}</span>
          <span className="small">
            {datum(p.followUpDate)}
            {p.followUpDoneAt ? ` · erledigt am ${datum(p.followUpDoneAt)}` : ''}
          </span>
        </div>
      )}
      {darfAendern ? (
        <div className="row">
          {status && status !== 'erledigt' && (
            <button type="button" className="btn" disabled={busy} onClick={() => aendern({ done: true })}>
              Als erledigt markieren
            </button>
          )}
          {status === 'erledigt' && (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => aendern({ done: false })}>
              Wieder öffnen
            </button>
          )}
          <input
            type="date"
            value={neuesDatum}
            min={heute}
            onChange={(e) => setNeuesDatum(e.target.value)}
            aria-label="Neues Follow-up-Datum"
          />
          <button
            type="button"
            className="btn ghost"
            disabled={busy || !neuesDatum || neuesDatum === p.followUpDate}
            onClick={() => aendern({ followUpDate: neuesDatum })}
          >
            {status ? 'Verschieben' : 'Follow-up setzen'}
          </button>
        </div>
      ) : (
        status && (
          <p className="xs muted" style={{ margin: 0 }}>
            Ändern kann nur, wer das Protokoll erstellt hat.
          </p>
        )
      )}
      {fehler && (
        <p className="small" style={{ color: 'var(--crit)', margin: 0 }}>
          {fehler}
        </p>
      )}
    </div>
  )
}
