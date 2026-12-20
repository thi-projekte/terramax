import AustriaMap from '../AustriaMap'
import { getCustomers, getLeads } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { Card, ComingSoon, KpiCard, Loading, Section } from '../ui/components'
import RegionTable from './RegionTable'
import MitteilungsListe from '../mitteilungen/MitteilungsListe'
import { istLead } from '../mitteilungen/mitteilungen'

// Dealer-Startseite (Prototyp: viewLagebild)
export default function Lagebild() {
  const { goto, mitteilungen, oeffneLead } = useShell()
  const leads = useApi(getLeads)
  const customers = useApi(getCustomers)
  const offen = leads.data?.filter((l) => l.status === 'LEAD').length

  return (
    <>
      <div className="kpis">
        <KpiCard label="Umsatz (12 Monate)" value={null} />
        <KpiCard label="Neukunden aus Interessenten" value={null} />
        <KpiCard
          label="Offene Interessenten"
          value={offen ?? '…'}
          hint="Status Lead"
          onClick={() => goto('quellen')}
        />
        <KpiCard label="Qualifiziert" value={null} />
        <KpiCard label="Kunden" value={customers.data?.length ?? '…'} hint="im CRM" />
        <KpiCard label="Fläche ≤ 60 min erreichbar" value={null} />
      </div>

      <div className="layout-map wide-side">
        <Card
          className="map-card"
          title="Lagebild Österreich"
          actions={
            <button type="button" className="btn sm" onClick={() => goto('strategie')}>
              Strategische Karte
            </button>
          }
          flush
        >
          <AustriaMap />
        </Card>
        <Card title="Strategische Empfehlungen">
          <ComingSoon title="Empfehlungen mit Begründung und Konfidenz folgen" />
        </Card>
      </div>

      <Section
        title="Signale aus dem Vertrieb"
        sub="Neue Leads der Sales Professionals"
        meta={mitteilungen.ungelesen > 0 ? <span className="badge">{mitteilungen.ungelesen} neu</span> : undefined}
        defaultOpen
      >
        <Loading error={mitteilungen.error} loading={mitteilungen.loading && !mitteilungen.eintraege} />
        {mitteilungen.eintraege && (
          <MitteilungsListe
            eintraege={mitteilungen.eintraege.filter(istLead).slice(0, 3)}
            onOeffneLead={oeffneLead}
            onMarkieren={mitteilungen.markieren}
          />
        )}
        <button type="button" className="btn sm" onClick={() => goto('mitteilungen')}>
          Alle Mitteilungen
        </button>
      </Section>
      <Section title="Vertriebsentwicklung (12 Monate)" sub="Neue Interessenten und bestätigte Verkäufe je Monat">
        <ComingSoon title="Zeitreihen folgen" />
      </Section>
      <Section title="Regionen nach Priorität" sub="vorerst: Kunden je Region">
        <RegionTable customers={customers.data} error={customers.error} loading={customers.loading} />
      </Section>
    </>
  )
}
