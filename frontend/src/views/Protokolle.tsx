import { useMemo, useState } from 'react'
import { getTours, getTourProtocols, type Protocol } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { Card, Loading } from '../ui/components'
import { datum } from '../ui/format'

// Besuchsprotokolle (Prototyp: viewProtocols)

type Daten = { protocols: Protocol[]; namen: Map<number, string> }

/** Protokolle aller Touren plus Kundennamen aus den Tourhalten (GET /protocols gibt es noch nicht, siehe Backlog). */
async function ladeProtokolle(): Promise<Daten> {
  const tours = await getTours()
  const namen = new Map<number, string>()
  for (const t of tours) for (const s of t.customers) namen.set(s.customerId, s.name)
  const perTour = await Promise.all(tours.map((t) => getTourProtocols(t.id)))
  const protocols = perTour.flat().sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  return { protocols, namen }
}

export default function Protokolle() {
  const { data, error, loading } = useApi(ladeProtokolle)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [heute] = useState(() => new Date().toISOString().slice(0, 10))

  const name = (p: Protocol) => data?.namen.get(p.customerId) ?? `Kunde ${p.customerId}`

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.protocols ?? []).filter(
      (p) =>
        !q ||
        [data?.namen.get(p.customerId), p.contactPerson, p.outcome, ...p.topics].some((f) =>
          f?.toLowerCase().includes(q),
        ),
    )
  }, [data, query])

  const selected = rows.find((p) => p.id === selectedId) ?? rows[0] ?? null

  const followUps = (data?.protocols ?? [])
    .filter((p) => p.followUpDate)
    .sort((a, b) => a.followUpDate!.localeCompare(b.followUpDate!))

  return (
    <div className="grid-main">
      <div className="stack">
        <Card title="Besuchsprotokolle" sub={data ? `${rows.length} von ${data.protocols.length}` : undefined}>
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
                    {rows.map((p) => (
                      <tr
                        key={p.id}
                        className={`click ${selected?.id === p.id ? 'sel' : ''}`}
                        onClick={() => setSelectedId(p.id)}
                      >
                        <td className="strong card-title">P-{p.id}</td>
                        <td className="card-status muted">{datum(p.createdAt)}</td>
                        <td data-label="Betrieb">{name(p)}</td>
                        <td className="small card-wide" data-label="Ergebnis">
                          {p.outcome ?? '–'}
                        </td>
                        <td data-label="Follow-up">{datum(p.followUpDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length === 0 && <p className="empty">Keine Protokolle gefunden.</p>}
              </div>
            )}
          </div>
        </Card>

        <Card title="Meine offenen Follow-ups">
          {data && followUps.length === 0 && <p className="empty">Keine Follow-ups.</p>}
          <div className="stack-s">
            {followUps.map((p) => (
              <button
                key={p.id}
                type="button"
                className="btn ghost between"
                style={{ width: '100%' }}
                onClick={() => setSelectedId(p.id)}
              >
                <span>{name(p)}</span>
                <span className={`tag ${p.followUpDate! < heute ? 'crit' : 'warn'}`}>{datum(p.followUpDate)}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Card title={selected ? `Protokoll P-${selected.id}` : 'Protokoll'} sub={selected ? name(selected) : undefined}>
        {!selected && <p className="empty">Protokoll in der Liste auswählen.</p>}
        {selected && (
          <div className="stack">
            <dl className="kv">
              <dt>Datum</dt>
              <dd>{datum(selected.createdAt)}</dd>
              <dt>Tour</dt>
              <dd>T-{selected.tourId}</dd>
              <dt>Gesprächspartner</dt>
              <dd>{selected.contactPerson ?? '–'}</dd>
              <dt>Themen</dt>
              <dd>{selected.topics.length ? selected.topics.join(', ') : '–'}</dd>
              <dt>Ergebnis</dt>
              <dd>{selected.outcome ?? '–'}</dd>
              <dt>Nächste Schritte</dt>
              <dd>
                {selected.nextSteps.length ? (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {selected.nextSteps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  '–'
                )}
              </dd>
              <dt>Follow-up</dt>
              <dd>{datum(selected.followUpDate)}</dd>
            </dl>
            {selected.transcript && (
              <div className="stack-s">
                <div className="cap">Transkript (speech-service)</div>
                <div className="transcript">{selected.transcript}</div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
