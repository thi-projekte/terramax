import ProductAssessmentModel from './ProductAssessmentModel'
import { CROP_WEIGHTS } from '../cropPotential'
import RoleSections from '../RoleSections'
import { Card, Section } from '../ui/components'
import { REGIONAL_WEIGHTS } from '../regionalPotential'
import { POTENTIAL_CONFIG } from '../potentialScore'

const SOURCES = [
  {
    name: 'INVEKOS Österreich 2024',
    description: 'Erfasste landwirtschaftliche Flächen und Kulturarten.',
    method: 'Räumliche Verschneidung mit H3-Zellen in QGIS.',
    type: 'Amtliche Agrardaten'
  },
  {
    name: 'GeDaBa / BEV',
    description: 'Landwirtschaftliche Betriebe, Viehhaltung und Bewässerung.',
    method: 'Flächengewichtete Verteilung kommunaler Statistiken.',
    type: 'Statistische Schätzungen'
  },
  {
    name: 'Digitales Geländemodell Österreich',
    description: 'Höhenlage und Hangneigung.',
    method: 'Räumliche Aggregation auf H3-Zellen.',
    type: 'Geodaten'
  },
  {
    name: 'GeoSphere Austria',
    description: 'Temperatur, Niederschlag und Sonnenscheindauer 2015–2024.',
    method: 'Flächengewichtete Aggregation monatlicher Klimadaten.',
    type: 'Klimadaten'
  },
  {
    name: 'Statistik Austria 2023',
    description: 'Betriebsgrößen, Traktorenbestand, Leistungsklassen und Technologien.',
    method: 'Statistische Referenzparameter für synthetische Betriebsprofile.',
    type: 'Amtliche Referenzstatistik'
  },
  {
    name: 'NVIDIA Data Designer / Python',
    description: 'Synthetische landwirtschaftliche Betriebs- und Maschinenprofile.',
    method: 'Statistische Stichprobengenerierung, regionale Kalibrierung und Aggregation.',
    type: 'Synthetische Daten'
  },
  {
    name: 'OpenStreetMap / Webseiten / Mapbox',
    description: 'Händlerstandorte, Straßennetz und Fahrzeitabdeckung.',
    method: 'Standortdaten und räumliche Erreichbarkeitsanalyse.',
    type: 'Externe Daten und Beispieldaten'
  }
]

const WEIGHTS = [
  {
    name: 'Agrarfläche',
    weight: REGIONAL_WEIGHTS.agriculture,
    color: '#b83280',
    description: 'Gesamte erfasste Agrarfläche aller Kulturkategorien.'
  },
  {
    name: 'Betriebsstruktur',
    weight: REGIONAL_WEIGHTS.farms,
    color: '#e76f51',
    description: 'Geschätzte Anzahl landwirtschaftlicher Hauptbetriebe.'
  },
  {
    name: 'Maschinenbestand',
    weight: REGIONAL_WEIGHTS.machinery,
    color: '#f6ad55',
    description: 'Statistisch modellierter regionaler Traktorenbestand.'
  }
]

function Detail({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <details style={{
      border: '1px solid #e2e8f0',
      borderRadius: 10,
      padding: 16,
      marginBottom: 10
    }}>
      <summary style={{
        cursor: 'pointer',
        fontWeight: 700,
        fontSize: 14
      }}>
        {title}
      </summary>

      <div style={{
        paddingTop: 14,
        lineHeight: 1.7
      }}>
        {children}
      </div>
    </details>
  )
}

export default function Bewertungsmodell() {
  return (
    <>
      <Card>
        <div style={{ padding: '8px 0' }}>
          <span style={{
            color: '#7028a0',
            fontWeight: 700,
            fontSize: 12
          }}>
            TERRAMAX · REGIONALE MARKTANALYSE
          </span>

          <h2 style={{ margin: '12px 0' }}>
            Datenbasiertes Bewertungsmodell
          </h2>

          <p className="small" style={{
            maxWidth: 850,
            lineHeight: 1.7
          }}>
            TerraMax verbindet landwirtschaftliche Geodaten,
            regionale Betriebsstatistiken, synthetische
            Maschinenprofile und Händlerstandorte.
            Ziel ist die Identifikation strukturell attraktiver
            Vertriebsregionen und potenzieller Marktlücken
            auf Basis eines einheitlichen H3-Rasters.
          </p>
        </div>
      </Card>

      <div className="kpis">
        {[
          ['2.375', 'H3-Zellen'],
          ['2.313', 'Zellen mit Agrardaten'],
          ['221', 'Kulturarten'],
          ['20', 'Kulturkategorien'],
          ['101.322', 'Synthetische Betriebsprofile']
        ].map(([value, label]) => (
          <div
            key={label}
            className="kpi"
            style={{
              borderTop: '4px solid #7028a0'
            }}
          >
            <strong style={{
              fontSize: 25,
              color: '#7028a0'
            }}>
              {value}
            </strong>

            <span className="small muted">
              {label}
            </span>
          </div>
        ))}
      </div>

      <Section title="Regionales Marktpotenzial">
        <Card>
          <p className="small muted">
            Gewichtung der drei Bewertungsdimensionen
          </p>

          {WEIGHTS.map(item => (
            <div key={item.name} style={{
              marginTop: 20,
              marginBottom: 20
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700
              }}>
                <span>{item.name}</span>
                <span>
                  {Math.round(item.weight * 100)} %
                </span>
              </div>

              <div style={{
                background: '#e5e7eb',
                height: 12,
                borderRadius: 8,
                marginTop: 8
              }}>
                <div style={{
                  width: (item.weight * 100) + '%',
                  height: 12,
                  borderRadius: 8,
                  background: item.color
                }} />
              </div>

              <p className="small muted" style={{
                marginTop: 6
              }}>
                {item.description}
              </p>
            </div>
          ))}

          <p className="small">
            Ergebnis: struktureller Marktpotenzialindex
            zwischen 0 und 100 Punkten.
          </p>
        </Card>
      </Section>

      <Section title="Kulturbezogenes Marktpotenzial">
        <Card>
          <p className="small muted">
            Dynamische Bewertung der ausgewählten Kulturart
            oder Kulturkategorie.
          </p>

          {[
            {
              name: 'Absolute Anbaufläche',
              weight: CROP_WEIGHTS.area,
              color: '#b83280',
              description:
                'Erfasste Anbaufläche der ausgewählten Kultur im regionalen Vergleich.'
            },
            {
              name: 'Regionale Spezialisierung',
              weight: CROP_WEIGHTS.specialization,
              color: '#e76f51',
              description:
                'Anteil der ausgewählten Kultur an der gesamten regionalen Agrarfläche.'
            }
          ].map(item => (
            <div key={item.name} style={{
              marginTop: 20,
              marginBottom: 20
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700
              }}>
                <span>{item.name}</span>
                <span>{Math.round(item.weight * 100)} %</span>
              </div>

              <div style={{
                background: '#e5e7eb',
                height: 12,
                borderRadius: 8,
                marginTop: 8
              }}>
                <div style={{
                  width: (item.weight * 100) + '%',
                  height: 12,
                  borderRadius: 8,
                  background: item.color
                }} />
              </div>

              <p className="small muted">
                {item.description}
              </p>
            </div>
          ))}

          <p className="small">
            Ergebnis: kulturbezogener Flächenindikator
            zwischen 0 und 100 Punkten.
            Das allgemeine Marktpotenzial bleibt unverändert.
          </p>

          <p className="small muted">
            Bei Auswahl einer Kultur werden die Empfehlungen
            und potenziellen Marktlücken dynamisch angepasst.
          </p>
        </Card>
      </Section>

      <ProductAssessmentModel />

      <Section title="Methodik und Berechnungsgrundlagen">
        <Card>

          <Detail title="1. Datenquellen und Herkunft">
            {SOURCES.map(source => (
              <div key={source.name} style={{
                padding: 14,
                marginBottom: 10,
                border: '1px solid #e2e8f0',
                borderRadius: 8
              }}>
                <strong>{source.name}</strong>

                <p className="small muted">
                  {source.type}
                </p>

                <p className="small">
                  {source.description}
                </p>

                <p className="small">
                  <b>Verarbeitung:</b> {source.method}
                </p>
              </div>
            ))}
          </Detail>

          <Detail title="2. Räumliche Datenintegration">
            <p>
              Alle regionalen Daten werden auf einem
              gemeinsamen H3-Raster der Auflösung 6
              zusammengeführt.
            </p>

            <p>
              Agrarflächen werden räumlich verschnitten.
              Kommunale Betriebsstatistiken werden anhand
              landwirtschaftlicher Flächenanteile verteilt.
              Klima- und Geländedaten werden räumlich
              aggregiert.
            </p>

            <p>
              Die resultierenden Datensätze werden
              in PostgreSQL/PostGIS gespeichert
              und über den Geo-Service bereitgestellt.
            </p>
          </Detail>

          <Detail title="3. Synthetische Betriebs- und Maschinenprofile">
            <p>
              Die synthetische Datengenerierung orientiert
              sich an offiziellen landwirtschaftlichen
              Referenzstatistiken.
            </p>

            <ol>
              <li>Regionale Betriebsanzahlen bestimmen.</li>
              <li>Synthetische Betriebsgrößen generieren.</li>
              <li>Betriebsgrößen regional kalibrieren.</li>
              <li>Maschinenbestand und Technologien modellieren.</li>
              <li>Profile auf H3-Ebene aggregieren.</li>
            </ol>

            <p>
              Die Profile enthalten unter anderem
              Traktorenbestand, Leistungsklassen,
              GPS-Nutzung, Robotik und
              Präzisionslandwirtschaft.
            </p>

            <p>
              <b>Wichtig:</b> Es handelt sich nicht um reale
              landwirtschaftliche Betriebe oder tatsächlich
              erhobene individuelle Maschinenbestände.
            </p>
          </Detail>

          <Detail title="4. Mathematische Berechnung">
            <p>
              Für jede Bewertungsdimension wird das
              95. Perzentil der positiven vorhandenen
              Kennzahlen als Referenzwert bestimmt.
            </p>

            <div style={{
              padding: 14,
              borderRadius: 8,
              background: 'rgba(120,120,120,0.07)',
              fontFamily: 'monospace',
              fontSize: 14
            }}>
              N(x) = x / (x + 0,4 × P95)
            </div>

            <p>
              Diese nichtlineare Normalisierung
              verhindert eine harte Begrenzung
              besonders großer Kennzahlen.
            </p>

            <div style={{
              padding: 14,
              borderRadius: 8,
              background: 'rgba(120,120,120,0.07)',
              fontFamily: 'monospace',
              fontSize: 14,
              overflowX: 'auto'
            }}>
              S = 100 × (0,40 × A + 0,35 × B + 0,25 × M)
            </div>

            <p className="small">
              A = normalisierte Agrarfläche,
              B = normalisierte Betriebsanzahl,
              M = normalisierter Maschinenbestand.
            </p>

            <p>
              Bei fehlenden Maschinendaten werden
              die verbleibenden Gewichte durch ihre
              Summe geteilt. Fehlende Agrar- oder
              Betriebsdaten verhindern die Bewertung.
              Das Ergebnis wird auf eine
              Nachkommastelle gerundet.
            </p>
          </Detail>

          <Detail title="5. Kulturbezogene Berechnung">
            <p>
              Für jede ausgewählte Kulturart oder Kulturkategorie
              wird ein eigener Potenzialindex berechnet.
              Referenz ist das 95. Perzentil der positiven
              Anbauflächen dieser Kultur.
            </p>

            <div style={{
              padding: 14,
              borderRadius: 8,
              background: 'rgba(120,120,120,0.07)',
              fontFamily: 'monospace',
              overflowX: 'auto'
            }}>
              K = 100 × (0,70 × N(F) + 0,30 × F / A)
            </div>

            <ul>
              <li>F = Anbaufläche der ausgewählten Kultur.</li>
              <li>A = gesamte erfasste Agrarfläche der H3-Zelle.</li>
              <li>N(F) = F / (F + 0,4 × P95).</li>
            </ul>

            <p>
              Der Flächenanteil wird auf maximal 100 Prozent
              begrenzt. Ohne positive Anbaufläche beträgt
              das Kulturpotenzial bei vorhandenen Agrardaten null.
              Fehlende Datengrundlagen bleiben unbekannt.
            </p>

            <p>
              Die ausgewählte Kultur bestimmt die dynamische
              Rangliste und die potenziellen Marktlücken.
              Beim Wechsel zu einer nicht kulturbezogenen
              Kennzahl wird das allgemeine Modell verwendet.
            </p>

            <p>
              <b>Einschränkung:</b> Es liegen keine
              tatsächlich erhobenen kulturspezifischen Betriebs- oder Maschinenbestände vor.
              Das Modell bewertet die Flächenstruktur,
              nicht die tatsächliche Kaufwahrscheinlichkeit.
              Werte verschiedener Kulturen sind aufgrund
              unterschiedlicher Referenzflächen nicht direkt
              vergleichbar.
            </p>
          </Detail>

          <Detail title="6. Händlerentfernung und Vertriebspotenzial">
            <p>
              Die Luftlinienentfernung zwischen der
              H3-Zellmitte und dem nächsten
              John-Deere-Standort wird mit der
              Haversine-Formel berechnet.
            </p>

            <div style={{ overflowX: 'auto' }}>
            <table style={{
              width: '100%',
              borderCollapse: 'collapse'
            }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>
                    Entfernung
                  </th>
                  <th>Faktor</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    'Bis ' + POTENTIAL_CONFIG.fullReachKm + ' km',
                    '1,0'
                  ],
                  [
                    'Über ' + POTENTIAL_CONFIG.fullReachKm +
                    ' bis ' + POTENTIAL_CONFIG.partialReachKm + ' km',
                    String(POTENTIAL_CONFIG.partialFactor)
                  ],
                  [
                    'Über ' + POTENTIAL_CONFIG.partialReachKm + ' km',
                    '0,0'
                  ]
                ].map(([label, factor]) => (
                  <tr key={label}>
                    <td style={{ padding: 8 }}>
                      {label}
                    </td>
                    <td style={{
                      textAlign: 'center',
                      padding: 8
                    }}>
                      {factor}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            <p>
              <b>Vertriebspotenzial =
              allgemeiner oder kulturbezogener Potenzialindex × Entfernungsfaktor</b>
            </p>

            <p className="small muted">
              Ohne bekannten Händlerstandort beträgt
              der Faktor null. Luftlinienentfernung und
              tatsächliche Fahrzeit sind unterschiedliche
              Kennzahlen.
            </p>
          </Detail>

          <Detail title="7. Marktabdeckung und potenzielle Marktlücken">
            <p>
              Die Marktabdeckung wird anhand von drei
              binären Kriterien bewertet:
            </p>

            <ul>
              <li>Bekannter Kunde in der H3-Zelle.</li>
              <li>Hinterlegtes Vertriebsgebiet.</li>
              <li>Fahrzeitabdeckung beziehungsweise Entfernungsnäherung.</li>
            </ul>

            <p>
              Die Summe ergibt einen Abdeckungswert
              zwischen null und drei.
            </p>

            <p>
              Potenzielle Marktlücken sind Regionen
              mit mindestens 60 Punkten im allgemeinen oder kulturbezogenen Potenzialmodell,
              ohne bekannten Kunden und mit maximal
              einem Abdeckungspunkt.
            </p>

            <p>
              Sie werden auf der Karte weiß dargestellt.
              Die Top-10-Empfehlungen pulsieren bei
              aktiviertem Marktlückenlayer schwarz.
            </p>
          </Detail>

          <Detail title="8. Top-10-Vertriebsempfehlungen">
            <p>
              Bewertete H3-Zellen mit maximal
              {' '}{POTENTIAL_CONFIG.maxCoverage}
              {' '}Abdeckungspunkt werden nach ihrem
              gewichteten Vertriebspotenzial sortiert.
            </p>

            <p>
              Bei identischen Punktwerten erhält die
              Region mit der größeren relevanten Agrar- oder Kulturfläche
              den höheren Rang.
            </p>

            <p>
              Angezeigt werden maximal
              {' '}{POTENTIAL_CONFIG.topN}
              {' '}Regionen mit positivem
              gewichteten Vertriebspotenzial.
            </p>

            <p>
              Bei aktiver Kulturanalyse beziehen sich
              Punktwerte und Flächen der Empfehlungen
              auf die ausgewählte Kultur.
            </p>
          </Detail>

          <Detail title="9. Synthetische Betriebsspezialisierung">
            <p>
              NVIDIA Data Designer erzeugt Zufallsstichproben.
              Python ordnet jedem synthetischen Betrieb anhand
              der regionalen Kulturflächenanteile eine
              Kulturkategorie zu.
            </p>
            <p>
              Flächenanteile entsprechen nicht automatisch
              tatsächlichen Betriebsanteilen.
              Die Zuordnungen sind synthetische Modellannahmen.
            </p>
          </Detail>

          <Detail title="10. Produktaffinität">
            <p>
              Die Produktaffinität wird anhand von Kultur,
              Betriebsgröße und modellierten Leistungsklassen
              berechnet.
            </p>
            <p style={{ fontFamily: 'monospace' }}>
              A = 100 × (0,50 × C + 0,30 × G + 0,20 × L)
            </p>
            <ul>
              <li>C: Kulturgewicht geteilt durch 5.</li>
              <li>
                G: Größenfit anhand modellierter Mindest-
                und bevorzugter Betriebsgrößen.
              </li>
              <li>
                L: Anteil passender modellierter
                Traktorenleistungsklassen.
              </li>
            </ul>
            <p>
              Unterhalb der Mindestbetriebsgröße wird
              eine Baureihe ausgeschlossen. Oberhalb der
              bevorzugten Maximalgröße sinkt der Größenfit
              proportional zur Betriebsfläche.
            </p>
            <p>
              Bei Betrieben ohne Traktoren werden
              die verbleibenden Gewichte durch 0,8 geteilt.
            </p>
            <p>
              Die primäre Baureihe wird zufällig mit
              einer zur dritten Potenz der Affinität
              proportionalen Wahrscheinlichkeit ausgewählt.
              Der beste verbleibende Kandidat bildet
              gegebenenfalls die alternative Baureihe.
            </p>
            <p>
              Ohne zulässigen Kandidaten erfolgt
              keine Produktzuordnung.
            </p>
          </Detail>

          <Detail title="11. Regionaler Produktpotenzialindex">
            <p style={{ fontFamily: 'monospace' }}>
              P = 100 × (0,70 × N(B) + 0,30 × A/100)
            </p>
            <ul>
              <li>B: Anzahl primär zugeordneter Betriebe.</li>
              <li>A: Durchschnittliche Produktaffinität.</li>
              <li>N(B) = B / (B + 0,4 × P95).</li>
            </ul>
            <p>
              Das 95. Perzentil wird für jede Baureihe
              separat anhand positiver Betriebsanzahlen
              berechnet.
            </p>
            <p>
              Alternative Zuordnungen werden nicht
              zusätzlich gezählt.
              Ohne Zuordnung beträgt das Potenzial
              bei vorhandenen Modelldaten null.
              Fehlende Modelldaten bleiben unbekannt.
            </p>
            <p>
              Werte verschiedener Baureihen sind
              nicht direkt vergleichbar.
              Bei seltenen Baureihen muss insbesondere
              die absolute Betriebsanzahl beachtet werden.
            </p>
            <p>
              Das Produktmodell verändert nicht die
              allgemeinen Top-10-Empfehlungen und White Spots.
            </p>
          </Detail>

          <Detail title="12. Geschäftshypothesen und Vertriebsanalyse">
            <p>
              Für alle 33 Kennzahlen und 20 Kulturkategorien
              werden Geschäftshypothesen,
              Vertriebsmaßnahmen und Einschränkungen
              hinterlegt.
            </p>
            <p>
              Einzelne Kulturarten und Produktbaureihen
              werden dynamisch berücksichtigt.
              Die regionale Geschäftsanalyse bewertet
              zusätzlich die Kennzahlen der ausgewählten
              H3-Zelle.
            </p>
            <ul>
              <li>
                Allgemeines Marktpotenzial:
                regionale Priorität, Marktabdeckung,
                Kundeninformation und Händlerreichweite.
              </li>
              <li>
                Kulturpotenzial:
                Anbaufläche, Flächenanteil und Kulturindex.
              </li>
              <li>
                Produktpotenzial:
                Betriebsanzahl und durchschnittliche Affinität.
              </li>
              <li>
                Weitere Kennzahlen:
                Einordnung anhand der Kartenlegende.
              </li>
            </ul>
            <p>
              Die regionalen Produktregeln verwenden
              Schwellen von 5 und 15 Betrieben sowie
              80 Affinitätspunkten.
              Diese Schwellen sind heuristische Annahmen,
              keine empirisch bestätigten Vertriebsgrenzen.
            </p>
          </Detail>

          <Detail title="13. Einschränkungen und Datenqualität">
            <ul>
              <li>
                Die Gewichtungen sind heuristische
                Modellannahmen und nicht empirisch
                anhand realer Verkäufe validiert.
              </li>
              <li>
                Synthetische Maschinenprofile stellen
                keine tatsächlichen Kunden oder
                Kaufabsichten dar.
              </li>
              <li>
                Kommunale Betriebszahlen sind
                räumliche Schätzungen.
              </li>
              <li>
                Kunden, Vertriebsgebiete und einzelne
                Händlerstandorte basieren auf Test-
                beziehungsweise Beispieldaten.
              </li>
              <li>
                Eine fehlende Kundeninformation
                beweist keine tatsächliche Marktlücke.
              </li>
              <li>
                Kulturarten, Klima, Gelände und
                Maschinenleistungsklassen stehen für
                zusätzliche Analysen zur Verfügung,
                fließen aber noch nicht separat in
                den allgemeinen Marktpotenzialindex ein.
              </li>
            </ul>
          </Detail>

        </Card>
      </Section>

      {import.meta.env.DEV && (
        <Section title="Entwicklung: Rollen & Backend-Prüfung">
          <RoleSections />
        </Section>
      )}
    </>
  )
}
