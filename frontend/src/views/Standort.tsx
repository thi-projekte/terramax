import AustriaMap from '../AustriaMap'
import { Card, ComingSoon, Section } from '../ui/components'

// Standortsimulation (Prototyp: viewStandort). Die Simulation selbst steckt bereits in der Marktkarte.
export default function Standort() {
  return (
    <>
      <div className="notice">
        <span className="ic">ⓘ</span>
        <div>
          <b>Prüfempfehlungen, keine Investitionsentscheidung.</b> Die Simulation zeigt, wie sich ein zusätzlicher
          Standort auf die 60-Minuten-Abdeckung auswirken würde.
        </div>
      </div>
      <div className="layout-map">
        <Card
          className="map-card"
          title="Standortsimulation"
          sub="„Neuen Standort auf Karte setzen“ in der Box oben links"
          flush
        >
          <AustriaMap height="calc(100vh - 300px)" />
        </Card>
        <div className="stack">
          <Card title="Wirkung des Standorts">
            <ComingSoon title="Vorher/Nachher-Vergleich und „Als Szenario speichern“ folgen" />
          </Card>
          <Card title="Standortkandidaten">
            <ComingSoon title="Bewertete Kandidaten mit Begründung folgen" />
          </Card>
        </div>
      </div>
      <Section title="Szenarien vergleichen">
        <ComingSoon title="Szenarien folgen" />
      </Section>
      <Section title="Bestehendes Händlernetz">
        <ComingSoon title="Übersicht des Händlernetzes folgt" />
      </Section>
    </>
  )
}
