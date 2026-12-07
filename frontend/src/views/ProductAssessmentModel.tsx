import { Card, Section } from '../ui/components'

const MODELS = [
  {
    title: 'Produktaffinität eines Betriebs',
    description:
      'Heuristische Zuordnung geeigneter Produktsegmente zu synthetischen Betriebsprofilen.',
    weights: [
      {
        name: 'Kulturbezogene Affinität',
        weight: 50,
        description:
          'Bewertung anhand definierter Kultur-Produkt-Regeln.'
      },
      {
        name: 'Betriebsgröße',
        weight: 30,
        description:
          'Abgleich mit modellierten Mindest- und bevorzugten Betriebsgrößen.'
      },
      {
        name: 'Maschinenleistungsklasse',
        weight: 20,
        description:
          'Anteil der modellierten Traktoren in passenden Leistungsklassen.'
      }
    ]
  },
  {
    title: 'Regionales Produktpotenzial',
    description:
      'Aggregation der primären Produktaffinitäten innerhalb einer H3-Zelle.',
    weights: [
      {
        name: 'Normalisierte Betriebsanzahl',
        weight: 70,
        description:
          'Anzahl synthetisch zugeordneter Betriebe im regionalen Vergleich.'
      },
      {
        name: 'Durchschnittliche Produktaffinität',
        weight: 30,
        description:
          'Mittlerer Affinitätswert der zugeordneten Betriebe.'
      }
    ]
  }
]

export default function ProductAssessmentModel() {
  return (
    <Section title="John-Deere-Produktpotenzial">
      <Card>
        <p className="small">
          Das Produktmodell ergänzt das allgemeine und
          kulturbezogene Marktpotenzial um eine
          baureihenspezifische Vertriebsanalyse.
        </p>

        <div className="kpis">
          {[
            ['14', 'Produktbaureihen'],
            ['97.272', 'Betriebe mit Zuordnung'],
            ['4.050', 'Ohne Produktzuordnung'],
            ['96,0 %', 'Modellabdeckung'],
            ['2.298', 'H3-Zellen mit Zuordnungen']
          ].map(([value, label]) => (
            <div key={label} className="kpi"
              style={{ borderTop: '4px solid #367c2b' }}>
              <strong style={{
                fontSize: 24,
                color: '#367c2b'
              }}>
                {value}
              </strong>
              <span className="small muted">
                {label}
              </span>
            </div>
          ))}
        </div>

        <p className="small muted">
          Kennzahlen des importierten synthetischen
          Datenbestands, Modellversion product_affinity_v1.
        </p>

        {MODELS.map(model => (
          <div key={model.title} style={{
            marginTop: 24,
            paddingTop: 16,
            borderTop: '1px solid #e2e8f0'
          }}>
            <h3>{model.title}</h3>

            <p className="small muted">
              {model.description}
            </p>

            {model.weights.map(item => (
              <div key={item.name} style={{
                margin: '18px 0'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 700
                }}>
                  <span>{item.name}</span>
                  <span>{item.weight} %</span>
                </div>

                <div style={{
                  height: 12,
                  background: '#e5e7eb',
                  borderRadius: 8,
                  marginTop: 8
                }}>
                  <div style={{
                    width: item.weight + '%',
                    height: 12,
                    background: '#367c2b',
                    borderRadius: 8
                  }} />
                </div>

                <p className="small muted">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        ))}

        <p className="small">
          Die Produktpotenzialwerte werden separat je
          Baureihe berechnet. Sie verändern weder das
          allgemeine noch das kulturbezogene Marktpotenzial.
        </p>

        <p className="small muted">
          Hohe Modellwerte stellen keine nachgewiesenen
          Kaufwahrscheinlichkeiten oder Absatzprognosen dar.
        </p>
      </Card>
    </Section>
  )
}
