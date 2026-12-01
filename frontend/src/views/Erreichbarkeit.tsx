import AustriaMap from '../AustriaMap'
import { getMyDealer } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { Card, ComingSoon, Loading, Section } from '../ui/components'

// Erreichbarkeit & Händlergebiete (Prototyp: viewErreichbarkeit)
export default function Erreichbarkeit() {
  const dealer = useApi(getMyDealer)

  return (
    <>
      <div className="layout-map">
        <Card
          className="map-card"
          title="Erreichbarkeit & Händlergebiete"
          sub="Fahrzeit-Isochronen um die Händlerstandorte"
          actions={
            <div className="seg" title="Bisher ist nur die 60-Minuten-Abdeckung berechnet">
              <button type="button" disabled>
                30 min
              </button>
              <button type="button" className="on">
                60 min
              </button>
              <button type="button" disabled>
                90 min
              </button>
            </div>
          }
          flush
        >
          <AustriaMap height="calc(100vh - 230px)" />
        </Card>
        <div className="stack">
          <Card title="Mein Händler">
            <Loading error={dealer.error} loading={dealer.loading} />
            {dealer.data && (
              <dl className="kv">
                <dt>Händler</dt>
                <dd>
                  {dealer.data.name} <span className="muted">({dealer.data.id})</span>
                </dd>
                <dt>Adresse</dt>
                <dd>
                  {dealer.data.street ?? ''} {dealer.data.postcode ?? ''} {dealer.data.city ?? ''}
                </dd>
              </dl>
            )}
          </Card>
          <Card title="Erreichbar innerhalb 60 min">
            <div className="stack">
              <p className="small">
                H3-Zellen, Fläche und Kunden außerhalb der 60-Minuten-Abdeckung zeigt die Box „Fahrzeitabdeckung“ oben
                links auf der Karte.
              </p>
              <ComingSoon title="Anteilsbalken für Zellen, Fläche, Kunden, Interessenten, Qualifizierte" />
            </div>
          </Card>
          <Card title="Interessenten außerhalb">
            <ComingSoon title="Braucht die Händlerzuordnung je Lead" />
          </Card>
        </div>
      </div>
      <Section title="Händlerzuordnung je Interessent und Kunde" sub="Nächster · Empfohlen · Zugewiesen">
        <ComingSoon title="Händlerzuordnung folgt" />
      </Section>
      <Section title="Abdeckung je Händler">
        <ComingSoon title="Abdeckung je Händler folgt" />
      </Section>
    </>
  )
}
