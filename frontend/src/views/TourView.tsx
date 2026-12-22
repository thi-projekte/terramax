import { useEffect, useRef, useState } from 'react'
import Besuchstour from '../tour/Besuchstour'
import { getMyDealer, getTours } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { basisVon, halteAusTour, type RouteAnsicht } from '../tour/route'
import TourDetail from '../tour/TourDetail'
import { TourRoute } from '../tour/TourRoute'
import { Card, Loading, Section } from '../ui/components'
import { TOUR_STATUS_LABEL, TOUR_STATUS_TAG, datum } from '../ui/format'

// Besuchstour (Prototyp: viewTour). Links der geführte BPMN-Ablauf (was jetzt zu tun ist, mit Schrittanzeige),
// rechts der Kontext: Route und Historie. Die Tourroute zeigt den
// Entwurf beim Planen, während der Tour den Fortschritt und ohne laufende Tour die in der Historie gewählte Tour.
// Ein Klick auf eine Zeile der Historie öffnet darunter die Tourdetails mit allen Halten und Protokollen (#182).

/** So viele Touren zeigt die Historie, bis man „Alle anzeigen“ wählt */
const HISTORIE_KURZ = 5

export default function TourView() {
  const tours = useApi(getTours)
  const dealer = useApi(getMyDealer)
  const basis = basisVon(dealer.data)
  const [aktiveRoute, setAktiveRoute] = useState<RouteAnsicht | null>(null)
  const [gewaehlt, setGewaehlt] = useState<number | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const waehle = (tourId: number) => {
    setGewaehlt(tourId)
    // Details liegen unter der Historie: hinscrollen, sobald sie gerendert sind
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  // „Tour öffnen“ aus einem Protokoll (#183): diese Tour wählen, je Klick einmal
  const { fokus } = useShell()
  const [fokusErledigt, setFokusErledigt] = useState<number | null>(null)
  if (fokus?.art === 'tour' && fokus.key !== fokusErledigt) {
    setFokusErledigt(fokus.key)
    setGewaehlt(fokus.id)
  }
  // Wie beim Klick auf eine Zeile zu den Details scrollen, sobald sie gerendert sind
  useEffect(() => {
    if (fokusErledigt == null) return
    const id = requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    return () => cancelAnimationFrame(id)
  }, [fokusErledigt])

  const sorted = [...(tours.data ?? [])].sort((a, b) => b.tourDate.localeCompare(a.tourDate) || b.id - a.id)
  // Die Historie wächst mit jeder Tour; am Handy wird die Seite sonst sehr lang. Erst die neuesten zeigen,
  // eine gewählte ältere Tour (z. B. aus einem Protokoll geöffnet) bleibt aber sichtbar.
  const [alleTouren, setAlleTouren] = useState(false)
  const sichtbareTouren = alleTouren
    ? sorted
    : sorted.filter((t, i) => i < HISTORIE_KURZ || t.id === gewaehlt)

  // Ohne laufende Tour: gewählte Tour aus der Historie, sonst die neueste
  const historienTour = sorted.find((t) => t.id === gewaehlt) ?? sorted[0]
  const ansicht: RouteAnsicht | null =
    aktiveRoute ??
    (historienTour
      ? {
          art: 'historie',
          titel: `Tour T-${historienTour.id} am ${datum(historienTour.tourDate)} · ${TOUR_STATUS_LABEL[historienTour.status] ?? historienTour.status}`,
          halte: halteAusTour(historienTour),
        }
      : null)

  return (
    <div className="layout-tour">
      <Besuchstour basis={basis} onRoute={setAktiveRoute} onTourEnde={tours.reload} />

      <div className="stack">
        <Card
          title="Tourroute"
          sub={
            ansicht
              ? `${ansicht.art === 'entwurf' ? 'Entwurf – wird mit „Plan und Route bestätigen“ gespeichert' : ansicht.titel}`
              : undefined
          }
        >
          {ansicht && ansicht.halte.length > 0 ? (
            <TourRoute ansicht={ansicht} basis={basis} />
          ) : (
            <p className="empty">
              {tours.loading ? 'Route wird geladen …' : 'Noch keine Tour: Starte eine Besuchstour, die Route erscheint dann hier.'}
            </p>
          )}
        </Card>

        <Section
          title="Tourhistorie"
          sub="Zeile anklicken für Details und Route der Tour"
          defaultOpen
          pad={false}
        >
          <div style={{ padding: tours.data ? 0 : '12px 18px' }}>
            <Loading error={tours.error} loading={tours.loading} />
          </div>
          {tours.data && (
            <div className="tbl-wrap">
              <table className="tbl cards-sm">
                <thead>
                  <tr>
                    <th>Tour</th>
                    <th>Datum</th>
                    <th>Status</th>
                    <th className="num">Halte</th>
                    <th className="num">Dokumentiert</th>
                    <th className="num">Übersprungen</th>
                  </tr>
                </thead>
                <tbody>
                  {sichtbareTouren.map((t) => (
                    <tr
                      key={t.id}
                      className={`click ${t.id === historienTour?.id ? 'sel' : ''}`}
                      tabIndex={0}
                      aria-selected={t.id === historienTour?.id}
                      title="Details und Route dieser Tour anzeigen"
                      onClick={() => waehle(t.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          waehle(t.id)
                        }
                      }}
                    >
                      <td className="strong card-title">
                        T-{t.id} <span className="muted only-cards">· {datum(t.tourDate)}</span>
                      </td>
                      <td className="hide-cards">{datum(t.tourDate)}</td>
                      <td className="card-status">
                        <span className={`tag ${TOUR_STATUS_TAG[t.status] ?? ''}`}>
                          {TOUR_STATUS_LABEL[t.status] ?? t.status}
                        </span>
                      </td>
                      <td className="num" data-label="Halte">
                        {t.customers.length}
                      </td>
                      <td className="num" data-label="Dokumentiert">
                        {t.customers.filter((s) => s.status === 'DOKUMENTIERT').length}
                      </td>
                      <td className="num" data-label="Übersprungen">
                        {t.customers.filter((s) => s.status === 'UEBERSPRUNGEN').length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sorted.length === 0 && <p className="empty" style={{ padding: '10px 18px' }}>Noch keine Touren.</p>}
              {sorted.length > HISTORIE_KURZ && (
                <div style={{ padding: '10px 18px' }}>
                  <button type="button" className="btn ghost" onClick={() => setAlleTouren((a) => !a)}>
                    {alleTouren ? 'Nur die neuesten anzeigen' : `Alle ${sorted.length} Touren anzeigen`}
                  </button>
                </div>
              )}
            </div>
          )}
        </Section>

        {historienTour && (
          <div ref={detailRef} className="scroll-ziel">
            <Card
              title={`Tour T-${historienTour.id}`}
              sub={`${datum(historienTour.tourDate)} · ${TOUR_STATUS_LABEL[historienTour.status] ?? historienTour.status}`}
            >
              <TourDetail key={`${historienTour.id}:${historienTour.status}`} tour={historienTour} />
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
