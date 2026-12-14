import {
  getBusinessHypothesis
} from './businessHypotheses'

type Props = {
  metric: string
  crop?: string
  cropName?: string
  series?: string
}

export default function BusinessHypothesisPanel({
  metric,
  crop,
  cropName,
  series
}: Props) {

  const data = getBusinessHypothesis(
    metric,
    crop,
    cropName,
    series
  )

  return (
    <details style={{
      marginTop: 10,
      padding: 10,
      border: '1px solid var(--km-line, #d1d5db)',
      borderRadius: 7,
      background: 'var(--km-inset, #f8fafc)',
      color: 'var(--km-ink, #334155)',
      fontSize: 11,
      lineHeight: 1.5
    }}>

      <summary style={{
        cursor: 'pointer',
        fontWeight: 700,
        color: 'var(--km-ok-ink, #166534)',
        fontSize: 12
      }}>
        Geschäftshypothese & Vertrieb
      </summary>

      <div style={{ marginTop: 10 }}>
        <strong>Geschäftshypothese</strong>
        <p style={{ margin: '4px 0 10px' }}>
          {data.hypothesis}
        </p>

        <strong>Vertriebsmaßnahme</strong>
        <p style={{ margin: '4px 0 10px' }}>
          {data.action}
        </p>

        <div style={{
          paddingTop: 8,
          borderTop: '1px solid var(--km-line, #e2e8f0)',
          color: 'var(--km-muted, #64748b)',
          fontSize: 10
        }}>
          <strong>Einschränkung:</strong>
          {' '}{data.limitation}
        </div>
      </div>

    </details>
  )
}
