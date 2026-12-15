import type { Recommendation } from './recommendationData'

type Props = Readonly<{
  items: Recommendation[] | null
  cropName?: string
  onSelect: (item: Recommendation) => void
  /** Im Kartenmenü (#185) ohne eigenes Aufklappen */
  embedded?: boolean
}>

// Farben mit var(--km-…, alter Wert): im dunklen Kartenmenü (#185) greifen dessen Farben, sonst wie bisher
function recommendationTitle(cropName?: string): string {
  return cropName ? `Top 10 – ${cropName}` : 'Empfehlungen (Top 10)'
}

export default function RecommendationList({ items, onSelect, cropName, embedded = false }: Props) {
  const list = (
    <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--km-ink, #222)' }}>
      {items === null && <div>Noch nicht berechnet</div>}
      {items?.length === 0 && (
        <div>Keine passenden Empfehlungen</div>
      )}
      {cropName && (
        <p style={{ fontSize: 11, color: 'var(--km-muted, #64748b)' }}>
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
            borderBottom: '0.5px solid var(--km-line, #d1d5db)',
            padding: '6px 0',
            font: 'inherit',
            cursor: 'pointer',
            color: 'var(--km-ink, #222)'
          }}
        >
          <strong>{item.rank}.</strong> {Math.round(item.hectares)} ha · {item.points.toFixed(1)} Punkte
          {item.distanceKm !== null ? ` · ${Math.round(item.distanceKm)} km` : ''}
        </button>
      ))}
    </div>
  )

  if (embedded) {
    return (
      <div>
        <strong style={{ color: 'var(--km-ink, #222)' }}>{recommendationTitle(cropName)}</strong>
        {list}
      </div>
    )
  }

  return (
    <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #ddd' }}>
      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--km-ink, #222)' }}>
          {recommendationTitle(cropName)}
        </summary>
        {list}
      </details>
    </div>
  )
}
