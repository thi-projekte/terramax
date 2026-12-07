import type { Recommendation } from './recommendationData'

type Props = {
  items: Recommendation[] | null
  cropName?: string
  onSelect: (item: Recommendation) => void
}

export default function RecommendationList({ items, onSelect, cropName }: Props) {
  return (
    <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #ddd' }}>
      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#222' }}>
          {cropName ? `Top 10 – ${cropName}` : 'Empfehlungen (Top 10)'}
        </summary>
        <div style={{ marginTop: '8px', fontSize: '12px', color: '#222' }}>
          {items === null && <div>Noch nicht berechnet</div>}
          {items?.length === 0 && (
            <div>Keine passenden Empfehlungen</div>
          )}
          {cropName && (
            <p style={{ fontSize: 11, color: '#64748b' }}>
              Kulturfläche und kulturbezogener Potenzialindex
            </p>
          )}
          {items?.map((item) => (
            <button
              key={item.h3Index}
              type="button"
              onClick={() => onSelect(item)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                background: 'none',
                border: 'none',
                borderBottom: '0.5px solid #d1d5db',
                padding: '6px 0',
                font: 'inherit',
                cursor: 'pointer',
                color: '#222'
              }}
            >
              <strong>{item.rank}.</strong> {Math.round(item.hectares)} ha · {item.points.toFixed(1)} Punkte
              {item.distanceKm !== null ? ` · ${Math.round(item.distanceKm)} km` : ''}
            </button>
          ))}
        </div>
      </details>
    </div>
  )
}