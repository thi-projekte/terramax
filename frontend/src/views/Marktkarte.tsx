import AustriaMap from '../AustriaMap'
import { getLeads } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { Card, ComingSoon, Loading, Section } from '../ui/components'
import { QUELLE_LABEL, ort } from '../ui/format'

// Sales-Marktkarte (Prototyp: viewSalesMap)
export default function Marktkarte() {
  const { goto, openCapture, kartenFokus } = useShell()
  const leads = useApi(getLeads)
  const offen = leads.data?.filter((l) => l.status === 'LEAD') ?? []

  return (
    <>
      <div className="layout-map">
        <Card
          className="map-card"
          title="Marktkarte Österreich"
          sub="Regionales Marktpotenzial, Agrarstruktur, Händlerstandorte und Gebiete"
          actions={
            <button type="button" className="btn primary sm" onClick={openCapture}>
              + Interessent erfassen
            </button>
          }
          flush
        >
          <AustriaMap height="calc(100vh - 230px)" showCoverage={false} fokus={kartenFokus} />
        </Card>

        <div className="stack">
          <Card
            title="Meine offenen Leads"
            sub={leads.data ? `${offen.length} offen` : undefined}
            actions={
              <button type="button" className="btn sm" onClick={() => goto('leads')}>
                Alle Leads
              </button>
            }
          >
            <Loading error={leads.error} loading={leads.loading} />
            {leads.data && offen.length === 0 && <p className="empty">Keine offenen Leads.</p>}
            <div className="stack-s">
              {offen.slice(0, 8).map((l) => (
                <div key={l.customerId} className="between">
                  <div className="grow">
                    <div className="strong">{l.name}</div>
                    <div className="small muted">{ort(l.postalCode, l.city)}</div>
                  </div>
                  {l.source && <span className="tag LEAD">{QUELLE_LABEL[l.source] ?? l.source}</span>}
                </div>
              ))}
            </div>
          </Card>
          <Card title="Top-10-Gebiete">
            <ComingSoon title="Rangliste nach Prioritätsscore folgt" />
          </Card>
        </div>
      </div>

      <Section title="Top-10-Gebiete – alle Kennzahlen">
        <ComingSoon title="Kennzahlentabelle (Struktur, Vertrieb, Versorgungslücke, Konfidenz …) folgt" />
      </Section>
    </>
  )
}
