import type { Customer } from '../api/terramaxApi'
import { ComingSoon, Loading } from '../ui/components'

type RegionTableProps = { customers: Customer[] | null; error: string | null; loading: boolean }

/** Kunden je Region. Priorität, White Spots usw. aus dem Prototyp folgen mit dem H3-Scoring (Backlog). */
export default function RegionTable({ customers, error, loading }: RegionTableProps) {
  if (!customers) return <Loading error={error} loading={loading} />
  const counts = new Map<string, number>()
  for (const c of customers) {
    const region = c.region ?? 'ohne Region'
    counts.set(region, (counts.get(region) ?? 0) + 1)
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1])
  return (
    <div className="stack">
      <div className="tbl-wrap">
        <table className="tbl cards-sm">
          <thead>
            <tr>
              <th>Region</th>
              <th className="num">Kunden</th>
              <th>Priorität Ø</th>
              <th>White Spots</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([region, n]) => (
              <tr key={region}>
                <td className="strong card-title">{region}</td>
                <td className="num card-status">
                  <span className="tag">{n} Kunden</span>
                </td>
                <td className="muted" data-label="Priorität Ø">
                  –
                </td>
                <td className="muted" data-label="White Spots">
                  –
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ComingSoon title="Priorität, offene/qualifizierte Leads und White Spots je Region">
        {/* Leads haben noch keine Region, das H3-Prioritätsscoring fehlt (docs/vision/BACKLOG-UI.md) */}
        Folgt, sobald Leads einer Region zugeordnet sind.
      </ComingSoon>
    </div>
  )
}
