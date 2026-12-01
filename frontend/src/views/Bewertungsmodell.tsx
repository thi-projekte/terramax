import RoleSections from '../RoleSections'
import { Card, ComingSoon, Section } from '../ui/components'

// Bewertungsmodell (Prototyp: viewModell): erklärt die Kennzahlen. Gewichte und Berechnung folgen mit dem Scoring.

const DIMENSIONEN: [string, string, string][] = [
  [
    'Strukturelles Marktpotenzial',
    'Wie viel Ackerfläche (Weizen/Soja) gibt es? Bleibt durch neue Interessenten unverändert.',
    'var(--good)',
  ],
  ['Konkretes Vertriebspotenzial', 'Wie viele und wie gute offene Interessenten gibt es im Gebiet?', 'var(--lead)'],
  ['Bestätigte Nachfrage', 'Wie viele Maschinen wurden dort tatsächlich verkauft?', 'var(--brand)'],
  ['Marktlücke', 'Großes Potenzial, aber wenige bestehende Kunden.', 'var(--scen)'],
  ['Versorgungslücke', 'Gebiete mehr als 60 Minuten vom nächsten Händler entfernt.', 'var(--crit)'],
]

export default function Bewertungsmodell() {
  return (
    <>
      <Card>
        <p className="small" style={{ maxWidth: 760 }}>
          Das Modell nutzt Daten, die TerraMax heute hat: aggregierte Weizen- und Sojaflächen (INVEKOS 2024), Leads,
          Kunden, Händlerstandorte und Erreichbarkeit. Aus fünf Sichten entsteht der <b>regionale Prioritätsscore</b>{' '}
          (0–100) je Gebietszelle. Er soll Karte, Top-10-Gebiete, Besuchsprioritäten und Empfehlungen steuern.
        </p>
      </Card>
      <div className="kpis">
        {DIMENSIONEN.map(([titel, text, farbe]) => (
          <div key={titel} className="kpi" style={{ borderTop: `4px solid ${farbe}` }}>
            <span className="strong">{titel}</span>
            <span className="small muted" style={{ marginTop: 4 }}>
              {text}
            </span>
          </div>
        ))}
      </div>
      <Section title="Rechenbasis: Dimensionen, Formeln und Kategorien" sub="Für Fachanwender">
        <ComingSoon title="Formeln und Datenquellen folgen mit dem H3-Scoring" />
      </Section>
      <Section title="Gewichtung Prioritätsscore">
        <ComingSoon title="Einstellbare Gewichte folgen" />
      </Section>
      {/* Demo-Werkzeug nur in der lokalen Entwicklung (npm run dev), nicht im Produktions-Build */}
      {import.meta.env.DEV && (
        <Section title="Entwicklung: Rollen & Backend-Prüfung">
          <RoleSections />
        </Section>
      )}
    </>
  )
}
