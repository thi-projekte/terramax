import { getMyDealer } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useKartenAktionen } from '../karte/kartenWerkzeug'
import { Card, ComingSoon, Loading, Section } from '../ui/components'

// Erreichbarkeit, Händlergebiete und Standortsimulation (Prototyp: viewErreichbarkeit, viewStandort), Bereich neben der
// Karte (#194). Zonen, Lücken und Simulation liegen auf der Karte, die Zahlen dazu im Kartenmenü unter „Fahrzeit“.
export default function Erreichbarkeit() {
  const dealer = useApi(getMyDealer)
  const { starteWerkzeug } = useKartenAktionen()

  return (
    <>
      <Card title="Fahrzeitabdeckung" sub="60 Minuten um die John-Deere-Standorte">
        <div className="stack">
          <p className="small">
            Blendet Fahrzeitzonen und Versorgungslücken auf der Karte ein. Zellen, Fläche und Kunden außerhalb der 60
            Minuten stehen dann im Kartenmenü unter „Fahrzeit“.
          </p>
          <div className="row">
            <button type="button" className="btn primary sm" onClick={() => starteWerkzeug('fahrzeit')}>
              Fahrzeit auf der Karte zeigen
            </button>
          </div>
        </div>
      </Card>

      <Card title="Standortsimulation">
        <div className="stack">
          <p className="small">
            <b>Prüfempfehlungen, keine Investitionsentscheidung.</b> Die Simulation zeigt, wie sich ein zusätzlicher
            Standort auf die 60-Minuten-Abdeckung auswirken würde. Nach dem Start auf die gewünschte Stelle der Karte
            klicken.
          </p>
          <div className="row">
            <button type="button" className="btn sm" onClick={() => starteWerkzeug('simulation')}>
              Neuen Standort auf Karte setzen
            </button>
          </div>
        </div>
      </Card>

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

      <Section title="Erreichbarkeit im Detail" sub="30 und 90 Minuten, Anteile, Händlerzuordnung">
        <ComingSoon title="Fahrzeiten für 30 und 90 Minuten, Anteile je Zelle, Fläche, Kunden und Interessenten, Zuordnung zum nächsten, empfohlenen und zugewiesenen Händler, Abdeckung je Händler" />
      </Section>
      <Section title="Standorte vergleichen" sub="Kandidaten, Szenarien, Händlernetz">
        <ComingSoon title="Vorher/Nachher-Vergleich, gespeicherte Szenarien, bewertete Standortkandidaten und Übersicht des Händlernetzes" />
      </Section>
    </>
  )
}
