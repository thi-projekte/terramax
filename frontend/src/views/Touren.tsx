import { useMemo, useState } from 'react'
import { getMyDealer, getTours, type Tour } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { basisVon, halteAusTour } from '../tour/route'
import TourDetail from '../tour/TourDetail'
import { TourRoute } from '../tour/TourRoute'
import { Card, Loading } from '../ui/components'
import { TOUR_STATUS_LABEL, TOUR_STATUS_TAG, datum } from '../ui/format'

// Touren des Händlers für den Dealer Principal (#181): alle abgeschlossenen Touren seines Gebiets mit Datum,
// Verkäufer und besuchten Kunden. Eine Zeile öffnet rechts Route und Tourdetails (dieselben wie in der Besuchstour).
// GET /tours liefert dem Dealer Principal alle Touren seines Händlers (TourAccess).

type StatusFilter = 'completed' | 'alle'

const besucht = (t: Tour) =>
  [...t.customers].sort((a, b) => a.position - b.position).filter((s) => s.status === 'DOKUMENTIERT')

function kurzliste(namen: string[], max = 3): string {
  if (namen.length === 0) return '–'
  const rest = namen.length - max
  return rest > 0 ? `${namen.slice(0, max).join(', ')} +${rest}` : namen.join(', ')
}

export default function Touren() {
  const tours = useApi(getTours)
  const dealer = useApi(getMyDealer)
  const basis = basisVon(dealer.data)
  const [status, setStatus] = useState<StatusFilter>('completed')
  const [verkaeufer, setVerkaeufer] = useState('')
  const [gewaehlt, setGewaehlt] = useState<number | null>(null)

  // „Tour öffnen“ aus einem Verweis: Tour wählen und Filter so setzen, dass sie sichtbar ist (je Klick einmal)
  const { fokus } = useShell()
  const [fokusErledigt, setFokusErledigt] = useState<number | null>(null)
  if (fokus?.art === 'tour' && tours.data && fokus.key !== fokusErledigt) {
    setFokusErledigt(fokus.key)
    setGewaehlt(fokus.id)
    const tour = tours.data.find((t) => t.id === fokus.id)
    if (tour && tour.status !== 'completed') setStatus('alle')
    setVerkaeufer('')
  }

  const alleVerkaeufer = useMemo(
    () => [...new Set((tours.data ?? []).flatMap((t) => t.employeeNames ?? []))].sort((a, b) => a.localeCompare(b)),
    [tours.data],
  )

  const rows = useMemo(
    () =>
      (tours.data ?? [])
        .filter((t) => status === 'alle' || t.status === status)
        .filter((t) => !verkaeufer || (t.employeeNames ?? []).includes(verkaeufer))
        .sort((a, b) => b.tourDate.localeCompare(a.tourDate) || b.id - a.id),
    [tours.data, status, verkaeufer],
  )

  const tour = rows.find((t) => t.id === gewaehlt) ?? rows[0] ?? null
  const besuche = rows.reduce((sum, t) => sum + besucht(t).length, 0)

  return (
    <div className="grid-main">
      <Card
        title={status === 'completed' ? 'Abgeschlossene Touren' : 'Alle Touren'}
        sub={tours.data ? `${rows.length} Touren · ${besuche} dokumentierte Besuche` : undefined}
        actions={
          <button type="button" className="btn ghost" onClick={tours.reload} disabled={tours.loading}>
            Aktualisieren
          </button>
        }
      >
        <div className="stack">
          <div className="row">
            <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} aria-label="Status">
              <option value="completed">Abgeschlossen</option>
              <option value="alle">Alle Status</option>
            </select>
            <select value={verkaeufer} onChange={(e) => setVerkaeufer(e.target.value)} aria-label="Verkäufer">
              <option value="">Alle Verkäufer</option>
              {alleVerkaeufer.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <Loading error={tours.error} loading={tours.loading} />
          {tours.data && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Tour</th>
                    <th>Datum</th>
                    <th>Verkäufer</th>
                    <th>Besuchte Kunden</th>
                    <th className="num">Dokumentiert</th>
                    {status === 'alle' && <th>Status</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => {
                    const kunden = besucht(t)
                    return (
                      <tr
                        key={t.id}
                        className={`click ${t.id === tour?.id ? 'sel' : ''}`}
                        tabIndex={0}
                        aria-selected={t.id === tour?.id}
                        title="Details und Route dieser Tour anzeigen"
                        onClick={() => setGewaehlt(t.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setGewaehlt(t.id)
                          }
                        }}
                      >
                        <td className="strong">T-{t.id}</td>
                        <td>{datum(t.tourDate)}</td>
                        <td>{t.employeeNames?.length ? t.employeeNames.join(', ') : '–'}</td>
                        <td className="small" title={kunden.map((s) => s.name).join(', ')}>
                          {kurzliste(kunden.map((s) => s.name))}
                        </td>
                        <td className="num">
                          {kunden.length} / {t.customers.length}
                        </td>
                        {status === 'alle' && (
                          <td>
                            <span className={`tag ${TOUR_STATUS_TAG[t.status] ?? ''}`}>
                              {TOUR_STATUS_LABEL[t.status] ?? t.status}
                            </span>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {rows.length === 0 && (
                <p className="empty" style={{ padding: '10px 0' }}>
                  {status === 'completed' ? 'Noch keine abgeschlossenen Touren.' : 'Keine Touren.'}
                </p>
              )}
            </div>
          )}
        </div>
      </Card>

      <div className="stack">
        {tour && (
          <>
            <Card title="Tourroute" sub={`Tour T-${tour.id} am ${datum(tour.tourDate)}`}>
              {tour.customers.length > 0 ? (
                <TourRoute
                  key={tour.id}
                  ansicht={{
                    art: 'historie',
                    titel: `Tour T-${tour.id} am ${datum(tour.tourDate)}`,
                    halte: halteAusTour(tour),
                  }}
                  basis={basis}
                />
              ) : (
                <p className="empty">Diese Tour hat keine Halte.</p>
              )}
            </Card>
            <Card
              title={`Tour T-${tour.id}`}
              sub={`${datum(tour.tourDate)} · ${TOUR_STATUS_LABEL[tour.status] ?? tour.status}`}
            >
              <TourDetail key={`${tour.id}:${tour.status}`} tour={tour} />
            </Card>
          </>
        )}
        {!tour && tours.data && <p className="empty">Tour in der Liste auswählen.</p>}
      </div>
    </div>
  )
}
