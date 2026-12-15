import { useRef, useState } from 'react'
import Besuchstour from '../tour/Besuchstour'
import { getMyDealer, getTours } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { basisVon, halteAusTour, type RouteAnsicht } from '../tour/route'
import TourDetail from '../tour/TourDetail'
import { TourRoute } from '../tour/TourRoute'
import { Card, Loading, Section } from '../ui/components'
import { TOUR_STATUS_LABEL, TOUR_STATUS_TAG, datum } from '../ui/format'

// Besuchstour (Prototyp: viewTour). Links der geführte BPMN-Ablauf, rechts Route und Historie. Die Tourroute zeigt den
// Entwurf beim Planen, während der Tour den Fortschritt und ohne laufende Tour die in der Historie gewählte Tour.
// Ein Klick auf eine Zeile der Historie öffnet darunter die Tourdetails mit allen Halten und Protokollen (#182).

const PROZESS = [
  'Tour starten',
  'Besuchsplan prüfen',
  'Besuch vorbereiten',
  'Besuch durchführen',
  'Sprachnotiz aufnehmen',
  'Protokoll prüfen',
  'Tour abschließen',
]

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

  const sorted = [...(tours.data ?? [])].sort((a, b) => b.tourDate.localeCompare(a.tourDate) || b.id - a.id)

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
              {tours.loading ? 'Route wird geladen …' : 'Noch keine Tour: Starte links eine Besuchstour, die Route erscheint hier.'}
            </p>
          )}
        </Card>

        <Section title="Prozessschritte der Besuchstour" sub="BPMN-Prozess „Besuchstour“ in CIB seven">
          <ol className="stack-s" style={{ margin: 0, paddingLeft: 20 }}>
            {PROZESS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Section>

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
              <table className="tbl">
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
                  {sorted.map((t) => (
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
                      <td className="strong">T-{t.id}</td>
                      <td>{datum(t.tourDate)}</td>
                      <td>
                        <span className={`tag ${TOUR_STATUS_TAG[t.status] ?? ''}`}>
                          {TOUR_STATUS_LABEL[t.status] ?? t.status}
                        </span>
                      </td>
                      <td className="num">{t.customers.length}</td>
                      <td className="num">{t.customers.filter((s) => s.status === 'DOKUMENTIERT').length}</td>
                      <td className="num">{t.customers.filter((s) => s.status === 'UEBERSPRUNGEN').length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sorted.length === 0 && <p className="empty" style={{ padding: '10px 18px' }}>Noch keine Touren.</p>}
            </div>
          )}
        </Section>

        {historienTour && (
          <div ref={detailRef}>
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
