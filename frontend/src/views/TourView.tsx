import Besuchstour from '../tour/Besuchstour'
import { getTours } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { Card, ComingSoon, Loading, Section } from '../ui/components'
import { TOUR_STATUS_LABEL, datum } from '../ui/format'

// Besuchstour (Prototyp: viewTour). Links der geführte BPMN-Ablauf, rechts Route und Historie.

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
  const sorted = [...(tours.data ?? [])].sort((a, b) => b.tourDate.localeCompare(a.tourDate))

  return (
    <div className="layout-tour">
      <Besuchstour />

      <div className="stack">
        <Card title="Tourroute">
          <ComingSoon title="Route mit nummerierten Halten auf der Karte folgt" />
        </Card>

        <Section title="Prozessschritte der Besuchstour" sub="BPMN-Prozess „Besuchstour“ in CIB seven">
          <ol className="stack-s" style={{ margin: 0, paddingLeft: 20 }}>
            {PROZESS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Section>

        <Section title="Tourhistorie" defaultOpen pad={false}>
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
                    <tr key={t.id}>
                      <td className="strong">T-{t.id}</td>
                      <td>{datum(t.tourDate)}</td>
                      <td>
                        <span className={`tag ${t.status === 'completed' ? 'good' : t.status === 'aborted' ? 'crit' : 'info'}`}>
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
      </div>
    </div>
  )
}
