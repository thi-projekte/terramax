import { getAllProtocols, getCustomers, getLeads, getTours } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { useShell } from '../shell/shellContext'
import { Card, ComingSoon, KpiCard, Loading, Section } from '../ui/components'
import { QUELLE_LABEL, ort } from '../ui/format'
import RegionTable from './RegionTable'
import { faelligeFollowUps, leadFollowUpFaellig, offeneBesuche } from './kennzahlen'

const LEADS_ANZAHL = 8

// Sales-Startseite „Mein Gebiet“ (Prototyp: viewCockpit und viewSalesMap), Bereich neben der Karte (#194)
export default function Cockpit() {
  const { goto, oeffneLead } = useShell()
  const leads = useApi(getLeads)
  const tours = useApi(getTours)
  const protocols = useApi(getAllProtocols)
  const customers = useApi(getCustomers)

  const offen = leads.data?.filter((l) => l.status === 'LEAD')
  const qualifiziert = leads.data?.filter((l) => l.status === 'QUALIFIED').length
  const leadFollowUps = leads.data?.filter(leadFollowUpFaellig).length
  const followUps = protocols.data ? faelligeFollowUps(protocols.data) : null
  const besuche = tours.data ? offeneBesuche(tours.data) : null

  return (
    <>
      <div className="kpis">
        <KpiCard
          label="Offene Interessenten"
          value={offen?.length ?? '…'}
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

      <Card title="Nächste beste Aktionen" sub="Automatisch priorisiert – Begründung jeweils aufklappbar">
        {/* Braucht eine REST-Schnittstelle zur Besuchspriorisierung, siehe docs/vision/BACKLOG-UI.md */}
        <ComingSoon title="Empfehlungen folgen">
          Hier erscheinen bald priorisierte Besuchsempfehlungen mit Begründung und Konfidenz.
        </ComingSoon>
      </Card>

      <Card
        title="Meine offenen Leads"
        sub={offen ? `${offen.length} offen` : undefined}
        actions={
          <button type="button" className="btn sm" onClick={() => goto('leads')}>
            Alle Leads
          </button>
        }
      >
        <Loading error={leads.error} loading={leads.loading} />
        {offen?.length === 0 && <p className="empty">Keine offenen Leads.</p>}
        <div className="stack-s">
          {offen?.slice(0, LEADS_ANZAHL).map((l) => (
            <button
              key={l.customerId}
              type="button"
              className="between zeile-link"
              title="Lead öffnen"
              onClick={() => oeffneLead?.(l.customerId)}
            >
              <span className="grow">
                <span className="strong">{l.name}</span>
                <br />
                <span className="small muted">{ort(l.postalCode, l.city)}</span>
              </span>
              {l.source && <span className="tag LEAD">{QUELLE_LABEL[l.source] ?? l.source}</span>}
            </button>
          ))}
        </div>
      </Card>

      <Section title="Meine Regionen" sub="Kunden je Region">
        <RegionTable customers={customers.data} error={customers.error} loading={customers.loading} />
      </Section>

      <Section title="Was zuletzt passiert ist">
        <ComingSoon title="Ereignisprotokoll folgt" />
      </Section>
      <Section title="Top-10-Gebiete">
        <ComingSoon title="Rangliste und Kennzahlen nach Prioritätsscore folgen" />
      </Section>
    </>
  )
}
