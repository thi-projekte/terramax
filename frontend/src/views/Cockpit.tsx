import AustriaMap from '../AustriaMap'
import { getAllProtocols, getCustomers, getLeads, getTours } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { Card, ComingSoon, KpiCard, Section } from '../ui/components'
import RegionTable from './RegionTable'
import { faelligeFollowUps, leadFollowUpFaellig, offeneBesuche } from './kennzahlen'

// Sales-Startseite (Prototyp: viewCockpit)
export default function Cockpit() {
  const { goto } = useShell()
  const leads = useApi(getLeads)
  const tours = useApi(getTours)
  const protocols = useApi(getAllProtocols)
  const customers = useApi(getCustomers)

  const offen = leads.data?.filter((l) => l.status === 'LEAD').length
  const qualifiziert = leads.data?.filter((l) => l.status === 'QUALIFIED').length
  const leadFollowUps = leads.data?.filter(leadFollowUpFaellig).length
  const followUps = protocols.data ? faelligeFollowUps(protocols.data) : null
  const besuche = tours.data ? offeneBesuche(tours.data) : null

  return (
    <>
      <div className="kpis">
        <KpiCard
          label="Offene Interessenten"
          value={offen ?? '…'}
          hint={leadFollowUps ? `Status Lead · ${leadFollowUps} Follow-ups fällig` : 'Status Lead'}
          onClick={() => goto('leads')}
        />
        <KpiCard
          label="Qualifiziert"
          value={qualifiziert ?? '…'}
          hint="Leads mit echtem Bedarf"
          onClick={() => goto('leads')}
        />
        <KpiCard
          label="Fällige Follow-ups"
          value={followUps ? followUps.faellig : '…'}
          hint={followUps ? `aus Protokollen · ${followUps.ueberfaellig} überfällig · nächste 7 Tage` : undefined}
          onClick={() => goto('protokolle')}
        />
        <KpiCard
          label="Geplante Besuche"
          value={besuche ?? '…'}
          hint="offene Halte in geplanten Touren"
          onClick={() => goto('tour')}
        />
        <KpiCard label="Mein Umsatz (12 Monate)" value={null} />
        <KpiCard label="Aufgaben vom Dealer" value={null} />
      </div>

      <div className="layout-map wide-side">
        <Card
          className="map-card"
          title="Mein Marktgebiet"
          actions={
            <button type="button" className="btn sm" onClick={() => goto('karte')}>
              Große Karte
            </button>
          }
          flush
        >
          <AustriaMap showCoverage={false} />
        </Card>
        <Card title="Nächste beste Aktionen" sub="Automatisch priorisiert – Begründung jeweils aufklappbar">
          {/* Braucht eine REST-Schnittstelle zur Besuchspriorisierung, siehe docs/vision/BACKLOG-UI.md */}
          <ComingSoon title="Empfehlungen folgen">
            Hier erscheinen bald priorisierte Besuchsempfehlungen mit Begründung und Konfidenz.
          </ComingSoon>
        </Card>
      </div>

      <Section title="Meine Regionen" sub="Kunden je Region">
        <RegionTable customers={customers.data} error={customers.error} loading={customers.loading} />
      </Section>

      <Section title="Was zuletzt passiert ist">
        <ComingSoon title="Ereignisprotokoll folgt" />
      </Section>
    </>
  )
}
