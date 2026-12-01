import AustriaMap from '../AustriaMap'
import { useShell } from '../shell/shellContext'
import { Card, ComingSoon, Section } from '../ui/components'

// Strategische Marktkarte (Prototyp: viewStrategie)

const PRESETS = [
  'Hohes Strukturpotenzial',
  'Hohe konkrete Nachfrage',
  'Bestätigte Vertriebserfolge',
  'Geringe Kundenpräsenz',
  'Viele qualifizierte Leads',
  'Schlechte Standortabdeckung',
  'White Spots',
  'Wettbewerberpräsenz',
  'Regionaler Prioritätsscore',
]

export default function Strategie() {
  const { kartenFokus } = useShell()
  return (
    <>
      <div className="seg" title="Sichten auf das Bewertungsmodell folgen (Backlog)">
        {PRESETS.map((p) => (
          <button key={p} type="button" disabled>
            {p}
          </button>
        ))}
      </div>
      <div className="layout-map">
        <Card
          className="map-card"
          title="Strategische Marktkarte"
          sub="Ebenen (Gebiete, Kunden, White Spots, Wettbewerber) in der Legende links unten"
          flush
        >
          <AustriaMap height="calc(100vh - 270px)" showCoverage={false} fokus={kartenFokus} />
        </Card>
        <Card title="Top-10-Gebiete">
          <ComingSoon title="Rangliste nach Prioritätsscore folgt" />
        </Card>
      </div>
      <Section title="Regionenvergleich" sub="Bis zu 4 Regionen nebeneinander">
        <ComingSoon title="Regionenvergleich folgt" />
      </Section>
      <Section title="Top-10-Gebiete – alle Kennzahlen">
        <ComingSoon title="Kennzahlentabelle folgt" />
      </Section>
    </>
  )
}
