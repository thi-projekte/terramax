import { getLeads } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { Card, ComingSoon, Loading } from '../ui/components'
import { QUELLE_LABEL } from '../ui/format'

// Messe- und Lead-Quellenanalyse (Prototyp: viewQuellen). Anzahl je Quelle geht schon, Qualifizierung/Kosten nicht.
export default function Quellen() {
  const { data, error, loading } = useApi(getLeads)

  const gruppen = new Map<string, { art: string; leads: number; kunden: number }>()
  for (const l of data ?? []) {
    const art = l.note?.source ?? l.source ?? 'MANUELL'
    const name = l.note?.eventName || QUELLE_LABEL[art] || art
    const g = gruppen.get(name) ?? { art: QUELLE_LABEL[art] ?? art, leads: 0, kunden: 0 }
    g.leads++
    if (l.status === 'CUSTOMER') g.kunden++
    gruppen.set(name, g)
  }
  const rows = [...gruppen.entries()].sort((a, b) => b[1].leads - a[1].leads)

  return (
    <>
      <Card title="Messe- und Lead-Quellenanalyse" sub="Woher kommen die Interessenten?">
        <Loading error={error} loading={loading} />
        {data && (
          <div className="tbl-wrap">
            <table className="tbl cards-sm">
              <thead>
                <tr>
                  <th>Quelle</th>
                  <th>Art</th>
                  <th className="num">Leads</th>
                  <th className="num">Bereits Kunde</th>
                  <th>Qualifizierungsrate</th>
                  <th>Konvertierung</th>
                  <th>Kosten</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([name, g]) => (
                  <tr key={name}>
                    <td className="strong card-title">{name}</td>
                    <td className="card-status">
                      <span className="tag">{g.art}</span>
                    </td>
                    <td className="num" data-label="Leads">
                      {g.leads}
                    </td>
                    <td className="num" data-label="Bereits Kunde">
                      {g.kunden}
                    </td>
                    <td className="muted" data-label="Qualifizierungsrate">
                      –
                    </td>
                    <td className="muted" data-label="Konvertierung">
                      –
                    </td>
                    <td className="muted" data-label="Kosten">
                      –
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="empty">Noch keine Leads erfasst.</p>}
          </div>
        )}
      </Card>
      <div className="grid-2">
        <Card title="Qualifizierungsrate je Quelle">
          <ComingSoon title="Braucht den Lead-Status Qualifiziert/Verloren" />
        </Card>
        <Card title="Regionale Verteilung">
          <ComingSoon title="Braucht eine Region je Lead" />
        </Card>
      </div>
    </>
  )
}
