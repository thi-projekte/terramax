import { marketRanking } from './assistantMarketMap'

type Props = {
  data: Record<string, unknown>
  onShow: (selectedId?: string) => void
}

export default function AssistantMarketRanking({ data, onShow }: Readonly<Props>) {
  const regions = marketRanking(data)
  if (!regions.length) return null

  return (
    <div className="map-assistant-market-ranking">
      {regions.map(row => (
        <button type="button" className="map-assistant-rank-row" key={row.h3Index}
          onClick={() => onShow(row.h3Index)}>
          <span className="map-assistant-rank-number">{row.rank}</span>
          <span className="map-assistant-rank-info">
            <strong>{row.region}</strong>
            <small>{row.h3Index}</small>
          </span>
          <strong>{data.metric === 'productFarmCount'
            ? row.farmCount === null ? '–' : row.farmCount.toLocaleString('de-DE') + ' modell. Betriebe'
            : row.score === null ? '–' : row.score.toLocaleString('de-DE') + ' Pkt.'}</strong>
        </button>
      ))}
      <button type="button" className="btn primary" onClick={() => onShow()}>
        Alle {regions.length} Regionen auf Karte zeigen
      </button>
      <small className="map-assistant-note">Nummern auf der Karte entsprechen der Rangliste. Die farbige Produktkarte zeigt weiterhin alle passenden Zellen.</small>
    </div>
  )
}
