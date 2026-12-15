import { useCallback, useMemo } from 'react'
import { getTourProtocols, type Protocol, type Tour, type TourStop } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { KundeVerweis, ProtokollVerweis } from '../shell/Verweise'
import { Loading } from '../ui/components'
import {
  HALT_STATUS_LABEL,
  HALT_STATUS_TAG,
  STATUS_LABEL,
  TOUR_STATUS_LABEL,
  TOUR_STATUS_TAG,
  besuchszeit,
  datum,
  uhrzeit,
} from '../ui/format'

// Details einer Tour (#182, im Dealer-Modus #181): alle Halte in Reihenfolge mit Status, Besuchszeit, Protokoll
// und Grund fürs Überspringen. Gleiche Begriffe wie in der Besuchstour (dokumentiert, übersprungen, offen).

function zeitText(h: TourStop): string | null {
  if (h.status === 'UEBERSPRUNGEN') return h.finishedAt ? `übersprungen um ${uhrzeit(h.finishedAt)}` : null
  if (!h.startedAt && !h.finishedAt) return null
  return `Besuch ${besuchszeit(h.startedAt, h.finishedAt)}`
}

export default function TourDetail({ tour }: { tour: Tour }) {
  const load = useCallback(() => getTourProtocols(tour.id), [tour.id])
  const protokolle = useApi(load)

  const halte = useMemo(() => [...tour.customers].sort((a, b) => a.position - b.position), [tour.customers])
  // Protokolle je Kunde, neueste zuerst (so liefert sie das Backend)
  const proKunde = useMemo(() => {
    const map = new Map<number, Protocol[]>()
    for (const p of protokolle.data ?? []) map.set(p.customerId, [...(map.get(p.customerId) ?? []), p])
    return map
  }, [protokolle.data])

  const anzahl = (status: string) => halte.filter((h) => h.status === status).length
  const verkaeufer = tour.employeeNames?.length ? tour.employeeNames.join(', ') : '–'

  return (
    <div className="stack">
      <dl className="kv">
        <dt>Datum</dt>
        <dd>{datum(tour.tourDate)}</dd>
        <dt>Status</dt>
        <dd>
          <span className={`tag ${TOUR_STATUS_TAG[tour.status] ?? ''}`}>
            {TOUR_STATUS_LABEL[tour.status] ?? tour.status}
          </span>
        </dd>
        <dt>Verkäufer</dt>
        <dd>{verkaeufer}</dd>
        <dt>Halte</dt>
        <dd>
          {halte.length} · {anzahl('DOKUMENTIERT')} dokumentiert · {anzahl('UEBERSPRUNGEN')} übersprungen ·{' '}
          {anzahl('OFFEN')} offen
        </dd>
        {tour.status === 'aborted' && (
          <>
            <dt>Abgebrochen</dt>
            <dd>
              {datum(tour.abortedAt)}
              {tour.abortReason ? ` · ${tour.abortReason}` : ''}
            </dd>
          </>
        )}
      </dl>

      <Loading error={protokolle.error} loading={protokolle.loading} />

      {halte.length === 0 && <p className="empty">Diese Tour hat keine Halte.</p>}
      <ol className="halt-liste">
        {halte.map((h) => {
          const zuHalt = proKunde.get(h.customerId) ?? []
          return (
            <li key={h.customerId} className="stack-s">
              <div className="between">
                <span>
                  <span className="nr">{h.position}</span>
                  <KundeVerweis customerId={h.customerId} status={h.customerStatus}>
                    {h.name}
                  </KundeVerweis>{' '}
                  <span className={`tag ${h.customerStatus}`}>
                    {STATUS_LABEL[h.customerStatus] ?? h.customerStatus}
                  </span>
                </span>
                <span className={`tag ${HALT_STATUS_TAG[h.status]}`}>{HALT_STATUS_LABEL[h.status]}</span>
              </div>
              <div className="xs muted">{[h.region ?? h.city, zeitText(h)].filter(Boolean).join(' · ')}</div>
              {h.status === 'UEBERSPRUNGEN' && (
                <div className="small">
                  <span className="muted">Grund: </span>
                  {h.skipReason ?? 'nicht angegeben'}
                </div>
              )}
              {zuHalt.map((p) => (
                <div key={p.id} className="small stack-s">
                  <div className="between">
                    <span>
                      <span className="muted">Protokoll </span>
                      <ProtokollVerweis protocolId={p.id} />
                      {p.contactPerson ? <span className="muted"> · {p.contactPerson}</span> : null}
                    </span>
                    {p.followUpDate && (
                      <span className={`tag ${p.followUpDoneAt ? 'good' : 'warn'}`}>
                        Follow-up {datum(p.followUpDate)}
                        {p.followUpDoneAt ? ' · erledigt' : ''}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="muted">Ergebnis: </span>
                    {p.outcome ?? '–'}
                  </div>
                  {p.nextSteps.length > 0 && (
                    <div>
                      <span className="muted">Nächste Schritte: </span>
                      {p.nextSteps.join(' · ')}
                    </div>
                  )}
                </div>
              ))}
              {h.status === 'DOKUMENTIERT' && protokolle.data && zuHalt.length === 0 && (
                <div className="xs muted">Kein Protokoll gespeichert.</div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
